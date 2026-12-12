import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doctorExercises, painTrend, physioExercises, trendSentence } from '../../src/lib/patientExercises.ts';
import type { EncounterRow, PhysioPlanRow, PractitionerRow, TherapySessionRow } from '../../src/types/db.ts';

const people = [{ id: 'pr-physio', name: 'Dr. Sneha Kulkarni' }, { id: 'pr-doc', name: 'Dr. Arvind Rao' }] as PractitionerRow[];

const plan = (x: Partial<PhysioPlanRow>): PhysioPlanRow => ({
  id: 'pl1', org_id: 'org1', referral_id: null, patient_id: 'p1', practitioner_id: 'pr-physio', condition: 'Knee replacement',
  goals: null, status: 'active', start_date: '2026-08-01', planned_sessions: 12, sessions_per_week: 2, review_date: null,
  home_programme: [], created_at: '2026-08-01', ...x,
});

const session = (date: string, pain: number | null, extra: Partial<TherapySessionRow> = {}): TherapySessionRow => ({
  id: `s-${date}`, org_id: 'org1', plan_id: 'pl1', patient_id: 'p1', date, pain_score: pain, rom: null, strength: null,
  mobility: null, exercises_done: [], tolerance: null, progress_note: null, provenance: null, created_by: null, ...extra,
});

const visit = (id: string, at: string, status: string, names: string[]): EncounterRow => ({
  id, org_id: 'org1', patient_id: 'p1', practitioner_id: 'pr-doc', specialty: 'Orthopedics', status, started_at: at,
  pre_consult_summary: null, setting: 'opd', ward: null, bed: null, recording_consent: 'given', capture_mode: 'conversation',
  consultation_fee: null, billing_notes: null, payment_status: 'unpaid',
  clinical_note: { rehabExercises: names.map((n) => ({ exerciseName: n, sets: 3, reps: 15, frequencyPerWeek: 'Daily', progressionNotes: 'Begin post-op day 1' })) },
} as unknown as EncounterRow);

test('physio exercises come from the active plan, with the dose in plain words', () => {
  const r = physioExercises([
    plan({ id: 'old', status: 'completed', start_date: '2026-06-01', home_programme: [{ exerciseId: null, name: 'Old one', sets: 1, reps: '5', timesPerWeek: null, notes: '' }] }),
    plan({ home_programme: [{ exerciseId: null, name: 'Bird dog', sets: 2, reps: '10 each side', timesPerWeek: 5, notes: 'Slowly' }] }),
  ], people)!;
  assert.equal(r.active, true);
  assert.equal(r.physio, 'Dr. Sneha Kulkarni');
  assert.deepEqual(r.items, [{ name: 'Bird dog', dose: '2 sets of 10 each side · 5 days a week', notes: 'Slowly' }]);
});

test('with no active plan, the latest finished plan shows as finished', () => {
  const r = physioExercises([plan({ status: 'completed', home_programme: [{ exerciseId: null, name: 'Quad sets', sets: null, reps: '15', timesPerWeek: null, notes: '' }] })], people)!;
  assert.equal(r.active, false);
  assert.deepEqual(r.items, [{ name: 'Quad sets', dose: '15', notes: null }]);
  assert.equal(physioExercises([], people), null);
});

test('doctor exercises come only from the latest signed visit', () => {
  const r = doctorExercises([
    visit('a', '2026-08-10T05:00:00Z', 'completed', ['Ankle pumps']),
    visit('b', '2026-08-20T05:00:00Z', 'completed', ['Quad sets']),
    visit('c', '2026-08-25T05:00:00Z', 'in_progress', ['Not signed yet']),
  ], people)!;
  assert.equal(r.doctor, 'Dr. Arvind Rao');
  assert.deepEqual(r.items, [{ name: 'Quad sets', dose: '3 sets of 15 · daily', notes: 'Begin post-op day 1' }]);
  assert.equal(doctorExercises([visit('c', '2026-08-25T05:00:00Z', 'in_progress', ['X'])], people), null);
});

test('the pain trend is oldest first and says whether it got better', () => {
  const t = painTrend([session('2026-08-20', 3, { rom: 'Flexion 115°' }), session('2026-08-10', 7), session('2026-08-15', null), session('2026-08-12', 5)])!;
  assert.deepEqual(t.points.map((p) => p.value), [7, 5, 3]);
  assert.equal(t.verdict, 'better');
  assert.equal(t.change, -4);
  assert.equal(t.lastCheck?.rom, 'Flexion 115°');
  assert.equal(trendSentence(t), 'Your pain has come down from 7 to 3 out of 10 over 3 sessions.');
});

test('the trend sentence covers one session, no change and worse', () => {
  assert.equal(trendSentence(painTrend([session('2026-08-10', 6)])!), 'Your pain was 6 out of 10 at your first session.');
  assert.match(trendSentence(painTrend([session('2026-08-10', 4), session('2026-08-12', 4)])!), /stayed at 4/);
  assert.match(trendSentence(painTrend([session('2026-08-10', 2), session('2026-08-12', 5)])!), /gone up from 2 to 5.*Tell your physio/);
  assert.equal(painTrend([session('2026-08-10', null)]), null);
});
