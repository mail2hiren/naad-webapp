// The facts engine edge function: consent first, then the same hospital, role
// and budget gates as transcribe-and-extract; facts are checked against the
// words before they are stored; patient words never reach the logs.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../../supabase/functions/ambient-facts/handler.ts';
import { FACTS_MODEL, FACTS_TOOL } from '../../supabase/functions/ambient-facts/contract.ts';
import { ENV, fakeSupabase, seedDb, type Db } from './fakes.ts';

const TRANSCRIPT = [
  'Doctor: Namaste, kya takleef hai?',
  'Patient: Right knee mein do mahine se dard hai.',
  'Patient: Penicillin se rash aaya tha.',
  'Doctor: Knee mein crepitus hai. Knee ka X-ray karwa lijiye.',
].join('\n');

const FACTS = [
  { type: 'complaint', label: 'right knee pain', detail: '2 months', turn: 1, quote: 'Right knee mein do mahine se dard hai', certainty: 'stated' },
  { type: 'allergy', label: 'penicillin', detail: 'rash', turn: 2, quote: 'Penicillin se rash aaya tha', certainty: 'stated' },
  { type: 'exam_finding', label: 'crepitus', turn: 3, quote: 'Knee mein crepitus hai', certainty: 'stated' },
  { type: 'order', label: 'knee x-ray', turn: 3, quote: 'Knee ka X-ray karwa lijiye', certainty: 'stated' },
  { type: 'symptom', label: 'fever', turn: 1, quote: 'bukhar bhi hai', certainty: 'stated' },
  { type: 'exam_finding', label: 'swelling', turn: 1, quote: 'dard hai', certainty: 'stated' },
];

function vendor(opts: { status?: number; reply?: Record<string, unknown> } = {}) {
  const calls: { url: string; body: Record<string, unknown>; headers: Record<string, string> }[] = [];
  const fetchFn = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), body: JSON.parse(String(init?.body ?? '{}')), headers: init?.headers as Record<string, string> });
    if (opts.status) return new Response('vendor said: Right knee mein do mahine se dard', { status: opts.status });
    return Response.json(opts.reply ?? {
      stop_reason: 'tool_use',
      content: [{ type: 'thinking', thinking: '' }, { type: 'tool_use', name: 'record_facts', input: { facts: FACTS } }],
      usage: { input_tokens: 2000, output_tokens: 1000 },
    });
  }) as typeof fetch;
  return { calls, fetch: fetchFn };
}

function seed(): Db {
  return { ...seedDb(), ambient_sessions: [], ambient_turns: [], ambient_facts: [] };
}

async function call(caller: string | null, body: Record<string, unknown>, v = vendor(), db = seed()) {
  const req = new Request('https://example.supabase.co/functions/v1/ambient-facts', {
    method: 'POST', headers: { authorization: 'Bearer jwt', 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  const res = await handle(req, { env: (k) => ENV[k], fetch: v.fetch, createClient: fakeSupabase(db, caller) });
  return { res, json: await res.json(), db, v };
}

const ok = { stage: 'consult', patient_id: 'pt-1', encounter_id: 'enc-1', consent: 'given', consent_quote: 'Haan, theek hai', transcript: TRANSCRIPT };

test('facts come back checked against the words, and are stored for review', async () => {
  const { res, json, db, v } = await call('u-surg', ok);
  assert.equal(res.status, 200);
  assert.equal(v.calls.length, 1);
  const byLabel = Object.fromEntries(json.facts.map((f: { label: string }) => [f.label, f]));
  assert.equal(byLabel['right knee pain'].supported, true);
  assert.equal(byLabel['right knee pain'].speaker, 'patient');
  assert.equal(byLabel['crepitus'].supported, true);
  assert.equal(byLabel['crepitus'].speaker, 'clinician');
  assert.equal(byLabel['fever'].supported, false, 'an invented quote is not supported');
  assert.equal(byLabel['swelling'].supported, false, 'an exam finding from the patient is not supported');
  assert.equal(db.ambient_sessions.length, 1);
  assert.equal(db.ambient_sessions[0].consent_quote, 'Haan, theek hai');
  assert.equal(db.ambient_sessions[0].practitioner_id, 'pr-surg');
  assert.equal(db.ambient_turns.length, 4);
  assert.equal(db.ambient_facts.length, FACTS.length);
  assert.ok(db.ambient_facts.every((f) => f.review === 'pending' && f.session_id === json.session_id));
  assert.equal(db.ai_usage_log.length, 1);
  assert.ok(Math.abs(Number(db.ai_usage_log[0].estimated_cost_usd) - (2000 * 4 + 1000 * 20) / 1e6) < 1e-9);
});

test('the request follows the pinned contract (no forced tool choice, strict tool, fallback)', async () => {
  const { v } = await call('u-surg', ok);
  const b = v.calls[0].body as Record<string, any>;
  assert.equal(b.model, FACTS_MODEL);
  assert.deepEqual(b.tool_choice, { type: 'auto' });
  assert.equal(b.tools[0].name, FACTS_TOOL.name);
  assert.equal(b.tools[0].strict, true);
  assert.equal(b.fallbacks, 'default');
  assert.equal(v.calls[0].headers['anthropic-beta'], 'server-side-fallback-2026-07-01');
  assert.match(b.messages[0].content, /\[1\] PATIENT: Right knee/);
});

test('without consent nothing is sent or stored', async () => {
  for (const consent of ['declined', 'not_asked']) {
    const { res, db, v } = await call('u-surg', { ...ok, consent });
    assert.equal(res.status, 403);
    assert.equal(v.calls.length, 0);
    assert.equal(db.ambient_sessions.length + db.ambient_turns.length + db.ai_usage_log.length, 0);
  }
  assert.equal((await call('u-surg', { ...ok, consent: undefined })).res.status, 400);
});

test('hospital and role gates refuse before anything is spent', async () => {
  const refused: [string | null, Record<string, unknown>, number][] = [
    [null, ok, 401],
    ['u-pt1', ok, 403],
    ['u-pharm', ok, 403],
    ['u-recep', ok, 403],
    ['u-surg', { ...ok, stage: 'reception' }, 403],
    ['u-surg', { ...ok, patient_id: 'pt-2', encounter_id: undefined }, 403],
    ['u-surg', { ...ok, encounter_id: 'enc-2' }, 403],
    ['u-physio', { ...ok, stage: 'physio', plan_id: 'plan-2' }, 403],
    ['u-surg2', ok, 403],
  ];
  for (const [who, body, status] of refused) {
    const { res, db, v } = await call(who, body);
    assert.equal(res.status, status, `${who} ${JSON.stringify(body).slice(0, 60)}`);
    assert.equal(v.calls.length, 0);
    assert.equal(db.ambient_sessions.length + db.ai_usage_log.length, 0);
  }
  assert.equal((await call('u-recep', { ...ok, stage: 'reception', encounter_id: undefined })).res.status, 200);
  assert.equal((await call('u-physio', { ...ok, stage: 'physio', plan_id: 'plan-1' })).res.status, 200);
});

test('the monthly AI budget is a hard stop', async () => {
  const db = seed();
  db.ai_usage_log.push({ org_id: 'org1', estimated_cost_usd: 45, ts: new Date().toISOString() });
  const { res, json, v } = await call('u-surg', ok, vendor(), db);
  assert.equal(res.status, 402);
  assert.equal(json.error, 'budget_exceeded');
  assert.equal(v.calls.length, 0);
});

test('bad input is refused: empty, too long, unknown stage', async () => {
  assert.equal((await call('u-surg', { ...ok, transcript: '' })).res.status, 400);
  assert.equal((await call('u-surg', { ...ok, stage: 'ward' })).res.status, 400);
  const long = Array.from({ length: 401 }, (_, i) => ({ speaker: 'patient', text: `turn ${i}` }));
  assert.equal((await call('u-surg', { ...ok, transcript: undefined, turns: long })).res.status, 413);
});

test('structured turns are accepted; an unknown speaker becomes "unknown"', async () => {
  const { res, db } = await call('u-surg', { ...ok, transcript: undefined, turns: [
    { speaker: 'clinician', text: 'Namaste, kya takleef hai?' },
    { speaker: 'patient', text: 'Right knee mein do mahine se dard hai.' },
    { speaker: 'robot', text: 'Penicillin se rash aaya tha.' },
    { speaker: 'clinician', text: 'Knee mein crepitus hai. Knee ka X-ray karwa lijiye.' },
  ] });
  assert.equal(res.status, 200);
  assert.equal(db.ambient_turns[2].speaker, 'unknown');
});

test('a vendor failure, refusal or missing tool call is a clean 502 that leaks no words', async () => {
  const logs: string[] = [];
  const orig = console.error;
  console.error = (...a: unknown[]) => { logs.push(a.join(' ')); };
  try {
    const cases = [
      vendor({ status: 500 }),
      vendor({ reply: { stop_reason: 'refusal', content: [], usage: { input_tokens: 10, output_tokens: 0 } } }),
      vendor({ reply: { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Right knee mein do mahine se dard' }], usage: { input_tokens: 10, output_tokens: 5 } } }),
    ];
    for (const v of cases) {
      const { res, json, db } = await call('u-surg', ok, v);
      assert.equal(res.status, 502);
      assert.doesNotMatch(JSON.stringify(json), /knee|dard/i);
      assert.equal(db.ambient_sessions.length, 0, 'nothing stored when extraction fails');
    }
  } finally {
    console.error = orig;
  }
  assert.ok(logs.length >= 3);
  for (const l of logs) assert.doesNotMatch(l, /knee|dard|penicillin/i);
});

test('if the fact store is missing, no facts are handed back as if saved', async () => {
  const db = seed();
  const createClient = (u: string, k: string, o?: Record<string, unknown>) => {
    const c = fakeSupabase(db, 'u-surg')(u, k, o);
    const from = c.from.bind(c);
    return { ...c, from: (t: string) => (t === 'ambient_sessions' ? { ...from(t), insert: async () => ({ data: null, error: { message: 'relation does not exist' } }) } : from(t)) };
  };
  const req = new Request('https://x/functions/v1/ambient-facts', { method: 'POST', headers: { authorization: 'Bearer jwt' }, body: JSON.stringify(ok) });
  const res = await handle(req, { env: (k) => ENV[k], fetch: vendor().fetch, createClient });
  assert.equal(res.status, 503);
  assert.equal(db.ambient_facts.length, 0);
});
