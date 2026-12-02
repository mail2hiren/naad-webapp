// One physiotherapy session record from what was said. The facts engine
// already listened; these rules sort its facts into the therapy plan's
// session fields (pain, range of motion, strength, function, tolerance,
// exercises done) and the home-programme changes, each with the words it
// came from. No AI call. The physio checks and edits every field; nothing
// is saved before they sign. Tests: tests/lib/therapySession.test.ts.

import type { FactRow } from '../hooks/useAmbientFacts';
import type { HomeProgrammeItem } from '../types/db';
import { detailOf, labelOf } from './factsNote.ts';

export interface Said { value: string; quotes: string[] }
export interface DoneExercise { name: string; quote: string }
export interface HomeChange extends HomeProgrammeItem { quote: string; inProgramme: boolean }
export interface SessionDraft {
  pain: Said; rom: Said; strength: Said; mobility: Said; tolerance: Said;
  exercises: DoneExercise[];
  home: HomeChange[];
  nextSession: Said;
  note: string;
  /** True when anything at all came from the conversation. */
  any: boolean;
}

interface LibraryExercise { id: string | number; name: string; sets: number | null; reps: string | null }
interface TurnLike { speaker: string; text: string }

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const line = (f: FactRow) => {
  const label = labelOf(f);
  const detail = detailOf(f);
  return `${f.negated ? `No ${label}` : cap(label)}${detail ? ` (${detail})` : ''}`;
};
const said = (facts: FactRow[], value = facts.map(line).join('; ')): Said => ({ value, quotes: facts.map((f) => f.quote) });

/** "4/10", "4 out of 10", "4 by 10" → 4. Only 0–10. */
export function painScoreIn(text: string): number | null {
  const m = /(\d+(?:\.\d+)?)\s*(?:\/|out of|by)\s*10\b/i.exec(text);
  if (!m) return null;
  const n = Math.round(Number(m[1]));
  return n >= 0 && n <= 10 ? n : null;
}

/** Words of an exercise name, so "Step-ups", "step up" and "STEP UPS" match. */
export function words(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean)
    .map((w) => (w.length > 2 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
}
/** Does the text name this exercise (all its words, in order)? */
export function mentions(text: string, name: string): boolean {
  const t = ` ${words(text).join(' ')} `;
  const n = words(name).join(' ');
  return !!n && t.includes(` ${n} `);
}

/** "3 sets of 10, daily" / "30 seconds" / "5 days a week" → programme fields. */
export function doseIn(text: string): { sets: number | null; reps: string; timesPerWeek: number | null } {
  const t = text.toLowerCase();
  const sets = /(\d+)\s*sets?\b/.exec(t);
  const reps = /sets?\s*(?:of|x|×)\s*(\d+)/.exec(t) ?? /(\d+)\s*(?:reps?|repetitions|times)\b(?!\s*a\s*(?:day|week))/.exec(t);
  const secs = /(\d+)\s*(?:s|sec|secs|seconds?)\b/.exec(t);
  const mins = /(\d+)\s*(?:min|mins|minutes?)\b/.exec(t);
  const week = /(\d+)\s*(?:days?|times)\s*(?:a|per)\s*week/.exec(t);
  return {
    sets: sets ? Number(sets[1]) : null,
    reps: reps ? reps[1] : secs ? `${secs[1]} s` : mins ? `${mins[1]} min` : '',
    timesPerWeek: week ? Number(week[1]) : /daily|every day|each day|once a day|twice a day/.test(t) ? 7 : null,
  };
}

const ROM = /flexion|extension|abduction|adduction|rotation|range|\brom\b|degree|°|bend to|straighten/i;
const STRENGTH = /strength|power|\b[0-5][+-]?\s*\/\s*5\b|\bgrade\b|plank|hold for/i;

/**
 * Sorts the session's facts into the therapy session fields.
 * `turns` is the transcript (to find exercises done), `library` the
 * hospital's exercise list and `programme` the plan's current home programme.
 */
export function sessionFromFacts(
  allFacts: FactRow[], turns: TurnLike[], library: LibraryExercise[], programme: HomeProgrammeItem[],
): SessionDraft {
  const facts = allFacts.filter((f) => f.supported && f.review !== 'rejected');
  const symptoms = facts.filter((f) => f.type === 'symptom' || f.type === 'complaint');
  const exam = facts.filter((f) => f.type === 'exam_finding');
  const known = [...library.map((e) => e.name), ...programme.map((p) => p.name)];

  const painFact = symptoms.find((f) => /pain|ache|dard/i.test(labelOf(f)) && painScoreIn(`${detailOf(f)} ${labelOf(f)}`) != null);
  const pain: Said = painFact
    ? { value: String(painScoreIn(`${detailOf(painFact)} ${labelOf(painFact)}`)), quotes: [painFact.quote] }
    : { value: '', quotes: [] };

  const romFacts = exam.filter((f) => ROM.test(`${labelOf(f)} ${detailOf(f)}`));
  const strengthFacts = exam.filter((f) => !romFacts.includes(f) && STRENGTH.test(`${labelOf(f)} ${detailOf(f)}`));
  const toleranceFacts = symptoms.filter((f) => f !== painFact
    && (known.some((n) => mentions(labelOf(f), n)) || /during|after (the )?(session|exercise)|tolerat/i.test(labelOf(f))));
  const mobilityFacts = symptoms.filter((f) => f !== painFact && !toleranceFacts.includes(f));

  // Home programme: what the physio told the patient to do at home.
  const advice = facts.filter((f) => f.type === 'advice');
  const homeTurns = new Set(advice.map((f) => f.turn_idx));
  const home: HomeChange[] = [];
  for (const f of advice) {
    const label = labelOf(f);
    const ex = library.find((e) => mentions(label, e.name)) ?? null;
    if (!ex && !/exercise|stretch|walk|slide|raise|squat|balance|bridge|curl|press|hold|step|cycle|tuck|swing|plank/i.test(label)) continue;
    const name = ex?.name ?? cap(label.replace(/\s+at home$/i, ''));
    if (home.some((h) => h.name === name)) continue;
    const dose = doseIn(`${detailOf(f)} ${label} ${f.quote}`);
    const current = programme.find((p) => words(p.name).join(' ') === words(name).join(' '));
    home.push({
      exerciseId: ex ? String(ex.id) : current?.exerciseId ?? null, name,
      sets: dose.sets ?? current?.sets ?? ex?.sets ?? null,
      reps: dose.reps || current?.reps || ex?.reps || '',
      timesPerWeek: dose.timesPerWeek ?? current?.timesPerWeek ?? 7,
      notes: current?.notes ?? '', quote: f.quote, inProgramme: !!current,
    });
  }

  // Exercises done in the session: named in the room, not in the home instructions.
  const exercises: DoneExercise[] = [];
  turns.forEach((t, i) => {
    if (homeTurns.has(i)) return;
    for (const name of known) {
      if (mentions(t.text, name) && !exercises.some((e) => e.name === name)) exercises.push({ name, quote: t.text });
    }
  });

  const follow = facts.find((f) => f.type === 'follow_up');
  const nextSession: Said = follow ? { value: detailOf(follow) || labelOf(follow), quotes: [follow.quote] } : { value: '', quotes: [] };

  const draft = {
    pain, rom: said(romFacts), strength: said(strengthFacts), mobility: said(mobilityFacts), tolerance: said(toleranceFacts),
    exercises, home, nextSession,
  };
  return { ...draft, note: progressNote(draft), any: facts.length > 0 };
}

/** A short progress note in the physio's words: what changed, what was done, what's next. */
export function progressNote(d: Pick<SessionDraft, 'pain' | 'rom' | 'strength' | 'mobility' | 'tolerance' | 'exercises' | 'home' | 'nextSession'>): string {
  const parts = [
    d.pain.value && `Pain ${d.pain.value}/10.`,
    d.mobility.value && `${d.mobility.value}.`,
    [d.rom.value, d.strength.value].filter(Boolean).join('; ') && `${[d.rom.value, d.strength.value].filter(Boolean).join('; ')}.`,
    d.exercises.length > 0 && `Done today: ${d.exercises.map((e) => e.name).join(', ')}${d.tolerance.value ? ` (${d.tolerance.value.toLowerCase()})` : ''}.`,
    d.home.length > 0 && `Home: ${d.home.map(homeLine).join('; ')}.`,
    d.nextSession.value && `Next session ${d.nextSession.value}.`,
  ];
  return parts.filter(Boolean).join(' ');
}

export function homeLine(h: Pick<HomeProgrammeItem, 'name' | 'sets' | 'reps' | 'timesPerWeek'>): string {
  const dose = [h.sets ? `${h.sets} × ${h.reps || '—'}` : h.reps, h.timesPerWeek === 7 ? 'daily' : h.timesPerWeek ? `${h.timesPerWeek} days a week` : '']
    .filter(Boolean).join(', ');
  return `${h.name}${dose ? ` ${dose}` : ''}`;
}

/** The plan's programme with the approved changes: new exercises added, said doses updated. */
export function mergeProgramme(programme: HomeProgrammeItem[], changes: HomeChange[]): HomeProgrammeItem[] {
  const next = programme.map((p) => ({ ...p }));
  for (const c of changes) {
    const item: HomeProgrammeItem = { exerciseId: c.exerciseId, name: c.name, sets: c.sets, reps: c.reps, timesPerWeek: c.timesPerWeek, notes: c.notes };
    const at = next.findIndex((p) => words(p.name).join(' ') === words(c.name).join(' '));
    if (at >= 0) next[at] = { ...next[at], sets: item.sets, reps: item.reps, timesPerWeek: item.timesPerWeek };
    else next.push(item);
  }
  return next;
}

/** What the physio signs: the session card's fields. */
export interface SessionForm {
  pain: string; rom: string; strength: string; mobility: string; tolerance: string; note: string;
  exercises: string[];
  /** Home-programme changes the physio kept ticked. */
  home: HomeChange[];
  /** Any field came from the conversation. */
  fromAi: boolean;
}
export const blankSessionForm = (): SessionForm => ({ pain: '', rom: '', strength: '', mobility: '', tolerance: '', note: '', exercises: [], home: [], fromAi: false });
export const sessionFormHasContent = (f: SessionForm) =>
  !!(f.pain.trim() || f.rom.trim() || f.strength.trim() || f.mobility.trim() || f.tolerance.trim() || f.note.trim() || f.exercises.length);
