import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askChart, brief, medicineCourse, sinceLast, timeline, trends, type HistoryInput } from '../../src/lib/patientHistory.ts';
import { historyEncounters, historyLabs, historyPrescriptions, historyVitals } from '../../src/mock/historySeed.ts';

const h: HistoryInput = {
  patient: { id: 'p-meera', conditions: ['Hypertension'], allergies: [], medications: [] } as never,
  encounters: historyEncounters, prescriptions: historyPrescriptions, labs: historyLabs, vitals: historyVitals, sessions: [],
  doctorName: () => 'Dr. Sagar', now: new Date('2026-08-29T06:00:00Z'),
};

test('the timeline lists visits and results, newest first, each with a source', () => {
  const t = timeline(h);
  assert.equal(t[0].kind, 'result');
  assert.ok(t.some((e) => e.kind === 'visit' && e.lines.some((l) => /Diagnosis: Bilateral primary osteoarthritis/.test(l))));
  assert.ok(t.every((e) => e.source));
});

test('medicine course: started, stopped, current', () => {
  const m = medicineCourse(h);
  const eto = m.find((x) => x.name === 'Etoricoxib')!;
  const ace = m.find((x) => x.name === 'Aceclofenac')!;
  assert.equal(eto.current, false);
  assert.equal(ace.current, true);
  assert.equal(ace.times, 2);
  assert.equal(m.find((x) => x.name === 'Cholecalciferol')!.current, false);
});

test('trends: BP, weight, pain and a repeated test', () => {
  const t = trends(h);
  const bp = t.find((x) => x.key === 'bp')!;
  assert.deepEqual(bp.points.map((p) => p.value), [158, 150, 142]);
  assert.ok(t.find((x) => x.key === 'weight'));
  assert.ok(t.find((x) => x.key === 'pain'));
  assert.deepEqual(t.find((x) => x.key === 'Vitamin D and B12')!.points.map((p) => p.value), [14, 31]);
});

test('since last visit and the brief say what changed', () => {
  const s = sinceLast(h).map((x) => x.text);
  assert.match(s[0], /^Last seen 30 days ago by Dr. Sagar: Bilateral primary osteoarthritis/);
  assert.ok(s.some((x) => /Stopped last time: Cholecalciferol/.test(x)));
  assert.ok(s.some((x) => /Weight 72 kg, down from 73 kg/.test(x)));
  assert.ok(s.some((x) => /New result: Vitamin D 31.*before: Vitamin D 14/.test(x)));
  assert.ok(s.some((x) => /Blood pressure 142\/90 mmHg, down from 150\/94 mmHg/.test(x)));
  const b = brief(h);
  assert.match(b, /^Bilateral primary osteoarthritis of knee, Essential hypertension; on Aceclofenac, Pantoprazole, Amlodipine\. Last seen 30 days ago/);
});

test('Ask the chart answers from the record, in English or Hinglish, with sources', () => {
  const a = askChart('When did we start Aceclofenac?', h);
  assert.match(a.answer, /Aceclofenac was first prescribed on 15 May 2026 and is on the latest prescription/);
  assert.ok(a.sources.length);
  assert.match(askChart('etoricoxib kab band kiya?', h).answer, /last given on 20 Feb 2026 \(not on the latest prescription\)/);
  assert.match(askChart('last vitamin D?', h).answer, /^Latest Vitamin D and B12: Vitamin D 31/);
  assert.match(askChart('BP trend', h).answer, /^Blood pressure: 142\/90 mmHg/);
  assert.match(askChart('allergies?', h).answer, /No allergies recorded/);
  assert.match(askChart('any acidity?', h).answer, /Found in the record: .*Acidity/i);
  assert.equal(askChart('MRI spine?', h).answer, "That is not in this patient's record.");
});

test('a therapy patient with no doctor visits is not a "first visit"', () => {
  const sessions = [
    { id: 's1', org_id: 'org1', patient_id: 'p-rohan', plan_id: 'pl', date: '2026-08-10', pain_score: 6, rom: 'Knee flexion 0-90 deg' },
    { id: 's2', org_id: 'org1', patient_id: 'p-rohan', plan_id: 'pl', date: '2026-08-24', pain_score: 4, rom: 'Knee flexion 0-110 deg' },
  ] as never[];
  const b = brief({ ...h, patient: { id: 'p-rohan', conditions: [], allergies: [], medications: [] } as never, encounters: [], prescriptions: [], labs: [], vitals: [], sessions });
  assert.match(b, /2 therapy sessions so far, last 5 days ago; pain 6 → 4\/10; Knee flexion 0-110 deg\./);
});
