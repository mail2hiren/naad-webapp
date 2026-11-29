// Naad facts engine: the shared core of ambient-first (docs/specs/ambient-first.md).
// A conversation becomes typed FACTS, each carrying its evidence: who said it,
// which turn, and the exact words. Pure functions only, no network, so the
// edge function, the app and the benchmark (bench/) all use the same code.
// Tests: tests/functions/ambient-facts.test.ts.

export type Speaker = "clinician" | "patient" | "attendant" | "unknown";

export type FactType =
  | "complaint"        // why they came, in the patient's words
  | "symptom"          // a symptom with its attributes
  | "history"          // past illness, surgery, admission
  | "medication"       // a medicine the patient takes, stopped or was given
  | "allergy"          // substance and reaction
  | "family_history"
  | "social_history"   // smoking, alcohol, work, activity, home
  | "vital"            // a measured value said aloud
  | "exam_finding"     // ONLY when the clinician says it; never inferred
  | "order"            // test, scan, referral or procedure the clinician says they want
  | "prescription"     // a medicine the clinician says they are prescribing
  | "advice"           // instruction given to the patient
  | "follow_up"        // when to come back
  | "red_flag";        // danger sign, quoted

export const FACT_TYPES: FactType[] = [
  "complaint", "symptom", "history", "medication", "allergy", "family_history", "social_history",
  "vital", "exam_finding", "order", "prescription", "advice", "follow_up", "red_flag",
];

/** Fact types only the clinician can be the source of. */
export const CLINICIAN_ONLY: FactType[] = ["exam_finding", "order", "prescription", "advice", "follow_up"];

export interface Turn { speaker: Speaker; text: string }

export interface Fact {
  type: FactType;
  /** Short English label, e.g. "knee pain", "metformin", "penicillin". */
  label: string;
  /** Detail in English, e.g. "2 months", "500 mg twice daily", "rash". */
  detail?: string;
  /** True when the speaker denies it ("no fever", "no allergies"). */
  negated?: boolean;
  /** Medication status, when type is medication. */
  status?: "taking" | "stopped" | "started" | "unknown";
  speaker: Speaker;
  /** Index into the transcript turns. */
  turn: number;
  /** The exact words from that turn, as spoken (any language). */
  quote: string;
  /** "stated" when said plainly; "uncertain" when the speaker was unsure. */
  certainty: "stated" | "uncertain";
}

export interface CheckedFact extends Fact {
  /** False when the quote is not in the cited turn: the fact is unsupported and must not be shown as true. */
  supported: boolean;
  /** Why the fact was rejected or flagged, if it was. */
  problem?: string;
}

export const norm = (s: string) => s.toLowerCase().normalize("NFC").replace(/[\s​]+/g, " ").replace(/[.,!?;:"'“”‘’()]/g, "").trim();

/** Parse "Doctor: ...", "Patient: ...", "Speaker 0: ..." lines into turns. */
export function parseTranscript(text: string, roles: Record<string, Speaker> = {}): Turn[] {
  const turns: Turn[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^([^:]{1,30}):\s*(.*)$/.exec(line);
    if (!m) {
      if (turns.length) turns[turns.length - 1].text += ` ${line}`;
      else turns.push({ speaker: "unknown", text: line });
      continue;
    }
    const who = m[1].trim().toLowerCase();
    const speaker: Speaker = roles[who]
      ?? (/(doctor|dr|clinician|physio|therapist|nurse)/.test(who) ? "clinician"
        : /(patient)/.test(who) ? "patient"
          : /(attendant|relative|mother|father|wife|husband|son|daughter|family)/.test(who) ? "attendant" : "unknown");
    turns.push({ speaker, text: m[2] });
  }
  return turns;
}

/**
 * Validate every fact against the transcript. A fact is supported only when its
 * quote really appears in the turn it cites (case, spacing and punctuation
 * ignored). Clinician-only facts from someone else, and any attempt at a
 * diagnosis, are rejected: Naad never invents, and the AI never diagnoses.
 */
export function checkFacts(facts: Fact[], turns: Turn[]): CheckedFact[] {
  return facts.map((f) => {
    if (!FACT_TYPES.includes(f.type)) return { ...f, supported: false, problem: "unknown fact type" };
    const t = turns[f.turn];
    if (!t) return { ...f, supported: false, problem: "cites a turn that does not exist" };
    const q = norm(f.quote ?? "");
    if (q.length < 2) return { ...f, supported: false, problem: "no quoted words" };
    if (!norm(t.text).includes(q)) {
      // Tolerate a quote that spans into the next turn by the same speaker.
      const next = turns[f.turn + 1];
      const joined = next && next.speaker === t.speaker ? norm(`${t.text} ${next.text}`) : "";
      if (!joined.includes(q)) return { ...f, supported: false, problem: "quoted words are not in that turn" };
    }
    if (CLINICIAN_ONLY.includes(f.type) && t.speaker !== "clinician") {
      return { ...f, supported: false, problem: "only the clinician can be the source of this" };
    }
    if (/\b(diagnos(is|ed)|confirmed case of)\b/i.test(`${f.label} ${f.detail ?? ""}`) && f.type !== "history") {
      return { ...f, supported: false, problem: "the AI does not record diagnoses" };
    }
    return { ...f, supported: true, speaker: t.speaker };
  });
}

/** Which fact types must reach the note, and what counts as mentioning them. */
const MUST_REACH_NOTE: FactType[] = ["complaint", "symptom", "medication", "allergy", "red_flag", "order", "prescription", "follow_up"];

/**
 * Left-out check before sign-off: supported facts that matter clinically but
 * whose label is not mentioned anywhere in the note. Returned most serious first.
 */
export function leftOut(facts: CheckedFact[], noteText: string): CheckedFact[] {
  const note = norm(noteText);
  const weight: Partial<Record<FactType, number>> = { red_flag: 0, allergy: 1, prescription: 2, medication: 3, order: 4, symptom: 5, complaint: 6, follow_up: 7 };
  return facts
    .filter((f) => f.supported && MUST_REACH_NOTE.includes(f.type))
    .filter((f) => {
      const words = norm(f.label).split(" ").filter((w) => w.length > 2);
      if (!words.length) return false;
      // Mentioned if every meaningful word of the label appears in the note.
      return !words.every((w) => note.includes(w));
    })
    .sort((a, b) => (weight[a.type] ?? 9) - (weight[b.type] ?? 9));
}

/** Contradictions between what was said now and what the record holds. */
export function contradictions(facts: CheckedFact[], record: { allergies: string[]; medications: string[] }): string[] {
  const out: string[] = [];
  const deniedAllergy = facts.find((f) => f.supported && f.type === "allergy" && f.negated);
  if (deniedAllergy && record.allergies.length) {
    out.push(`Said "${deniedAllergy.quote}", but the record lists allergies: ${record.allergies.join(", ")}.`);
  }
  for (const f of facts.filter((x) => x.supported && x.type === "medication" && x.status === "stopped")) {
    if (record.medications.some((m) => norm(m).includes(norm(f.label)))) {
      out.push(`The patient says ${f.label} was stopped ("${f.quote}"); the record still lists it.`);
    }
  }
  for (const f of facts.filter((x) => x.supported && x.type === "allergy" && !x.negated)) {
    if (!record.allergies.some((a) => norm(a).includes(norm(f.label)))) out.push(`New allergy mentioned: ${f.label}${f.detail ? ` (${f.detail})` : ""}. Add it to the record?`);
  }
  return out;
}
