// What the patient app shows on its Exercises tab: the exercises the care
// team asked for, and how the patient is improving. Read only; it uses what
// the physio's plan, the doctor's signed notes and the therapy sessions
// already hold, so it needs no new tables. Tests: tests/lib/patientExercises.test.ts.

import type { EncounterRow, PhysioPlanRow, PractitionerRow, TherapySessionRow } from '../types/db';

export interface PatientExercise {
  name: string;
  /** e.g. "3 sets of 15 · daily" */
  dose: string;
  notes: string | null;
}

export interface PhysioExercises {
  planId: string;
  active: boolean;
  condition: string | null;
  physio: string | null;
  startDate: string;
  items: PatientExercise[];
}

export interface DoctorExercises {
  doctor: string | null;
  visitDate: string;
  items: PatientExercise[];
}

export interface PainTrend {
  points: { label: string; value: number }[];
  first: number;
  last: number;
  /** last minus first: below 0 means less pain. */
  change: number;
  verdict: 'better' | 'same' | 'worse';
  sessions: number;
  /** What the physio wrote at the latest session that has it. */
  lastCheck: { date: string; rom: string | null; strength: string | null; mobility: string | null } | null;
}

const clean = (s: string | null | undefined) => (s ?? '').trim();

function dose(sets: number | null | undefined, reps: string | number | null | undefined, freq: string | null): string {
  const r = clean(reps == null ? '' : String(reps));
  const parts: string[] = [];
  if (sets && r) parts.push(`${sets} sets of ${r}`);
  else if (r) parts.push(r);
  else if (sets) parts.push(`${sets} sets`);
  if (freq) parts.push(freq);
  return parts.join(' · ');
}

const nameOf = (id: string | null, people: PractitionerRow[]) => people.find((p) => p.id === id)?.name ?? null;

/** The active physiotherapy plan, or the most recent finished one. */
export function physioExercises(plans: PhysioPlanRow[], people: PractitionerRow[]): PhysioExercises | null {
  const sorted = [...plans].sort((a, b) => b.start_date.localeCompare(a.start_date));
  const plan = sorted.find((p) => p.status === 'active') ?? sorted[0];
  if (!plan) return null;
  return {
    planId: plan.id,
    active: plan.status === 'active',
    condition: plan.condition,
    physio: nameOf(plan.practitioner_id, people),
    startDate: plan.start_date,
    items: (plan.home_programme ?? []).filter((h) => clean(h.name)).map((h) => ({
      name: clean(h.name),
      dose: dose(h.sets, h.reps, h.timesPerWeek ? `${h.timesPerWeek} days a week` : null),
      notes: clean(h.notes) || null,
    })),
  };
}

/** Exercises from the doctor's most recent signed visit that prescribed any.
 * Only signed (completed) visits, the same rule as the visit history. */
export function doctorExercises(encounters: EncounterRow[], people: PractitionerRow[]): DoctorExercises | null {
  const visit = [...encounters]
    .filter((e) => e.status === 'completed' && (e.clinical_note?.rehabExercises ?? []).some((x) => clean(x.exerciseName)))
    .sort((a, b) => b.started_at.localeCompare(a.started_at))[0];
  if (!visit) return null;
  return {
    doctor: nameOf(visit.practitioner_id, people),
    visitDate: visit.started_at,
    items: (visit.clinical_note?.rehabExercises ?? []).filter((x) => clean(x.exerciseName)).map((x) => {
      const f = clean(x.frequencyPerWeek);
      return {
        name: clean(x.exerciseName),
        dose: dose(x.sets, x.reps, f ? f.toLowerCase() : null),
        notes: clean(x.progressionNotes) || null,
      };
    }),
  };
}

/** Pain after each therapy session, oldest first, and what it says. */
export function painTrend(sessions: TherapySessionRow[]): PainTrend | null {
  const scored = sessions.filter((s) => s.pain_score != null).sort((a, b) => a.date.localeCompare(b.date));
  if (scored.length === 0) return null;
  const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const first = scored[0].pain_score as number;
  const last = scored[scored.length - 1].pain_score as number;
  const change = last - first;
  const checked = [...sessions].sort((a, b) => b.date.localeCompare(a.date)).find((s) => clean(s.rom) || clean(s.strength) || clean(s.mobility));
  return {
    points: scored.map((s) => ({ label: day(s.date), value: s.pain_score as number })),
    first, last, change,
    verdict: change < 0 ? 'better' : change > 0 ? 'worse' : 'same',
    sessions: scored.length,
    lastCheck: checked ? { date: checked.date, rom: clean(checked.rom) || null, strength: clean(checked.strength) || null, mobility: clean(checked.mobility) || null } : null,
  };
}

/** One plain sentence for the top of the graph. */
export function trendSentence(t: PainTrend): string {
  if (t.sessions === 1) return `Your pain was ${t.first} out of 10 at your first session.`;
  if (t.verdict === 'better') return `Your pain has come down from ${t.first} to ${t.last} out of 10 over ${t.sessions} sessions.`;
  if (t.verdict === 'worse') return `Your pain has gone up from ${t.first} to ${t.last} out of 10. Tell your physio at your next session.`;
  return `Your pain has stayed at ${t.last} out of 10 over ${t.sessions} sessions.`;
}
