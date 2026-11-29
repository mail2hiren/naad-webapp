// live-listen: what the browser needs to listen live, without ever seeing a
// vendor key. Same shape as the other functions: no Deno globals, everything
// external through Deps, so tests/functions runs it under Node.
//
// POST JSON { action, stage, patient_id, ... }
//   action "pass":    a 60-second Deepgram pass to open the live stream
//   action "whisper": { questions[], turns[] } → which planned questions were
//                     asked and answered, each answer tied to the exact words
//   action "done":    { seconds } → logs the live-listening cost
//
// Privacy rule: patient words, model output and vendor error bodies never go
// into logs or error responses. Log status codes only.

import {
  ANTHROPIC_MESSAGES_URL,
  ANTHROPIC_VERSION,
  DEEPGRAM_GRANT_URL,
  DEEPGRAM_LIVE_URL,
  DEEPGRAM_PASS_SECONDS,
  LIVE_USD_PER_MINUTE,
  MAX_CHARS,
  MAX_QUESTIONS,
  MAX_TURNS,
  WHISPER_MODEL,
  WHISPER_USD_PER_MTOK_INPUT,
  WHISPER_USD_PER_MTOK_OUTPUT,
  checkQuestions,
  whisperRequest,
} from "./contract.ts";
import type { Speaker, Turn } from "../ambient-facts/facts.ts";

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

const STAGE_ROLES: Record<string, string[]> = {
  reception: ["receptionist"],
  consult: ["surgeon", "physio"],
  physio: ["surgeon", "physio"],
};
const SPEAKERS: Speaker[] = ["clinician", "patient", "attendant", "unknown"];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } });
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS_HEADERS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // deno-lint-ignore no-explicit-any
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Send a JSON body" }, 400); }
  const action = String(body?.action ?? "");
  const stage = String(body?.stage ?? "");
  const patientId = String(body?.patient_id ?? "");
  if (!["pass", "whisper", "done"].includes(action)) return json({ error: "Unknown action (pass|whisper|done)" }, 400);
  if (!STAGE_ROLES[stage]) return json({ error: "Unknown stage" }, 400);
  if (!patientId) return json({ error: "Missing patient_id" }, 400);

  const SUPABASE_URL = deps.env("SUPABASE_URL")!;
  const SERVICE_ROLE_KEY = deps.env("SUPABASE_SERVICE_ROLE_KEY")!;
  const userClient = deps.createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    global: { headers: { Authorization: req.headers.get("authorization") || "" } },
  });
  const admin = deps.createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) return json({ error: "Not signed in" }, 401);

  // The admin client bypasses RLS: every hospital and role check is here.
  const { data: pract } = await admin.from("practitioners").select("id, org_id, role").eq("auth_user_id", userData.user.id).maybeSingle();
  if (!pract) return json({ error: "Only staff accounts may listen" }, 403);
  const orgId = String(pract.org_id);
  if (!STAGE_ROLES[stage].includes(String(pract.role))) return json({ error: `A ${pract.role} account cannot record the ${stage} stage.` }, 403);
  const { data: patient } = await admin.from("patients").select("org_id").eq("id", patientId).maybeSingle();
  if (!patient || patient.org_id !== orgId) return json({ error: "This patient is not in your hospital." }, 403);

  if (action === "done") {
    // Cost of the live stream, from the seconds the browser listened (capped at two hours).
    const seconds = Math.min(Math.max(Number(body.seconds) || 0, 0), 7200);
    const cost = (seconds / 60) * LIVE_USD_PER_MINUTE;
    if (seconds > 0) {
      await admin.from("ai_usage_log").insert({ org_id: orgId, vendor: "deepgram", units: seconds / 60, estimated_cost_usd: cost, note: `live stage=${stage}` });
    }
    return json({ logged: seconds > 0, estimatedCostUsd: cost });
  }

  // Budget: a hard stop before anything is spent.
  const { data: org } = await admin.from("organizations").select("ai_monthly_budget_usd").eq("id", orgId).maybeSingle();
  const budget = Number(org?.ai_monthly_budget_usd ?? 45);
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const { data: usageRows } = await admin.from("ai_usage_log").select("estimated_cost_usd").eq("org_id", orgId).gte("ts", monthStart);
  const spent = (usageRows || []).reduce((s: number, r: { estimated_cost_usd: unknown }) => s + Number(r.estimated_cost_usd), 0);
  if (spent >= budget) {
    return json({ error: "budget_exceeded", message: `This month's AI budget ($${budget.toFixed(2)}) has been reached.` }, 402);
  }

  if (action === "pass") {
    const DEEPGRAM_API_KEY = deps.env("DEEPGRAM_API_KEY");
    if (!DEEPGRAM_API_KEY) return json({ error: "Server is missing the DEEPGRAM_API_KEY secret" }, 500);
    const res = await deps.fetch(DEEPGRAM_GRANT_URL, {
      method: "POST",
      headers: { Authorization: `Token ${DEEPGRAM_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl_seconds: DEEPGRAM_PASS_SECONDS }),
    });
    if (!res.ok) {
      console.error(`deepgram grant failed: HTTP ${res.status}`);
      return json({ error: "Live listening is not available right now." }, 502);
    }
    const grant = await res.json();
    if (!grant?.access_token) return json({ error: "Live listening is not available right now." }, 502);
    return json({ access_token: grant.access_token, expires_in: grant.expires_in ?? DEEPGRAM_PASS_SECONDS, listen_url: DEEPGRAM_LIVE_URL });
  }

  // action === "whisper"
  const ANTHROPIC_API_KEY = deps.env("ANTHROPIC_API_KEY");
  if (!ANTHROPIC_API_KEY) return json({ error: "Server is missing the ANTHROPIC_API_KEY secret" }, 500);
  const questions: string[] = Array.isArray(body.questions) ? body.questions.map((q: unknown) => String(q ?? "").slice(0, 300)).filter(Boolean) : [];
  const turns: Turn[] = Array.isArray(body.turns)
    ? body.turns.map((t: { speaker?: string; text?: string }) => ({
      speaker: (SPEAKERS.includes(t?.speaker as Speaker) ? t.speaker : "unknown") as Speaker,
      text: String(t?.text ?? "").trim(),
    })).filter((t: Turn) => t.text)
    : [];
  if (!questions.length || !turns.length) return json({ statuses: [] });
  if (questions.length > MAX_QUESTIONS || turns.length > MAX_TURNS || turns.reduce((n, t) => n + t.text.length, 0) > MAX_CHARS) {
    return json({ error: "Too much to check at once" }, 413);
  }

  const model = deps.env("ANTHROPIC_WHISPER_MODEL") || WHISPER_MODEL;
  const res = await deps.fetch(ANTHROPIC_MESSAGES_URL, {
    method: "POST",
    headers: { "x-api-key": ANTHROPIC_API_KEY, "anthropic-version": ANTHROPIC_VERSION, "content-type": "application/json" },
    body: JSON.stringify(whisperRequest(questions, turns, model)),
  });
  if (!res.ok) {
    console.error(`anthropic request failed: HTTP ${res.status}`);
    return json({ error: "The question check failed this time." }, 502);
  }
  const out = await res.json();
  const inTok = Number(out?.usage?.input_tokens || 0);
  const outTok = Number(out?.usage?.output_tokens || 0);
  const cost = (inTok / 1e6) * WHISPER_USD_PER_MTOK_INPUT + (outTok / 1e6) * WHISPER_USD_PER_MTOK_OUTPUT;
  await admin.from("ai_usage_log").insert({ org_id: orgId, vendor: "anthropic", units: inTok + outTok, estimated_cost_usd: cost, note: `whisper stage=${stage}` });

  const tool = (out?.content || []).find((c: { type: string; name?: string }) => c.type === "tool_use" && c.name === "record_questions");
  if (out?.stop_reason === "refusal" || !Array.isArray(tool?.input?.questions)) {
    console.error(`whisper reply unusable (stop_reason ${out?.stop_reason})`);
    return json({ error: "The question check failed this time." }, 502);
  }
  return json({ statuses: checkQuestions(tool.input.questions, questions.length, turns), usage: { estimatedCostUsd: cost } });
}
