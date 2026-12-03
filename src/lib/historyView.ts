// The clinical note's History, read the way clinicians read a history:
// warnings first (allergies, red flags), the complaint in one line, the story
// of the illness in the order it was told — each step tagged (onset, worse
// with, better with, severity, radiation, timing, character, associated) —
// what the patient denies on one line, medicines, then the background.
// Built from the note's own text, so what you see is exactly what is saved;
// typed notes, facts added from the conversation and AI paragraphs all work.
// Pure rules, no AI call. Tests: tests/lib/historyView.test.ts.

export type StepTag =
  | 'Site' | 'Onset' | 'Worse with' | 'Better with' | 'Severity' | 'Radiation' | 'Timing' | 'Character' | 'Associated' | null;
export type Kind = 'alert' | 'complaint' | 'story' | 'denies' | 'medicine' | 'past' | 'family' | 'social' | 'vital' | 'empty';

export interface Piece {
  /** Where it is in the text, to edit it in place. */
  line: number; start: number; end: number;
  text: string;
  kind: Kind;
  tag: StepTag;
}
export interface HistoryView {
  alerts: Piece[]; complaint: Piece | null; story: Piece[]; denies: Piece[]; medicines: Piece[];
  background: Piece[];
}

const BULLET = /^\s*(?:[-•*·]|\d+[.)])\s*/;

/** Splits the text into pieces: one per line; a long line into its sentences. */
export function pieces(text: string): Piece[] {
  const out: Piece[] = [];
  text.split('\n').forEach((raw, line) => {
    const lead = BULLET.exec(raw)?.[0].length ?? 0;
    const body = raw.slice(lead);
    if (!body.trim()) return;
    // Sentences: split after . ! ? followed by a space and a capital or digit.
    const parts: [number, number][] = [];
    let from = 0;
    const re = /[.!?;](?=\s+[A-Z0-9])/g;
    let m: RegExpExecArray | null;
    while (body.length > 60 && (m = re.exec(body))) { parts.push([from, m.index + 1]); from = m.index + 1; }
    parts.push([from, body.length]);
    for (const [a, b] of parts) {
      const seg = body.slice(a, b);
      const t = seg.trim().replace(/[.;]$/, '');
      if (!t) continue;
      const s = lead + a + (seg.length - seg.trimStart().length);
      out.push({ line, start: s, end: s + t.length, text: t, ...classify(t) });
    }
  });
  return out;
}

const has = (t: string, re: RegExp) => re.test(t);

/** What kind of history point this is, and for the story, which part. */
// "Label: value" lines, as an AI draft or a template writes them.
const LABELLED: [RegExp, Kind, StepTag][] = [
  [/^(chief |presenting )?complaints?$/, 'complaint', null],
  [/^(pain )?(location|site)$/, 'story', 'Site'],
  [/^(pain )?(onset|duration|since)$|^pain duration$/, 'story', 'Onset'],
  [/^(pain )?(severity|score|intensity)$/, 'story', 'Severity'],
  [/^(pain )?(character|nature|type)$/, 'story', 'Character'],
  [/^radiation$/, 'story', 'Radiation'],
  [/^(aggravating|worsening)( factors?)?$/, 'story', 'Worse with'],
  [/^(relieving|easing)( factors?)?$/, 'story', 'Better with'],
  [/^(timing|pattern)$/, 'story', 'Timing'],
  [/^associated( symptoms?)?$/, 'story', 'Associated'],
  [/^(prior|previous) treatment|^medications?|^current medicines?|^drug history$/, 'medicine', null],
  [/^(past|medical|surgical) history|^comorbidit/, 'past', null],
];
const NOTHING = /^(none|nil|not stated|not applicable|not known|unknown|not reported|nothing|n\/a)\b|^(no|na|-+)\.?$|^no .* reported$/i;

/** "Pain location: None" → the label and value; null when not a labelled line. */
export function labelled(raw: string): { label: string; value: string } | null {
  const m = /^([A-Za-z][A-Za-z /]{1,40}):\s*(.*)$/.exec(raw.trim());
  return m ? { label: m[1].trim(), value: m[2].trim() } : null;
}

export function classify(raw: string): { kind: Kind; tag: StepTag } {
  const lab = labelled(raw);
  if (lab) {
    const key = lab.label.toLowerCase();
    const hit = LABELLED.find(([re]) => re.test(key));
    if (hit && (!lab.value || NOTHING.test(lab.value))) {
      // "Trauma: none" says something (denies trauma); "Pain location: not applicable" does not.
      return hit[2] || hit[1] === 'complaint' ? { kind: 'empty', tag: null } : { kind: 'denies', tag: null };
    }
    if (hit) return { kind: hit[1], tag: hit[2] };
    if (!lab.value || NOTHING.test(lab.value)) return { kind: /^(red flag|allergy)/i.test(key) ? 'empty' : 'denies', tag: null };
  }
  const t = raw.toLowerCase();
  if (has(t, /^(red flag|allergy|allergic)\b|\ballerg(y|ic) to\b/)) return { kind: 'alert', tag: null };
  if (has(t, /^(complaint|c\/o|chief complaint|presenting complaint)\b/)) return { kind: 'complaint', tag: null };
  if (has(t, /^family history\b|\b(father|mother|brother|sister|parents?) (has|had|is)\b/)) return { kind: 'family', tag: null };
  if (has(t, /^social\b|\b(smok\w*|alcohol|tobacco|drinks|works as|occupation)\b/)) return { kind: 'social', tag: null };
  if (has(t, /^vital\b|\b(bp|blood pressure|pulse|spo2|temperature)\b.*\d/)) return { kind: 'vital', tag: null };
  if (has(t, /^(takes|tried|was given)\b|\b\d+\s*mg\b|\b(tablet|tab|capsule|medicine|painkiller)s?\b|\b(no|little|some|partial) relief\b/)) return { kind: 'medicine', tag: null };
  if (has(t, /^past history\b|\b(known case|k\/c|operated|surgery|history of)\b/) && !has(t, /^no\b|\bno history of\b/)) return { kind: 'past', tag: null };
  if (has(t, /^(no|denies|never|without)\b|\bno history of\b|\bdenies\b/)) return { kind: 'denies', tag: null };
  return { kind: 'story', tag: tagOf(t) };
}

function tagOf(t: string): StepTag {
  if (has(t, /radiat|travels|spreads|shoots down|down the (leg|arm)/)) return 'Radiation';
  if (has(t, /\b(worse|aggravat|increases?|more) (on|with|when|while|after|during|going|climbing)\b|\bworse\b/)) return 'Worse with';
  if (has(t, /\b(better|relieved|eases?|improves?)\b|\bsettles? (with|on|after)\b/)) return 'Better with';
  if (has(t, /\b(since|ago|started|began|onset|for (the )?(last|past)?\s*\d+|\d+\s*(day|week|month|year)s?)\b|\bafter (a|the) (fall|injury|twist)/)) return 'Onset';
  if (has(t, /\d+\s*\/\s*10/)) return 'Severity';
  if (has(t, /\b(morning|night|evening|constant|intermittent|comes and goes|all day|on waking)\b/)) return 'Timing';
  if (has(t, /\b(swelling|stiff|numb|tingling|fever|locking|giving way|clicking|weakness|redness|cough|vomit|nausea)/)) return 'Associated';
  if (has(t, /\b(severe|mild|moderate|excruciating|unbearable)\b/)) return 'Severity';
  if (has(t, /\b(sharp|dull|burning|aching|throbbing|stabbing|shooting|pricking|cramp)/)) return 'Character';
  return null;
}

/** Strips "Allergy:", "No ", "Denies" and the like for display. */
export function shown(p: Piece): string {
  let t = p.text;
  const lab = labelled(t);
  if (lab && !/^(red flag|allergy)/i.test(lab.label)) {
    // A labelled line shows its value (the tag says what it is); a "none" shows what is denied.
    const known = LABELLED.some(([re]) => re.test(lab.label.toLowerCase()));
    if (p.kind === 'denies' && (!lab.value || NOTHING.test(lab.value))) t = lab.label;
    else if (known || ['complaint', 'medicine', 'past', 'family', 'social'].includes(p.kind)) t = lab.value;
    return t ? t[0].toUpperCase() + t.slice(1) : t;
  }
  if (p.kind === 'denies') t = t.replace(/^(no history of|denies|no|never|without)\s+/i, '');
  else t = t.replace(/^(complaint|c\/o|chief complaint|presenting complaint|past history|family history|social|vital|takes)\s*[:-]?\s*/i, '');
  return t ? t[0].toUpperCase() + t.slice(1) : t;
}

const ORDER: StepTag[] = ['Site', 'Onset', 'Character', 'Radiation', 'Associated', 'Timing', 'Worse with', 'Better with', 'Severity'];
const order = (t: StepTag) => (t ? ORDER.indexOf(t) : ORDER.length);

export function structure(text: string): HistoryView {
  const all = pieces(text);
  const pick = (k: Kind) => all.filter((p) => p.kind === k);
  const story = pick('story');
  const explicit = pick('complaint')[0] ?? null;
  // The complaint is the one said as such, else the first point of the story.
  const complaint = explicit ?? story[0] ?? null;
  return {
    alerts: pick('alert'),
    complaint,
    // The order a pain history is taken in (SOCRATES); untagged points keep their place at the end.
    story: story.filter((p) => p !== complaint).map((p, i) => ({ p, i }))
      .sort((a, b) => order(a.p.tag) - order(b.p.tag) || a.i - b.i).map(({ p }) => p),
    denies: pick('denies'),
    medicines: pick('medicine'),
    background: [...pick('past'), ...pick('family'), ...pick('social'), ...pick('vital')],
  };
}

/** The history text with one point replaced (or removed when `next` is empty). */
export function replacePiece(text: string, p: Pick<Piece, 'line' | 'start' | 'end'>, next: string): string {
  const lines = text.split('\n');
  const l = lines[p.line] ?? '';
  const updated = `${l.slice(0, p.start)}${next.trim()}${l.slice(p.end)}`;
  if (!next.trim() && !updated.replace(BULLET, '').trim()) lines.splice(p.line, 1);
  else lines[p.line] = updated.replace(/\s{2,}/g, ' ').replace(/^\s+([.;])/, '$1');
  return lines.join('\n');
}

/** Words of the conversation behind a point, if a fact matches it. */
export function quoteFor(text: string, facts: { label: string; quote: string; negated?: boolean }[]): string | null {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9/]+/g, ' ')} `;
  const denial = classify(text).kind === 'denies';
  // A denial only matches a denied fact and the other way round ("No fall" never backs "after a fall").
  const f = facts.find((x) => {
    const l = x.label.toLowerCase().replace(/[^a-z0-9/]+/g, ' ').trim();
    return l.length > 2 && !!x.negated === denial && t.includes(` ${l} `);
  });
  return f?.quote ?? null;
}
