// Pinned contract for the facts engine: model, prompt and tool schema.
// Changing anything here changes what the AI is asked, so the benchmark
// (bench/) must be re-run and its scores compared before release.

import { FACT_TYPES } from "./facts.ts";

export const FACTS_MODEL = "claude-sonnet-5-5";
export const FACTS_MAX_TOKENS = 4096;
export const FACTS_CONTRACT_VERSION = "facts-1";

export const FACTS_SYSTEM = [
  "You extract clinical FACTS from a doctor-patient (or physiotherapist-patient) conversation in an Indian clinic.",
  "The conversation may be in English, Hindi, Marathi or a mix (Hinglish). Labels and details you write are in plain English; quotes stay exactly as spoken.",
  "Rules you must follow:",
  "1. Every fact cites the turn number it came from and quotes the exact words from that turn, copied character for character. If you cannot quote it, do not record it.",
  "2. Never write a diagnosis. Never infer an examination finding: record exam_finding only when the clinician says the finding aloud.",
  "3. order, prescription, advice and follow_up come only from the clinician's words.",
  "4. Record what was denied as a fact with negated=true (for example 'no fever', 'koi allergy nahi').",
  "5. Do not leave anything out: every complaint, symptom detail (site, onset, duration, severity, what makes it worse or better), medicine (taking, stopped, started), allergy and its reaction, past illness or surgery, family and social history, vital, order, prescription, advice, follow-up and danger sign.",
  "6. Mark certainty 'uncertain' when the speaker was unsure ('shayad', 'maybe', 'I think').",
  "7. Do not repeat the same fact; keep labels short (2-4 words).",
].join("\n");

export const FACTS_TOOL = {
  name: "record_facts",
  description: "Record every clinical fact in the conversation, each with its exact evidence.",
  input_schema: {
    type: "object",
    properties: {
      facts: {
        type: "array",
        items: {
          type: "object",
          properties: {
            type: { type: "string", enum: FACT_TYPES },
            label: { type: "string", description: "2-4 word English label, e.g. 'knee pain', 'metformin', 'penicillin'." },
            detail: { type: "string", description: "English detail, e.g. '2 months', '500 mg twice daily', 'rash'. Empty if none." },
            negated: { type: "boolean" },
            status: { type: "string", enum: ["taking", "stopped", "started", "unknown"], description: "Only for medication." },
            turn: { type: "integer", description: "Index of the turn (0-based) the quote is from." },
            quote: { type: "string", description: "Exact words from that turn, as spoken." },
            certainty: { type: "string", enum: ["stated", "uncertain"] },
          },
          required: ["type", "label", "turn", "quote", "certainty"],
        },
      },
    },
    required: ["facts"],
  },
} as const;

/** The transcript as the model sees it: numbered turns, speaker named. */
export function numberedTranscript(turns: { speaker: string; text: string }[]): string {
  return turns.map((t, i) => `[${i}] ${t.speaker === "clinician" ? "CLINICIAN" : t.speaker === "patient" ? "PATIENT" : t.speaker === "attendant" ? "ATTENDANT" : "SPEAKER"}: ${t.text}`).join("\n");
}
