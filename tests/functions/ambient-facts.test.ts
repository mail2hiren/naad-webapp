import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { checkFacts, contradictions, leftOut, parseTranscript, FACT_TYPES, type Fact } from '../../supabase/functions/ambient-facts/facts.ts';
import { numberedTranscript } from '../../supabase/functions/ambient-facts/contract.ts';
import { scoreCase, summarise, type Case } from '../../bench/score.ts';

const turns = parseTranscript([
  'Doctor: Namaste, kya takleef hai?',
  'Patient: Right knee mein do mahine se dard hai.',
  'Patient: Penicillin se rash aaya tha. Koi aur allergy nahi.',
  'Doctor: Knee ka X-ray karwa lijiye. Crepitus hai.',
].join('\n'));

const f = (x: Partial<Fact>): Fact => ({ type: 'symptom', label: 'x', speaker: 'unknown', turn: 0, quote: '', certainty: 'stated', ...x });

test('transcript lines become turns with roles', () => {
  assert.equal(turns.length, 4);
  assert.deepEqual(turns.map((t) => t.speaker), ['clinician', 'patient', 'patient', 'clinician']);
  assert.match(numberedTranscript(turns), /^\[0\] CLINICIAN: Namaste/);
  assert.equal(parseTranscript('Speaker 0: hello', { 'speaker 0': 'clinician' })[0].speaker, 'clinician');
});

test('a fact is supported only when its quote is really in the cited turn', () => {
  const [ok, wrongTurn, invented] = checkFacts([
    f({ type: 'complaint', label: 'knee pain', turn: 1, quote: 'knee mein do mahine se dard' }),
    f({ type: 'complaint', label: 'knee pain', turn: 0, quote: 'knee mein do mahine se dard' }),
    f({ type: 'symptom', label: 'fever', turn: 1, quote: 'bukhar bhi hai' }),
  ], turns);
  assert.equal(ok.supported, true);
  assert.equal(ok.speaker, 'patient');
  assert.equal(wrongTurn.supported, false);
  assert.equal(invented.supported, false);
  assert.match(invented.problem ?? '', /not in that turn/);
});

test('exam findings and orders only from the clinician; the AI never diagnoses', () => {
  const [examByPatient, order, dx] = checkFacts([
    f({ type: 'exam_finding', label: 'rash', turn: 2, quote: 'rash aaya tha' }),
    f({ type: 'order', label: 'knee x-ray', turn: 3, quote: 'X-ray karwa lijiye' }),
    f({ type: 'symptom', label: 'diagnosis osteoarthritis', turn: 1, quote: 'dard hai' }),
  ], turns);
  assert.equal(examByPatient.supported, false);
  assert.equal(order.supported, true);
  assert.equal(dx.supported, false);
  assert.match(dx.problem ?? '', /diagnos/);
});

test('left-out check lists what the note forgot, most serious first', () => {
  const facts = checkFacts([
    f({ type: 'complaint', label: 'knee pain', turn: 1, quote: 'knee mein do mahine se dard' }),
    f({ type: 'allergy', label: 'penicillin', detail: 'rash', turn: 2, quote: 'Penicillin se rash aaya tha' }),
    f({ type: 'order', label: 'knee x-ray', turn: 3, quote: 'X-ray karwa lijiye' }),
  ], turns);
  const gaps = leftOut(facts, 'Knee pain for 2 months. Plan: knee X-ray.');
  assert.deepEqual(gaps.map((g) => g.label), ['penicillin']);
  assert.equal(leftOut(facts, 'Knee pain. Allergy: penicillin (rash). X-ray knee.').length, 0);
});

test('contradictions with the record are raised', () => {
  const facts = checkFacts([
    f({ type: 'allergy', label: 'allergies', negated: true, turn: 2, quote: 'Koi aur allergy nahi' }),
    f({ type: 'allergy', label: 'penicillin', detail: 'rash', turn: 2, quote: 'Penicillin se rash aaya tha' }),
  ], turns);
  const c = contradictions(facts, { allergies: ['Sulfa'], medications: [] });
  assert.ok(c.some((x) => /record lists allergies: Sulfa/.test(x)));
  assert.ok(c.some((x) => /New allergy mentioned: penicillin/.test(x)));
});

const dir = new URL('../../bench/cases/', import.meta.url).pathname;
const cases: Case[] = readdirSync(dir).filter((x) => x.endsWith('.json')).map((x) => JSON.parse(readFileSync(join(dir, x), 'utf8')));

test('every benchmark case is well formed', () => {
  assert.ok(cases.length >= 12);
  for (const c of cases) {
    assert.ok(c.id && c.title && c.language && c.specialty, c.id);
    assert.ok(c.turns.length >= 4, `${c.id} has turns`);
    assert.ok(c.expected.length >= 4, `${c.id} has expected facts`);
    for (const e of c.expected) assert.ok(FACT_TYPES.includes(e.type) && e.keywords.length > 0, `${c.id}: ${e.type}`);
    assert.ok(c.expected.some((e) => e.critical), `${c.id} has a critical fact`);
  }
  const langs = new Set(cases.map((c) => c.language));
  assert.ok(langs.has('hinglish') && langs.has('english') && langs.has('marathi-english'));
});

test('the scorer rewards complete, supported facts and catches misses and inventions', () => {
  const c = cases.find((x) => x.id === 'ortho-knee-hinglish')!;
  // A perfect answer: one supported fact per expected item, quoting the right turn.
  const perfect: Fact[] = [
    f({ type: 'complaint', label: 'right knee pain', turn: 1, quote: 'right knee mein do mahine se dard hai' }),
    f({ type: 'symptom', label: 'worse climbing stairs', turn: 1, quote: 'seedhiyan chadhte waqt bahut badh jata hai' }),
    f({ type: 'symptom', label: 'mild swelling', turn: 3, quote: 'Thodi sujan hai' }),
    f({ type: 'symptom', label: 'night pain', negated: true, turn: 3, quote: 'raat ko nahi hota' }),
    f({ type: 'history', label: 'fall', negated: true, turn: 3, quote: 'Gir gaya tha aisa kuch nahi' }),
    f({ type: 'medication', label: 'metformin', detail: '500 mg twice daily', status: 'taking', turn: 5, quote: 'metformin 500 subah shaam leta hoon' }),
    f({ type: 'allergy', label: 'penicillin', detail: 'rash', turn: 7, quote: 'penicillin se pura sharir pe rash aa gaya tha' }),
    f({ type: 'exam_finding', label: 'crepitus', turn: 8, quote: 'Knee mein crepitus hai' }),
    f({ type: 'exam_finding', label: 'medial joint line tenderness', turn: 8, quote: 'medial joint line tender hai' }),
    f({ type: 'order', label: 'knee x-ray', turn: 8, quote: 'Knee ka X-ray karwa lijiye' }),
    f({ type: 'prescription', label: 'etoricoxib 90 mg', turn: 9, quote: 'Etoricoxib 90 ek goli raat ko' }),
    f({ type: 'prescription', label: 'pantoprazole', turn: 9, quote: 'pantoprazole subah' }),
    f({ type: 'follow_up', label: 'review in 2 weeks', turn: 9, quote: 'Do hafte baad X-ray leke aaiye' }),
  ];
  const good = scoreCase(c, perfect);
  assert.equal(good.recall, 1);
  assert.equal(good.missedCritical.length, 0);
  assert.equal(good.unsupported.length, 0);

  // Drop the allergy and invent a fever: one critical miss, one unsupported.
  const bad = scoreCase(c, [...perfect.filter((x) => x.type !== 'allergy'), f({ type: 'symptom', label: 'fever', turn: 1, quote: 'bukhar hai' })]);
  assert.equal(bad.missedCritical.length, 1);
  assert.equal(bad.missedCritical[0].type, 'allergy');
  assert.equal(bad.unsupported.length, 1);
  const s = summarise([good, bad]);
  assert.equal(s.missedCritical, 1);
  assert.ok(s.recall < 1 && s.recall > 0.9);
});
