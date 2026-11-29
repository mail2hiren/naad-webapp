// live-listen: the browser gets a short-lived pass (never the vendor key), the
// Whisperer's answers must be in the patient's own words, and the usual
// hospital, role and budget gates come first.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../../supabase/functions/live-listen/handler.ts';
import { checkQuestions, LIVE_USD_PER_MINUTE, WHISPER_MODEL } from '../../supabase/functions/live-listen/contract.ts';
import { ENV, fakeSupabase, seedDb, type Db } from './fakes.ts';

const TURNS = [
  { speaker: 'clinician', text: 'Subah uthte waqt akdan rehti hai?' },
  { speaker: 'patient', text: 'Haan, aadha ghanta akdan rehti hai.' },
  { speaker: 'clinician', text: 'Ghutna kabhi lock hota hai?' },
];
const QUESTIONS = ['Morning stiffness — how long does it last?', 'Joint stability — any giving-way or locking?', 'Radiation of pain — does it travel down the leg?'];

function vendors(opts: { grantStatus?: number; reply?: Record<string, unknown> } = {}) {
  const calls: { url: string; body: Record<string, any>; headers: Record<string, string> }[] = [];
  const fetchFn = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, body: JSON.parse(String(init?.body ?? '{}')), headers: init?.headers as Record<string, string> });
    if (url.includes('deepgram.com/v1/auth/grant')) {
      if (opts.grantStatus) return new Response('nope', { status: opts.grantStatus });
      return Response.json({ access_token: 'short-lived-jwt', expires_in: 60 });
    }
    return Response.json(opts.reply ?? {
      stop_reason: 'tool_use',
      content: [{ type: 'tool_use', name: 'record_questions', input: { questions: [
        { index: 0, asked: true, answered: true, ask_turn: 0, answer_turn: 1, answer: 'yes, about 30 minutes', answer_quote: 'aadha ghanta akdan rehti hai' },
        { index: 1, asked: true, answered: true, ask_turn: 2, answer_turn: 2, answer: 'no', answer_quote: 'lock hota hai' },
        { index: 2, asked: false, answered: false, ask_turn: -1, answer_turn: -1, answer: '', answer_quote: '' },
      ] } }],
      usage: { input_tokens: 1000, output_tokens: 200 },
    });
  }) as typeof fetch;
  return { calls, fetch: fetchFn };
}

async function call(who: string | null, body: Record<string, unknown>, v = vendors(), db: Db = seedDb()) {
  const req = new Request('https://x/functions/v1/live-listen', { method: 'POST', headers: { authorization: 'Bearer jwt' }, body: JSON.stringify(body) });
  const res = await handle(req, { env: (k) => ENV[k], fetch: v.fetch, createClient: fakeSupabase(db, who) });
  return { res, json: await res.json(), v, db };
}

const base = { stage: 'consult', patient_id: 'pt-1' };

test('the browser gets a short-lived pass, never the Deepgram key', async () => {
  const { res, json, v } = await call('u-surg', { ...base, action: 'pass' });
  assert.equal(res.status, 200);
  assert.equal(json.access_token, 'short-lived-jwt');
  assert.match(json.listen_url, /^wss:\/\/api\.deepgram\.com\/v1\/listen\?model=nova-3&language=multi/);
  assert.equal(v.calls[0].headers.Authorization, 'Token dg-key');
  assert.equal(v.calls[0].body.ttl_seconds, 60);
  assert.doesNotMatch(JSON.stringify(json), /dg-key/);
});

test('gates: sign-in, staff role for the stage, own hospital, budget', async () => {
  for (const [who, body, status] of [
    [null, { ...base, action: 'pass' }, 401],
    ['u-pt1', { ...base, action: 'pass' }, 403],
    ['u-pharm', { ...base, action: 'pass' }, 403],
    ['u-recep', { ...base, action: 'pass' }, 403],
    ['u-surg', { ...base, patient_id: 'pt-2', action: 'pass' }, 403],
    ['u-surg2', { ...base, action: 'whisper', questions: QUESTIONS, turns: TURNS }, 403],
  ] as [string | null, Record<string, unknown>, number][]) {
    const { res, v } = await call(who, body);
    assert.equal(res.status, status, `${who}`);
    assert.equal(v.calls.length, 0);
  }
  const db = seedDb();
  db.ai_usage_log.push({ org_id: 'org1', estimated_cost_usd: 45, ts: new Date().toISOString() });
  const { res, v } = await call('u-surg', { ...base, action: 'pass' }, vendors(), db);
  assert.equal(res.status, 402);
  assert.equal(v.calls.length, 0);
});

test('a failed pass is a clean 502', async () => {
  const { res, json } = await call('u-surg', { ...base, action: 'pass' }, vendors({ grantStatus: 403 }));
  assert.equal(res.status, 502);
  assert.doesNotMatch(JSON.stringify(json), /nope/);
});

test('whisper: answers count only in the patient\'s own words; cost is logged', async () => {
  const { res, json, v, db } = await call('u-surg', { ...base, action: 'whisper', questions: QUESTIONS, turns: TURNS });
  assert.equal(res.status, 200);
  assert.equal(v.calls[0].body.model, WHISPER_MODEL);
  assert.deepEqual(v.calls[0].body.tool_choice, { type: 'auto' });
  const [stiff, locking, radiation] = json.statuses;
  assert.equal(stiff.answered, true);
  assert.equal(stiff.answer, 'yes, about 30 minutes');
  assert.equal(locking.answered, false, 'an "answer" quoted from the doctor\'s own turn does not count');
  assert.equal(locking.asked, true);
  assert.equal(radiation.asked, false);
  assert.equal(db.ai_usage_log.length, 1);
  assert.match(String(db.ai_usage_log[0].note), /^whisper/);
});

test('done logs the live-listening minutes, capped', async () => {
  const { json, db } = await call('u-surg', { ...base, action: 'done', seconds: 600 });
  assert.equal(json.logged, true);
  assert.ok(Math.abs(Number(db.ai_usage_log[0].estimated_cost_usd) - 10 * LIVE_USD_PER_MINUTE) < 1e-9);
  const capped = await call('u-surg', { ...base, action: 'done', seconds: 999999 });
  assert.ok(Number(capped.db.ai_usage_log[0].estimated_cost_usd) <= 120 * LIVE_USD_PER_MINUTE + 1e-9);
});

test('checkQuestions ignores invented indexes and quotes', () => {
  const s = checkQuestions([
    { index: 7, asked: true, answered: true, ask_turn: 0, answer_turn: 1, answer: 'x', answer_quote: 'akdan' },
    { index: 0, asked: true, answered: true, ask_turn: 0, answer_turn: 1, answer: 'yes', answer_quote: 'something never said' },
  ], 2, TURNS as never);
  assert.equal(s.length, 2);
  assert.equal(s[0].answered, false);
  assert.equal(s[0].asked, true);
});
