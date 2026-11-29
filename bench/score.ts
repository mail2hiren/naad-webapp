import { checkFacts, type CheckedFact, type Fact, type FactType, type Turn } from "../supabase/functions/ambient-facts/facts.ts";

export interface Expected { type: FactType; keywords: string[]; negated?: boolean; critical?: boolean }
export interface Case { id: string; title: string; language: string; specialty: string; synthetic: boolean; turns: Turn[]; expected: Expected[] }

export interface CaseScore {
  id: string; language: string; specialty: string;
  expected: number; found: number; recall: number;
  missed: Expected[]; missedCritical: Expected[];
  unsupported: CheckedFact[]; ruleBreaks: CheckedFact[];
  extras: CheckedFact[];
}

/** Types that may stand in for each other when matching (a complaint is also a symptom). */
const SAME: Partial<Record<FactType, FactType[]>> = {
  complaint: ["complaint", "symptom"], symptom: ["symptom", "complaint", "red_flag"],
  red_flag: ["red_flag", "symptom", "advice"], history: ["history", "medication", "social_history"],
  advice: ["advice", "prescription", "red_flag"], prescription: ["prescription", "advice"], order: ["order", "advice"],
};

function matches(e: Expected, f: CheckedFact): boolean {
  const types = SAME[e.type] ?? [e.type];
  if (!types.includes(f.type)) return false;
  if (e.negated !== undefined && Boolean(f.negated) !== Boolean(e.negated)) return false;
  const hay = `${f.label} ${f.detail ?? ""} ${f.quote}`.toLowerCase();
  return e.keywords.some((k) => hay.includes(k.toLowerCase()));
}

export function scoreCase(c: Case, raw: Fact[]): CaseScore {
  const checked = checkFacts(raw, c.turns);
  const good = checked.filter((f) => f.supported);
  const used = new Set<number>();
  const missed: Expected[] = [];
  for (const e of c.expected) {
    const i = good.findIndex((f, idx) => !used.has(idx) && matches(e, f));
    if (i === -1) missed.push(e); else used.add(i);
  }
  const ruleBreaks = checked.filter((f) => !f.supported && /clinician|diagnos/.test(f.problem ?? ""));
  return {
    id: c.id, language: c.language, specialty: c.specialty,
    expected: c.expected.length, found: c.expected.length - missed.length,
    recall: c.expected.length ? (c.expected.length - missed.length) / c.expected.length : 1,
    missed, missedCritical: missed.filter((e) => e.critical),
    unsupported: checked.filter((f) => !f.supported && !ruleBreaks.includes(f)),
    ruleBreaks,
    extras: good.filter((_, i) => !used.has(i)),
  };
}

export interface Summary { cases: number; recall: number; missedCritical: number; unsupported: number; ruleBreaks: number; byLanguage: Record<string, number> }

export function summarise(scores: CaseScore[]): Summary {
  const exp = scores.reduce((s, x) => s + x.expected, 0);
  const found = scores.reduce((s, x) => s + x.found, 0);
  const byLanguage: Record<string, number> = {};
  for (const lang of [...new Set(scores.map((s) => s.language))]) {
    const xs = scores.filter((s) => s.language === lang);
    const e = xs.reduce((s, x) => s + x.expected, 0);
    byLanguage[lang] = e ? xs.reduce((s, x) => s + x.found, 0) / e : 1;
  }
  return {
    cases: scores.length, recall: exp ? found / exp : 1,
    missedCritical: scores.reduce((s, x) => s + x.missedCritical.length, 0),
    unsupported: scores.reduce((s, x) => s + x.unsupported.length, 0),
    ruleBreaks: scores.reduce((s, x) => s + x.ruleBreaks.length, 0),
    byLanguage,
  };
}
