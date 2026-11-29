import { test } from 'node:test';
import assert from 'node:assert/strict';
import { factLine, gaps, mustNotMiss, noteSections, noteText } from '../../src/lib/factsNote.ts';
import type { FactRow } from '../../src/hooks/useAmbientFacts.ts';

const r = (x: Partial<FactRow>): FactRow => ({
  id: x.label ?? 'f', type: 'symptom', label: 'x', detail: null, negated: false, med_status: null, speaker: 'patient',
  turn_idx: 0, quote: 'q', certainty: 'stated', supported: true, problem: null, review: 'pending', ...x,
});

test('a fact reads as one plain line', () => {
  assert.equal(factLine(r({ type: 'allergy', label: 'penicillin', detail: 'rash' })), 'Allergy: penicillin (rash)');
  assert.equal(factLine(r({ label: 'night pain', negated: true })), 'No night pain');
  assert.equal(factLine(r({ type: 'complaint', label: 'knee pain', certainty: 'uncertain' })), 'Knee pain (not sure)');
  assert.equal(factLine(r({ type: 'medication', label: 'metformin', review: 'edited', edited_label: 'metformin SR', edited_detail: '1 g' })), 'Takes: metformin SR (1 g)');
});

test('only accepted, verified facts go to the note, each to its section', () => {
  const s = noteSections([
    r({ type: 'complaint', label: 'knee pain', review: 'accepted' }),
    r({ type: 'exam_finding', label: 'crepitus', speaker: 'clinician', review: 'accepted' }),
    r({ type: 'order', label: 'x-ray', speaker: 'clinician', review: 'edited', edited_label: 'knee x-ray' }),
    r({ type: 'symptom', label: 'swelling', review: 'pending' }),
    r({ type: 'symptom', label: 'fever', review: 'accepted', supported: false }),
    r({ type: 'symptom', label: 'cough', review: 'rejected' }),
  ]);
  assert.deepEqual(s.history.map((f) => f.label), ['knee pain']);
  assert.deepEqual(s.examination.map((f) => f.label), ['crepitus']);
  assert.deepEqual(s.plan.map((f) => f.label), ['x-ray']);
});

test('left out: said, not rejected, not in the note; allergy and Rx block sign-off', () => {
  const facts = [
    r({ type: 'complaint', label: 'knee pain' }),
    r({ type: 'allergy', label: 'penicillin' }),
    r({ type: 'prescription', label: 'etoricoxib', speaker: 'clinician' }),
    r({ type: 'symptom', label: 'swelling', review: 'rejected' }),
    r({ type: 'symptom', label: 'fever', supported: false }),
  ];
  const note = {
    soapSummary: { history: 'Knee pain 2 months', examination: [], assessment: [], plan: '' },
    rehabExercises: [], precautions: [], dosAndDonts: [], lastUpdatedBy: '', timestamp: '',
  };
  const g = gaps(facts, noteText(note, []));
  assert.deepEqual(g.map((f) => f.label), ['penicillin', 'etoricoxib']);
  assert.equal(mustNotMiss(g).length, 2);
  const rx = [{ medicationId: 'm', name: 'Etoricoxib', dosage: '90 mg', frequency: '', duration: '', foodInstruction: '', isStockAvailable: true, substitutionApproved: false, price: 0 }];
  assert.deepEqual(gaps(facts, noteText({ ...note, precautions: ['Allergic to penicillin'] }, rx)).length, 0);
});
