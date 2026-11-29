import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classesOf, findDrugs, rxWarnings } from '../../src/lib/rxSafety.ts';
import { searchIcd } from '../../src/lib/icd10.ts';
import { adviceText } from '../../src/lib/advice.ts';

test('drug search and classes', () => {
  assert.equal(findDrugs('etori')[0].name, 'Etoricoxib');
  assert.deepEqual(classesOf('Amoxicillin + Clavulanate 625'), ['penicillin', 'antibiotic']);
  assert.deepEqual(classesOf('something unknown'), []);
});

test('allergy warnings cover the drug class', () => {
  const w = rxWarnings([{ name: 'Amoxicillin + Clavulanate' }], ['Penicillin']);
  assert.equal(w[0].level, 'danger');
  assert.match(w[0].text, /allergic to Penicillin/);
  assert.equal(rxWarnings([{ name: 'Azithromycin' }], ['Penicillin']).length, 0);
});

test('two NSAIDs, NSAID with a blood thinner, NSAID without stomach protection', () => {
  const w = rxWarnings([{ name: 'Etoricoxib' }, { name: 'Diclofenac' }, { name: 'Warfarin' }], []);
  assert.ok(w.some((x) => /same kind \(NSAID painkillers\)/.test(x.text)));
  assert.ok(w.some((x) => x.level === 'danger' && /bleeding/.test(x.text)));
  assert.ok(w.some((x) => /without stomach protection/.test(x.text)));
  assert.ok(!rxWarnings([{ name: 'Etoricoxib' }, { name: 'Pantoprazole' }], []).some((x) => /stomach protection/.test(x.text)));
});

test('ICD-10 search by code, name or everyday words', () => {
  assert.equal(searchIcd('M17')[0].code, 'M17.0');
  assert.equal(searchIcd('frozen')[0].code, 'M75.0');
  assert.equal(searchIcd('tennis')[0].code, 'M77.1');
  assert.equal(searchIcd('x').length, 0);
  assert.ok(searchIcd('osteoarthritis knee').some((i) => i.code.startsWith('M17')));
});

test('advice comes back in the patient\'s language', () => {
  assert.deepEqual(adviceText(['knee:0'], 'en'), ['Apply ice for 15 minutes, three times a day.']);
  assert.match(adviceText(['knee:0'], 'hi')[0], /बर्फ/);
  assert.match(adviceText(['knee:0'], 'mr')[0], /बर्फ/);
});
