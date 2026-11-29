// The request handler for ambient-facts: a conversation becomes typed facts,
// each with its evidence (turn and exact quote), checked against the words
// and stored for a clinician to review (migration 0025). Same shape as
// transcribe-and-extract: no Deno globals, everything external through Deps,
// so tests/functions runs it under Node.
//
// Privacy rule: patient words, model output and vendor error bodies never go
// into logs or error responses. Log status codes only.
//
// POST JSON {
//   stage: "consult" | "physio" | "reception",
//   patient_id, encounter_id?, plan_id?,
//   consent: "given" | "declined" | "not_asked", consent_quote?,
//   language?, source?: "audio" | "typed",
//   transcript?: "Doctor: …\nPatient: …"  or  turns?: [{ speaker, text }]
// }
// → { session_id, turns, facts: [{ id, …fact, supported, problem, review }], usage }

import {
  ANTHROPIC_MESSAGES_URL,
  FACTS_CONTRACT_VERSION,
  FACTS_MODEL,
  FACTS_USD_PER_MTOK_INPUT,
  FACTS_USD_PER_MTOK_OUTPUT,
  MAX_TRANSCRIPT_CHARS,
  MAX_TURNS,
  anthropicHeaders,
  factsRequest,
} from "./contract.ts";
import { checkFacts, parseTranscript, type Fact, type Speaker, type Turn } from "./facts.ts";

// deno-lint-ignore no-explicit-any
export type SupabaseLike = any;

export interface Deps {
  env: (name: string) => string | undefined;
  fetch: typeof fetch;
  createClient: (url: string, key: string, options?: Record<string, unknown>) => SupabaseLike;
}

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Which staff roles may run each stage (same as transcribe-and-extract).
export const STAGE_ROLES: Record<string, string[]> = {
  reception: ["receptionist"],
  consult: ["surgeon", "physio"],
  physio: ["surgeon", "physio"],
};

const SPEAKERS: Speaker[] = ["clinician", "patient", "attendant", "unknown"];

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } });
}

const shortId = (prefix: string) => `${prefix}-${crypto.randomUUID().replace(/-/g, "").slice(0, 14)}`;

interface Body {
  stage?: string;
  patient_id?: string;
  encounter_id?: string | null;
  plan_id?: string | null;
  consent?: string;
  consent_quote?: string;
  language?: string;
  source?: string;
  transcript?: string;
  turns?: { speaker?: string; text?: string }[];
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Send a JSON body" }, 400);
  }
  const stage = String(body.stage ?? "");
  const patientId = String(body.patient_id ?? "");
  const encounterId = body.encounter_id || null;
  const planId = body.plan_id || null;

  if (!STAGE_ROLES[stage]) return jsonResponse({ error: `Unknown stage (expected reception|consult|physio, got "${stage}")` }, 400);
  if (!patientId) return jsonResponse({ error: "Missing patient_id" }, 400);
  if (!["given", "declined", "not_asked"].includes(String(body.consent))) {
    return jsonResponse({ error: "Missing consent (given|declined|not_asked)" }, 400);
  }
  // Consent is the first gate: without it nothing is sent anywhere or kept.
  if (body.consent !== "given") {
    return jsonResponse({ error: "consent_required", message: "The patient has not agreed to the conversation being used. Type the note instead." }, 403);
  }

  // The conversation: either structured turns or "Doctor: …" lines.
  let turns: Turn[];
  if (Array.isArray(body.turns)) {
    turns = body.turns
      .map((t) => ({ speaker: (SPEAKERS.includes(t?.speaker as Speaker) ? t.speaker : "unknown") as Speaker, text: String(t?.text ?? "").trim() }))
      .filter((t) => t.text);
  } else {
    turns = parseTranscript(String(body.transcript ?? ""));
  }
  if (!turns.length) return jsonResponse({ error: "The conversation is empty" }, 400);
  const chars = turns.reduce((n, t) => n + t.text.length, 0);
  if (turns.length > MAX_TURNS || chars > MAX_TRANSCRIPT_CHARS) {
    return jsonResponse({ error: `The conversation is too long (at most ${MAX_TURNS} turns and ${MAX_TRANSCRIPT_CHARS} characters)` }, 413);
  }

  const SUPABASE_URL = deps.env("SUPABASE_URL")!;
  const SERVICE_ROLE_KEY = deps.env("SUPABASE_SERVICE_ROLE_KEY")!;
  const ANTHROPIC_API_KEY = deps.env("ANTHROPIC_API_KEY");
  if (!ANTHROPIC_API_KEY) return jsonResponse({ error: "Server is missing the ANTHROPIC_API_KEY secret" }, 500);

  const userClient = deps.createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    global: { headers: { Authorization: req.headers.get("authorization") || "" } },
  });
  const admin = deps.createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) return jsonResponse({ error: "Not signed in" }, 401);

  // The admin client bypasses RLS, so every hospital and role check is here,
  // before anything is spent or stored.
  const { data: pract } = await admin.from("practitioners").select("id, org_id, role, name").eq("auth_user_id", userData.user.id).maybeSingle();
  if (!pract) return jsonResponse({ error: "Only staff accounts may record a conversation" }, 403);
  const orgId = String(pract.org_id);
  if (!STAGE_ROLES[stage].includes(String(pract.role))) {
    return jsonResponse({ error: `A ${pract.role} account cannot record the ${stage} stage.` }, 403);
  }
  const { data: patient } = await admin.from("patients").select("org_id").eq("id", patientId).maybeSingle();
  if (!patient || patient.org_id !== orgId) return jsonResponse({ error: "This patient is not in your hospital." }, 403);
  if (encounterId) {
    const { data: enc } = await admin.from("encounters").select("org_id, patient_id").eq("id", encounterId).maybeSingle();
    if (!enc || enc.org_id !== orgId || enc.patient_id !== patientId) {
      return jsonResponse({ error: "This encounter does not belong to this patient in your hospital." }, 403);
    }
  }
  if (planId) {
    const { data: plan } = await admin.from("physiotherapy_plans").select("org_id, patient_id").eq("id", planId).maybeSingle();
    if (!plan || plan.org_id !== orgId || plan.patient_id !== patientId) {
      return jsonResponse({ error: "This therapy plan does not belong to this patient in your hospital." }, 403);
    }
  }

  const { data: org } = await admin.from("organizations").select("ai_monthly_budget_usd").eq("id", orgId).maybeSingle();
  const budget = Number(org?.ai_monthly_budget_usd ?? 45);
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const { data: usageRows } = await admin.from("ai_usage_log").select("estimated_cost_usd").eq("org_id", orgId).gte("ts", monthStart);
  const spentSoFar = (usageRows || []).reduce((sum: number, r: { estimated_cost_usd: unknown }) => sum + Number(r.estimated_cost_usd), 0);
  if (spentSoFar >= budget) {
    return jsonResponse({
      error: "budget_exceeded",
      message: `This month's AI budget ($${budget.toFixed(2)}) has been reached. Please type this note — nothing is broken, this is a deliberate spending guard.`,
      spentSoFar, budget,
    }, 402);
  }

  const model = deps.env("ANTHROPIC_FACTS_MODEL") || FACTS_MODEL;
  const claudeRes = await deps.fetch(ANTHROPIC_MESSAGES_URL, {
    method: "POST",
    headers: anthropicHeaders(ANTHROPIC_API_KEY),
    body: JSON.stringify(factsRequest(turns, model)),
  });
  if (!claudeRes.ok) {
    console.error(`anthropic request failed: HTTP ${claudeRes.status}`);
    return jsonResponse({ error: "Fact extraction failed. Please try again or type the note." }, 502);
  }
  const claudeJson = await claudeRes.json();

  // Bill what was used even when the reply is unusable.
  const inTok = Number(claudeJson?.usage?.input_tokens || 0);
  const outTok = Number(claudeJson?.usage?.output_tokens || 0);
  const cost = (inTok / 1_000_000) * FACTS_USD_PER_MTOK_INPUT + (outTok / 1_000_000) * FACTS_USD_PER_MTOK_OUTPUT;
  await admin.from("ai_usage_log").insert({
    org_id: orgId, vendor: "anthropic", units: inTok + outTok, estimated_cost_usd: cost, note: `facts stage=${stage}`,
  });

  if (claudeJson?.stop_reason === "refusal") {
    console.error("anthropic declined the request (stop_reason refusal)");
    return jsonResponse({ error: "The AI declined this conversation. Please type the note." }, 502);
  }
  const toolUse = (claudeJson?.content || []).find((c: { type: string; name?: string }) => c.type === "tool_use" && c.name === "record_facts");
  const raw = toolUse?.input?.facts;
  if (!Array.isArray(raw)) {
    console.error(`anthropic reply had no record_facts call (stop_reason ${claudeJson?.stop_reason})`);
    return jsonResponse({ error: "The AI did not return facts. Please try again or type the note." }, 502);
  }

  // Every fact is checked against the words; the speaker comes from the turn, not the model.
  const checked = checkFacts(raw.map((f: Fact) => ({ ...f, speaker: "unknown" as Speaker })), turns);

  const sessionId = shortId("as");
  const { error: storeErr } = await admin.from("ambient_sessions").insert({
    id: sessionId, org_id: orgId, patient_id: patientId, encounter_id: encounterId, plan_id: planId, stage,
    practitioner_id: pract.id, consent: "given", consent_quote: body.consent_quote || null,
    language: body.language || null, source: body.source === "typed" ? "typed" : "audio",
    engine: model, contract_version: FACTS_CONTRACT_VERSION, status: "ended",
    ended_at: new Date().toISOString(), created_by: pract.name,
  });
  if (storeErr) {
    // The fact store (migration 0025) is not there or refused the row: never hand back facts that were not saved.
    console.error("ambient_sessions insert failed");
    return jsonResponse({ error: "fact_store_unavailable", message: "The review list is not available yet. The note works as usual." }, 503);
  }
  await admin.from("ambient_turns").insert(turns.map((t, idx) => ({ session_id: sessionId, idx, org_id: orgId, speaker: t.speaker, text: t.text })));
  const factRows = checked.map((f) => ({
    id: shortId("af"), org_id: orgId, session_id: sessionId, patient_id: patientId,
    type: f.type, label: String(f.label ?? "").slice(0, 200), detail: f.detail || null, negated: !!f.negated,
    med_status: f.type === "medication" ? (f.status ?? null) : null,
    speaker: f.speaker, turn_idx: Number.isInteger(f.turn) ? f.turn : -1, quote: String(f.quote ?? "").slice(0, 1000),
    certainty: f.certainty === "uncertain" ? "uncertain" : "stated", supported: f.supported, problem: f.problem ?? null,
    review: "pending",
  }));
  // Facts of an unknown type cannot be stored (the table checks the type); they are dropped.
  const storable = factRows.filter((r) => r.problem !== "unknown fact type");
  if (storable.length) await admin.from("ambient_facts").insert(storable);

  return jsonResponse({
    session_id: sessionId,
    turns,
    facts: storable,
    usage: { claudeTokens: inTok + outTok, estimatedCostUsd: cost, spentThisMonth: spentSoFar + cost, budget },
  });
}
