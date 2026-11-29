import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daysIn, draftsFromFacts, foodIn, plusDays, scheduleIn } from '../../src/lib/visitDrafts.ts';
import type { FactRow } from '../../src/hooks/useAmbientFacts.ts';

const r = (x: Partial<FactRow>): FactRow => ({
  id: x.label ?? 'f', type: 'prescription', label: 'x', detail: null, negated: false, med_status: null, speaker: 'clinician',
  turn_idx: 0, quote: 'q', certainty: 'stated', supported: true, problem: null, review: 'pending', ...x,
});

test('durations, schedules and food timing from English, Hindi or a mix', () => {
  assert.equal(daysIn('5 days'), 5);
  assert.equal(daysIn('paanch din'), 5);
  assert.equal(daysIn('review in 2 weeks'), 14);
  assert.equal(daysIn('do hafte baad'), 14);
  assert.equal(daysIn('1 month'), 30);
  assert.equal(daysIn('when needed'), null);
  assert.equal(scheduleIn('one at night after food'), '0-0-1');
  assert.equal(scheduleIn('din mein do baar'), '1-0-1');
  assert.equal(scheduleIn('subah'), '1-0-0');
  assert.equal(foodIn('khali pet'), 'Before food (empty stomach)');
  assert.equal(foodIn('khane ke baad'), 'After food');
  assert.equal(plusDays('2026-11-29', 14), '2026-12-13');
});

test('what the doctor said becomes prescription, test, follow-up and advice drafts', () => {
  const d = draftsFromFacts([
    r({ id: 'a', label: 'etoricoxib 90 mg', detail: 'one at night after food, 5 days', quote: 'Etoricoxib 90 ek goli raat ko khane ke baad paanch din' }),
    r({ id: 'b', label: 'pantoprazole', detail: 'morning, empty stomach', quote: 'pantoprazole subah khali pet' }),
    r({ id: 'c', label: 'zentocin', quote: 'zentocin' }),
    r({ id: 'd', type: 'order', label: 'knee x-ray', detail: 'standing AP and lateral', quote: 'Knee ka X-ray karwa lijiye' }),
    r({ id: 'e', type: 'order', label: 'HbA1c', quote: 'HbA1c karwa lijiye' }),
    r({ id: 'f', type: 'follow_up', label: 'review in 2 weeks', detail: 'with the X-ray', quote: 'Do hafte baad X-ray leke aaiye' }),
    r({ id: 'g', type: 'advice', label: 'ice application', detail: 'three times a day', quote: 'Ice lagaiye din mein teen baar' }),
  ], '2026-11-29');
  assert.deepEqual(d.rx[0], { factId: 'a', quote: 'Etoricoxib 90 ek goli raat ko khane ke baad paanch din', name: 'Etoricoxib', dosage: '90 mg', frequency: '0-0-1', duration: '5 days', food: 'After food', known: true });
  assert.equal(d.rx[1].name, 'Pantoprazole');
  assert.equal(d.rx[1].dosage, '40 mg');
  assert.equal(d.rx[1].frequency, '1-0-0');
  assert.equal(d.rx[1].food, 'Before food (empty stomach)');
  assert.equal(d.rx[2].known, false, 'a medicine not in the list is flagged');
  assert.equal(d.tests[0].name, 'X-ray, knee (AP and lateral)');
  assert.equal(d.tests[1].name, 'HbA1c');
  assert.equal(d.followUp?.dueOn, '2026-12-13');
  assert.equal(d.advice[0].text, 'Ice application, three times a day');
});

test('no drafts from rejected, unverified or patient-spoken facts; a shoulder X-ray is not a knee X-ray', () => {
  const d = draftsFromFacts([
    r({ id: 'a', label: 'etoricoxib', review: 'rejected' }),
    r({ id: 'b', label: 'aceclofenac', supported: false }),
    r({ id: 'c', label: 'amlodipine', speaker: 'patient' }),
    r({ id: 'd', type: 'order', label: 'shoulder x-ray', quote: 'Shoulder ka X-ray' }),
    r({ id: 'e', type: 'order', label: 'x-ray of the wrist', quote: 'wrist ka x-ray' }),
  ], '2026-11-29');
  assert.equal(d.rx.length, 0);
  assert.equal(d.tests[0].name, 'X-ray, shoulder');
  assert.equal(d.tests[1].known, false);
  assert.equal(d.tests[1].type, 'xray');
  assert.equal(d.followUp, null);
});
