import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify, pieces, quoteFor, replacePiece, shown, structure } from '../../src/lib/historyView.ts';

// What "Add to note" writes for the demo knee visit (factLine format).
const FROM_FACTS = [
  'Right knee pain (2 months)',
  'Worse on stairs',
  'Mild swelling',
  'No night pain',
  'No fall',
  'Morning stiffness (about 30 minutes)',
  'No locking or giving way',
  'Past history: diabetes',
  'Takes: metformin (500 mg twice daily)',
  'Allergy: penicillin (rash all over the body)',
].join('\n');

test('a history from the conversation reads in the clinical order', () => {
  const v = structure(FROM_FACTS);
  assert.deepEqual(v.alerts.map((p) => p.text), ['Allergy: penicillin (rash all over the body)']);
  assert.equal(v.complaint?.text, 'Right knee pain (2 months)');
  // In the order a pain history is taken: associated, timing, worse with.
  assert.deepEqual(v.story.map((p) => [p.tag, p.text]), [
    ['Associated', 'Mild swelling'],
    ['Timing', 'Morning stiffness (about 30 minutes)'],
    ['Worse with', 'Worse on stairs'],
  ]);
  assert.deepEqual(v.denies.map(shown), ['Night pain', 'Fall', 'Locking or giving way']);
  assert.deepEqual(v.medicines.map(shown), ['Metformin (500 mg twice daily)']);
  assert.deepEqual(v.background.map(shown), ['Diabetes']);
});

test('a typed or AI paragraph is split into its sentences', () => {
  const v = structure('Right knee pain for 2 months after a fall while playing. Pain is sharp, 6/10, worse on climbing stairs and better with rest. Pain radiates down the leg at times. No fever. Tried paracetamol with little relief.');
  assert.equal(v.complaint?.tag, 'Onset');
  // A sentence with several parts gets its first tag; the text keeps all of it.
  assert.deepEqual(v.story.map((p) => p.tag), ['Radiation', 'Worse with']);
  assert.deepEqual(v.denies.map(shown), ['Fever']);
  assert.deepEqual(v.medicines.map(shown), ['Tried paracetamol with little relief']);
});

test('point kinds', () => {
  assert.equal(classify('RED FLAG: chest pain on exertion').kind, 'alert');
  assert.equal(classify('Complaint: cough for 1 week').kind, 'complaint');
  assert.equal(classify('Not able to sit for long').kind, 'story');
  assert.equal(classify('Denies weight loss').kind, 'denies');
  assert.equal(classify('No history of trauma').kind, 'denies');
  assert.equal(classify('Known case of hypertension').kind, 'past');
  assert.equal(classify('Father has diabetes').kind, 'family');
  assert.equal(classify('Smokes 10 a day').kind, 'social');
  assert.equal(classify('BP 140/90').kind, 'vital');
  assert.equal(classify('Pain is burning').tag, 'Character');
  assert.equal(classify('Eases with rest').tag, 'Better with');
});

test('editing one point changes only that point in the saved text', () => {
  const text = '- Right knee pain (2 months)\nWorse on stairs. Better with rest and ice packs at home in the evening.';
  const ps = pieces(text);
  assert.equal(ps.length, 3);
  assert.equal(replacePiece(text, ps[0], 'Right knee pain (3 months)'), '- Right knee pain (3 months)\nWorse on stairs. Better with rest and ice packs at home in the evening.');
  assert.equal(replacePiece(text, ps[1], 'Worse on stairs and squatting'), '- Right knee pain (2 months)\nWorse on stairs and squatting. Better with rest and ice packs at home in the evening.');
  assert.equal(replacePiece(text, ps[0], ''), 'Worse on stairs. Better with rest and ice packs at home in the evening.');
});

test('the patient\'s words behind a point', () => {
  assert.equal(quoteFor('Worse on stairs', [{ label: 'worse on stairs', quote: 'seedhiyan chadhte waqt' }]), 'seedhiyan chadhte waqt');
  assert.equal(quoteFor('Fever', [{ label: 'cough', quote: 'x' }]), null);
});

test('an AI draft written as "Label: value" lines reads the same way; empty values are hidden', () => {
  const v = structure([
    'Chief complaint: Palpitations',
    'Pain location: None',
    'Pain severity: Not applicable',
    'Pain duration: 2 weeks (episodes of a few minutes)',
    'Trauma: No trauma reported',
    'Aggravating factors: Exertion, stairs',
    'Relieving factors: Rest',
    'Prior treatment: None',
    'Medications: Metformin 500 mg twice daily',
  ].join('\n'));
  assert.equal(v.complaint && shown(v.complaint), 'Palpitations');
  assert.deepEqual(v.story.map((p) => [p.tag, shown(p)]), [
    ['Onset', '2 weeks (episodes of a few minutes)'],
    ['Worse with', 'Exertion, stairs'],
    ['Better with', 'Rest'],
  ]);
  assert.deepEqual(v.denies.map(shown), ['Trauma', 'Prior treatment']);
  assert.deepEqual(v.medicines.map(shown), ['Metformin 500 mg twice daily']);
});

test('a denial never backs a positive point', () => {
  const facts = [{ label: 'fall', quote: 'Gir gaya tha aisa kuch nahi', negated: true }];
  assert.equal(quoteFor('Started after a minor fall at home', facts), null);
  assert.equal(quoteFor('No fall', facts), 'Gir gaya tha aisa kuch nahi');
});
