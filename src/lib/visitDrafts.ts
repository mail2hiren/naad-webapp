// "Approve visit": what the doctor said becomes drafts — prescription lines,
// tests, the follow-up and advice — each tied to the fact (and so the exact
// words) it came from. Pure rules, no AI call: the facts engine already did
// the listening. The doctor approves each draft; nothing is saved before that.
// Tests: tests/lib/visitDrafts.test.ts.

import { FORMULARY, type Drug } from './rxSafety.ts';
import { TEST_CATALOGUE } from './tests.ts';
import type { LabOrderRow } from '../types/db';
import type { FactRow } from '../hooks/useAmbientFacts';
import { detailOf, labelOf } from './factsNote.ts';

export interface RxDraft {
  factId: string; quote: string;
  name: string; dosage: string; frequency: string; duration: string; food: string;
  /** False when the medicine is not in the hospital's list: check the spelling before approving. */
  known: boolean;
}
export interface TestDraft { factId: string; quote: string; name: string; type: LabOrderRow['test_type']; known: boolean }
export interface FollowUpDraft { factId: string; quote: string; dueOn: string; days: number; reason: string }
export interface AdviceDraft { factId: string; quote: string; text: string }
export interface VisitDrafts { rx: RxDraft[]; tests: TestDraft[]; followUp: FollowUpDraft | null; advice: AdviceDraft[] }

const NUM: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10, fourteen: 14, fifteen: 15,
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, saat: 7, das: 10,
};
const num = (w: string) => (/^\d+$/.test(w) ? Number(w) : NUM[w.toLowerCase()]);

/** "5 days", "paanch din", "two weeks", "do hafte", "1 month" → days. */
export function daysIn(text: string): number | null {
  const m = /(\d+|one|two|three|four|five|six|seven|ten|fourteen|fifteen|ek|do|teen|chaar|char|paanch|panch|saat|das)\s*(day|days|din|week|weeks|hafte|hafta|month|months|mahina|mahine)\b/i.exec(text);
  if (!m) return null;
  const n = num(m[1]);
  if (!n) return null;
  const unit = m[2].toLowerCase();
  return /week|haft/.test(unit) ? n * 7 : /month|mahin/.test(unit) ? n * 30 : n;
}

/** When to take it, as a 1-0-1 schedule (morning-afternoon-night). */
export function scheduleIn(text: string): string | null {
  const t = text.toLowerCase();
  if (/(three|teen) (times|baar)|thrice|tds|1-1-1/.test(t)) return '1-1-1';
  if (/(twice|two times|do baar|bd\b|morning and (night|evening)|subah shaam|1-0-1)/.test(t)) return '1-0-1';
  if (/(night|raat|bedtime|hs\b|0-0-1)/.test(t)) return '0-0-1';
  if (/(morning|subah|od\b|once|1-0-0)/.test(t)) return '1-0-0';
  return null;
}

/** Food timing in the words the prescription uses. */
export function foodIn(text: string): string | null {
  const t = text.toLowerCase();
  if (/empty stomach|khali pet|before (breakfast|food|meal)|khane se pehle/.test(t)) return 'Before food (empty stomach)';
  if (/after (food|meal|breakfast|dinner)|khane ke baad/.test(t)) return 'After food';
  return null;
}

function matchDrug(label: string): Drug | null {
  const words = label.toLowerCase().split(/[^a-z+]+/).filter((w) => w.length > 3);
  return FORMULARY.find((d) => words.some((w) => d.name.toLowerCase().split(/[^a-z]+/).includes(w))) ?? null;
}

function matchTest(label: string): { name: string; type: LabOrderRow['test_type'] } | null {
  const said = label.toLowerCase().replace(/x[\s-]?ray/g, 'xray');
  const words = said.split(/[^a-z0-9]+/).filter((w) => w.length > 1);
  let best: { name: string; type: LabOrderRow['test_type'] } | null = null;
  let bestScore = 0;
  for (const t of TEST_CATALOGUE) {
    const tw = t.name.toLowerCase().replace(/x[\s-]?ray/g, 'xray').split(/[^a-z0-9]+/).filter((w) => w.length > 1);
    const shared = words.filter((w) => tw.includes(w)).length;
    // A modality alone ("X-ray") is not enough when the body part differs.
    const modality = ['xray', 'mri', 'ct'].find((m) => words.includes(m));
    if (modality && !tw.includes(modality)) continue;
    const need = modality ? 2 : 1;
    if (shared >= need && shared > bestScore) { best = t; bestScore = shared; }
  }
  return best;
}

const typeOf = (label: string): LabOrderRow['test_type'] => {
  const l = label.toLowerCase();
  return /x[\s-]?ray/.test(l) ? 'xray' : /\bmri\b/.test(l) ? 'mri' : /\bct\b/.test(l) ? 'ct' : /urine/.test(l) ? 'urine' : /blood|cbc|sugar|hba1c|lipid|thyroid|vitamin/.test(l) ? 'blood' : 'other';
};

/** Add whole days to a YYYY-MM-DD date. */
export function plusDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Drafts from the facts the doctor has not rejected. Only facts the engine
 * verified against the words, spoken by the clinician, are used.
 */
export function draftsFromFacts(facts: FactRow[], today: string): VisitDrafts {
  const usable = facts.filter((f) => f.supported && f.review !== 'rejected' && f.speaker === 'clinician' && !f.inNote);
  const said = (f: FactRow) => `${labelOf(f)} ${detailOf(f)} ${f.quote}`;

  const rx = usable.filter((f) => f.type === 'prescription').map((f): RxDraft => {
    const d = matchDrug(labelOf(f));
    const text = said(f);
    const strength = /(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml|iu)\b/i.exec(text);
    const bare = /\b(\d{2,4})\b/.exec(labelOf(f));
    const days = daysIn(text);
    return {
      factId: f.id, quote: f.quote,
      name: d ? d.name : labelOf(f).replace(/\s*\d.*$/, '').trim() || labelOf(f),
      dosage: strength ? `${strength[1]} ${strength[2].toLowerCase()}` : bare && d ? `${bare[1]} ${d.strength.split(' ')[1] ?? 'mg'}` : d?.strength ?? '',
      frequency: scheduleIn(text) ?? d?.frequency ?? '',
      duration: days ? `${days} days` : d?.duration ?? '',
      food: foodIn(text) ?? d?.food ?? '',
      known: !!d,
    };
  });

  const tests = usable.filter((f) => f.type === 'order').map((f): TestDraft => {
    const t = matchTest(`${labelOf(f)} ${detailOf(f)}`);
    return { factId: f.id, quote: f.quote, name: t?.name ?? labelOf(f), type: t?.type ?? typeOf(labelOf(f)), known: !!t };
  });

  const fu = usable.find((f) => f.type === 'follow_up');
  const fuDays = fu ? daysIn(said(fu)) : null;
  const followUp = fu ? {
    factId: fu.id, quote: fu.quote, days: fuDays ?? 14, dueOn: plusDays(today, fuDays ?? 14),
    reason: [labelOf(fu), detailOf(fu)].filter(Boolean).join(', '),
  } : null;

  const advice = usable.filter((f) => f.type === 'advice').map((f) => ({
    factId: f.id, quote: f.quote,
    text: [labelOf(f), detailOf(f)].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase()),
  }));

  return { rx, tests, followUp, advice };
}

export const draftCount = (d: VisitDrafts) => d.rx.length + d.tests.length + (d.followUp ? 1 : 0) + d.advice.length;
