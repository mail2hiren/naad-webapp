import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doseIn, homeLine, mentions, mergeProgramme, painScoreIn, sessionFromFacts } from '../../src/lib/therapySession.ts';
import type { FactRow } from '../../src/hooks/useAmbientFacts.ts';
import type { HomeProgrammeItem } from '../../src/types/db.ts';

const r = (x: Partial<FactRow>): FactRow => ({
  id: x.label ?? 'f', type: 'symptom', label: 'x', detail: null, negated: false, med_status: null, speaker: 'patient',
  turn_idx: 0, quote: 'q', certainty: 'stated', supported: true, problem: null, review: 'pending', ...x,
});

const TURNS = [
  { speaker: 'clinician', text: 'Rohan, aaj ghutna kaisa hai? Dard kitna hai, zero se das mein?' },
  { speaker: 'patient', text: 'Aaj chaar hai. Seedhiyan utarte waqt thoda zyada hota hai.' },
  { speaker: 'clinician', text: 'Kaunsi movement mein sabse zyada dikkat hai?' },
  { speaker: 'patient', text: 'Pura modne mein, aur squat karne mein.' },
  { speaker: 'clinician', text: 'Baithne se badhta hai ya chalne se?' },
  { speaker: 'patient', text: 'Zyada der baithne ke baad akdan aa jaati hai, chalne se theek ho jata hai.' },
  { speaker: 'clinician', text: 'Flexion ab 115 degree hai, quadriceps strength 4 by 5. Aaj step-ups aur single leg balance karenge.' },
  { speaker: 'patient', text: 'Step-ups mein halka dard hua par theek tha.' },
  { speaker: 'clinician', text: 'Ghar pe roz heel slides teen set dus baar karo, aur single leg balance tees second. Agla session teen din baad.' },
];
const FACTS = [
  r({ id: '1', label: 'knee pain', detail: '4/10', turn_idx: 1, quote: 'Aaj chaar hai' }),
  r({ id: '2', label: 'worse going downstairs', turn_idx: 1, quote: 'Seedhiyan utarte waqt thoda zyada hota hai' }),
  r({ id: '3', label: 'difficulty bending and squatting', turn_idx: 3, quote: 'Pura modne mein, aur squat karne mein' }),
  r({ id: '4', label: 'stiffness after sitting', turn_idx: 5, quote: 'Zyada der baithne ke baad akdan aa jaati hai' }),
  r({ id: '5', type: 'exam_finding', speaker: 'clinician', label: 'knee flexion 115 degrees', turn_idx: 6, quote: 'Flexion ab 115 degree hai' }),
  r({ id: '6', type: 'exam_finding', speaker: 'clinician', label: 'quadriceps strength 4/5', turn_idx: 6, quote: 'quadriceps strength 4 by 5' }),
  r({ id: '7', label: 'mild pain during step-ups', turn_idx: 7, quote: 'Step-ups mein halka dard hua par theek tha' }),
  r({ id: '8', type: 'advice', speaker: 'clinician', label: 'heel slides at home', detail: '3 sets of 10, daily', turn_idx: 8, quote: 'Ghar pe roz heel slides teen set dus baar karo' }),
  r({ id: '9', type: 'advice', speaker: 'clinician', label: 'single leg balance', detail: '30 seconds', turn_idx: 8, quote: 'single leg balance tees second' }),
  r({ id: '10', type: 'follow_up', speaker: 'clinician', label: 'next session', detail: 'in 3 days', turn_idx: 8, quote: 'Agla session teen din baad' }),
];
const LIBRARY = [
  { id: 1, name: 'Quadriceps sets', sets: 3, reps: '10 x 5 s hold' },
  { id: 3, name: 'Heel slides', sets: 3, reps: '15' },
  { id: 4, name: 'Mini squats', sets: 3, reps: '12' },
  { id: 5, name: 'Step-ups', sets: 3, reps: '10 each leg' },
  { id: 15, name: 'Single-leg balance', sets: 3, reps: '30 s each leg' },
];
const PROGRAMME: HomeProgrammeItem[] = [
  { exerciseId: '1', name: 'Quadriceps sets', sets: 3, reps: '10 x 5 s hold', timesPerWeek: 7, notes: '' },
  { exerciseId: '3', name: 'Heel slides', sets: 3, reps: '15', timesPerWeek: 7, notes: 'Stop at a comfortable stretch' },
];

test('small readers: pain score, exercise names, doses', () => {
  assert.equal(painScoreIn('4/10'), 4);
  assert.equal(painScoreIn('pain 6 out of 10'), 6);
  assert.equal(painScoreIn('quadriceps 4 by 5'), null);
  assert.equal(painScoreIn('14/10'), null);
  assert.ok(mentions('Aaj step-ups aur single leg balance karenge', 'Single-leg balance'));
  assert.ok(mentions('Step up karo', 'Step-ups'));
  assert.ok(!mentions('difficulty squatting', 'Mini squats'));
  assert.deepEqual(doseIn('3 sets of 10, daily'), { sets: 3, reps: '10', timesPerWeek: 7 });
  assert.deepEqual(doseIn('30 seconds'), { sets: null, reps: '30 s', timesPerWeek: null });
  assert.deepEqual(doseIn('2 sets, 5 days a week'), { sets: 2, reps: '', timesPerWeek: 5 });
  assert.equal(homeLine({ name: 'Heel slides', sets: 3, reps: '10', timesPerWeek: 7 }), 'Heel slides 3 × 10, daily');
});

test('a physio conversation becomes a therapy session record, each field with its words', () => {
  const d = sessionFromFacts(FACTS, TURNS, LIBRARY, PROGRAMME);
  assert.deepEqual(d.pain, { value: '4', quotes: ['Aaj chaar hai'] });
  assert.equal(d.rom.value, 'Knee flexion 115 degrees');
  assert.deepEqual(d.rom.quotes, ['Flexion ab 115 degree hai']);
  assert.equal(d.strength.value, 'Quadriceps strength 4/5');
  assert.equal(d.mobility.value, 'Worse going downstairs; Difficulty bending and squatting; Stiffness after sitting');
  assert.equal(d.tolerance.value, 'Mild pain during step-ups');
  // Done in the room (turn 6), not the home instructions (turn 8).
  assert.deepEqual(d.exercises.map((e) => e.name), ['Step-ups', 'Single-leg balance']);
  assert.deepEqual(d.home.map((h) => [h.name, h.sets, h.reps, h.timesPerWeek, h.inProgramme]), [
    ['Heel slides', 3, '10', 7, true],
    ['Single-leg balance', 3, '30 s', 7, false],
  ]);
  assert.equal(d.nextSession.value, 'in 3 days');
  assert.match(d.note, /^Pain 4\/10\. /);
  assert.match(d.note, /Done today: Step-ups, Single-leg balance \(mild pain during step-ups\)\./);
  assert.match(d.note, /Next session in 3 days\.$/);
  assert.ok(d.any);
});

test('rejected and unsupported facts stay out; edits win', () => {
  const d = sessionFromFacts([
    r({ id: 'a', label: 'knee pain', detail: '4/10', review: 'edited', edited_label: 'knee pain', edited_detail: '3/10' }),
    r({ id: 'b', type: 'exam_finding', label: 'knee flexion 130 degrees', supported: false }),
    r({ id: 'c', type: 'exam_finding', label: 'quadriceps strength 5/5', review: 'rejected' }),
  ], [], LIBRARY, PROGRAMME);
  assert.equal(d.pain.value, '3');
  assert.equal(d.rom.value, '');
  assert.equal(d.strength.value, '');
  assert.deepEqual(d.home, []);
});

test('home changes update a said dose and add new exercises, keeping notes', () => {
  const d = sessionFromFacts(FACTS, TURNS, LIBRARY, PROGRAMME);
  const next = mergeProgramme(PROGRAMME, d.home);
  assert.equal(next.length, 3);
  assert.deepEqual(next[1], { exerciseId: '3', name: 'Heel slides', sets: 3, reps: '10', timesPerWeek: 7, notes: 'Stop at a comfortable stretch' });
  assert.equal(next[2].name, 'Single-leg balance');
  assert.equal(next[2].exerciseId, '15');
});

test('nothing said, nothing drafted', () => {
  const d = sessionFromFacts([], [], LIBRARY, PROGRAMME);
  assert.equal(d.any, false);
  assert.equal(d.note, '');
});
