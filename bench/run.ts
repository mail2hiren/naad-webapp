// Runs every benchmark case through the facts engine and prints the scores.
// Live: ANTHROPIC_API_KEY=… node --experimental-strip-types bench/run.ts
// Replay a saved run: node --experimental-strip-types bench/run.ts --replay bench/runs/<file>.json
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ANTHROPIC_MESSAGES_URL, FACTS_CONTRACT_VERSION, FACTS_MODEL, anthropicHeaders, factsRequest } from "../supabase/functions/ambient-facts/contract.ts";
import type { Fact } from "../supabase/functions/ambient-facts/facts.ts";
import { scoreCase, summarise, type Case } from "./score.ts";

const dir = new URL("./cases/", import.meta.url).pathname;
const cases: Case[] = readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")));
const replayAt = process.argv.indexOf("--replay");
let outputs: Record<string, Fact[]> = {};

if (replayAt > -1) {
  outputs = JSON.parse(readFileSync(process.argv[replayAt + 1], "utf8")).outputs;
} else {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) { console.error("Set ANTHROPIC_API_KEY to run live, or pass --replay <saved run>."); process.exit(2); }
  for (const c of cases) {
    const res = await fetch(ANTHROPIC_MESSAGES_URL, { method: "POST", headers: anthropicHeaders(key), body: JSON.stringify(factsRequest(c.turns)) });
    const body = await res.json();
    if (!res.ok || body.stop_reason === "refusal") process.stderr.write(`${c.id}: HTTP ${res.status} ${body.stop_reason ?? ""}\n`);
    const tool = (body.content ?? []).find((b: { type: string }) => b.type === "tool_use");
    outputs[c.id] = tool?.input?.facts ?? [];
    process.stderr.write(`${c.id}: ${outputs[c.id].length} facts\n`);
  }
  const file = `bench/runs/${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}-${FACTS_CONTRACT_VERSION}.json`;
  writeFileSync(file, JSON.stringify({ model: FACTS_MODEL, contract: FACTS_CONTRACT_VERSION, outputs }, null, 1));
  console.error(`Saved ${file}`);
}

const scores = cases.map((c) => scoreCase(c, outputs[c.id] ?? []));
for (const s of scores) {
  console.log(`${s.id.padEnd(28)} ${s.language.padEnd(15)} recall ${(s.recall * 100).toFixed(0).padStart(3)}%  missed ${s.missed.length} (critical ${s.missedCritical.length})  unsupported ${s.unsupported.length}  rule breaks ${s.ruleBreaks.length}`);
  for (const m of s.missedCritical) console.log(`    MISSED CRITICAL: ${m.type} ${m.keywords.join("/")}`);
}
const sum = summarise(scores);
console.log(`\nOverall recall ${(sum.recall * 100).toFixed(1)}% · missed critical ${sum.missedCritical} · unsupported ${sum.unsupported} · rule breaks ${sum.ruleBreaks}`);
console.log(Object.entries(sum.byLanguage).map(([l, r]) => `${l} ${(r * 100).toFixed(0)}%`).join(" · "));
