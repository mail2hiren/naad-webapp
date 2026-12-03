// Rules for the facts tray (src/components/doctor/FactsReview.tsx): how a
// reviewed fact reads, which part of the note it belongs to, and what was
// said but is still missing from the note before sign-off.
// Tests: tests/lib/factsNote.test.ts.

import { leftOut, type CheckedFact, type FactType } from '../../supabase/functions/ambient-facts/facts.ts';
import type { ClinicalNote, PrescriptionItem } from '../types/db';
import type { FactRow } from '../hooks/useAmbientFacts';

export const GROUPS: { title: string; types: FactType[] }[] = [
  { title: 'Danger signs', types: ['red_flag'] },
  { title: 'Allergies', types: ['allergy'] },
  { title: 'Complaint and symptoms', types: ['complaint', 'symptom'] },
  { title: 'Medicines the patient takes', types: ['medication'] },
  { title: 'History', types: ['history', 'family_history', 'social_history'] },
  { title: 'Vitals said aloud', types: ['vital'] },
  { title: 'Examination (said by you)', types: ['exam_finding'] },
  { title: 'Orders and prescriptions', types: ['order', 'prescription'] },
  { title: 'Advice and follow-up', types: ['advice', 'follow_up'] },
];

/** Types that stop sign-off when said but missing from the note. */
export const MUST_NOT_MISS: FactType[] = ['red_flag', 'allergy', 'prescription', 'medication', 'order'];

const PREFIX: Partial<Record<FactType, string>> = {
  history: 'Past history', allergy: 'Allergy', medication: 'Takes', family_history: 'Family history', social_history: 'Social',
  vital: 'Vital', order: 'Order', prescription: 'Rx (said)', advice: 'Advice', follow_up: 'Follow-up', red_flag: 'RED FLAG',
};

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export const labelOf = (f: FactRow) => (f.review === 'edited' && f.edited_label ? f.edited_label : f.label);
export const detailOf = (f: FactRow) => (f.review === 'edited' ? f.edited_detail ?? '' : f.detail ?? '');

/** One readable line, e.g. "Allergy: penicillin (rash)", "No night pain". */
export function factLine(f: FactRow): string {
  const label = labelOf(f);
  const detail = detailOf(f);
  const body = f.negated ? `No ${label}` : (PREFIX[f.type] ? `${PREFIX[f.type]}: ${label}` : cap(label));
  const unsure = f.certainty === 'uncertain' ? ' (not sure)' : '';
  return `${body}${detail ? ` (${detail})` : ''}${unsure}`;
}

/** Where accepted facts go: history, examination or plan. */
export function noteSections(facts: FactRow[]) {
  const usable = facts.filter((f) => f.supported && (f.review === 'accepted' || f.review === 'edited'));
  const pick = (types: FactType[]) => usable.filter((f) => types.includes(f.type));
  return {
    history: pick(['red_flag', 'complaint', 'symptom', 'allergy', 'medication', 'history', 'family_history', 'social_history', 'vital']),
    examination: pick(['exam_finding']),
    plan: pick(['order', 'prescription', 'advice', 'follow_up']),
  };
}

/** Everything a reader of the note would see, as one text for the left-out check. */
export function noteText(note: ClinicalNote | null, rx: PrescriptionItem[] | null): string {
  if (!note) return '';
  const s = note.soapSummary;
  return [
    s.history, ...s.examination, ...s.assessment, s.plan, ...note.precautions, ...note.dosAndDonts,
    ...(note.diagnoses ?? []).map((d) => d.label), ...(note.patientAdvice?.items ?? []),
    ...note.rehabExercises.map((e) => e.exerciseName), ...(rx ?? []).map((i) => `${i.name} ${i.dosage}`),
  ].join('\n');
}

/** Supported facts not rejected and not yet in the note, most serious first. */
export function gaps(facts: FactRow[], text: string): FactRow[] {
  // Handled facts (copied into the note, or turned into an approved or dismissed draft) are not left out.
  const live = facts.filter((f) => f.supported && f.review !== 'rejected' && !f.inNote);
  const asChecked = live.map((f) => ({ ...f, label: labelOf(f), turn: f.turn_idx, detail: detailOf(f) }) as unknown as CheckedFact & { id: string });
  // leftOut already orders them most serious first.
  const byId = new Map(live.map((f) => [f.id, f]));
  return leftOut(asChecked, text).map((f) => byId.get((f as unknown as { id: string }).id)!);
}

export const mustNotMiss = (g: FactRow[]) => g.filter((f) => MUST_NOT_MISS.includes(f.type));
