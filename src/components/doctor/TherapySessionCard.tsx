// The physiotherapist's session record, in the chart, filled from what was
// said (src/lib/therapySession.ts). Every field stays editable and shows the
// words it came from; typing it all by hand works the same way. Signing the
// visit saves it to the therapy plan (DoctorView.handleAuthorizeAndRoute).

import { useEffect, useRef, useState } from 'react';
import { Card, Field, inputCls } from '../ui';
import { NoteBox } from '../NoteBox';
import { blankSessionForm, homeLine, type Said, type SessionDraft, type SessionForm } from '../../lib/therapySession';
import type { PhysioPlanRow } from '../../types/db';

type TextKey = 'pain' | 'rom' | 'strength' | 'mobility' | 'tolerance' | 'note';

export function TherapySessionCard({
  plan, sessionNumber, draft, onChange,
}: {
  plan: PhysioPlanRow;
  sessionNumber: number;
  draft: SessionDraft | null;
  onChange: (form: SessionForm) => void;
}) {
  const [f, setF] = useState<SessionForm>(blankSessionForm);
  const [unticked, setUnticked] = useState<Record<string, boolean>>({});
  const touched = useRef<Set<string>>(new Set());

  // Fill from the conversation; never overwrite what the physio typed.
  useEffect(() => {
    if (!draft?.any) return;
    queueMicrotask(() => setF((x) => {
      const pick = (k: TextKey, v: string) => (touched.current.has(k) || !v ? x[k] : v);
      return {
        pain: pick('pain', draft.pain.value), rom: pick('rom', draft.rom.value), strength: pick('strength', draft.strength.value),
        mobility: pick('mobility', draft.mobility.value), tolerance: pick('tolerance', draft.tolerance.value), note: pick('note', draft.note),
        exercises: touched.current.has('exercises') ? x.exercises : Array.from(new Set([...x.exercises, ...draft.exercises.map((e) => e.name)])),
        home: draft.home, fromAi: true,
      };
    }));
  }, [draft]);

  const kept = f.home.filter((h) => !unticked[h.name]);
  useEffect(() => { onChange({ ...f, home: kept }); }, [f, unticked]); // eslint-disable-line react-hooks/exhaustive-deps

  const setV = (k: TextKey) => (v: string) => {
    touched.current.add(k);
    setF((x) => ({ ...x, [k]: v }));
  };
  const set = (k: TextKey) => (e: { target: { value: string } }) => setV(k)(e.target.value);
  const choices = Array.from(new Set([...plan.home_programme.map((h) => h.name), ...(draft?.exercises.map((e) => e.name) ?? []), ...f.exercises]));
  const said = (s: Said | undefined) => (s && s.quotes.length > 0
    ? <div className="text-xs text-ink-soft mt-1" data-testid="session-said">Said: {s.quotes.map((q, i) => <span key={i}>{i > 0 && ' · '}<q>{q}</q></span>)}</div>
    : null);

  return (
    <Card data-testid="therapy-session" className="@container">
      <div className="mb-2">
        <h2 className="text-base font-bold text-ink">Session {sessionNumber}{plan.planned_sessions ? ` of ${plan.planned_sessions}` : ''} · {plan.condition}</h2>
        <p className="text-ink-soft text-sm">
          {f.fromAi
            ? 'Filled from what was said. Check each field; signing saves this session to the therapy plan.'
            : 'Record the session and Naad fills this in, or type it. Signing saves it to the therapy plan.'}
        </p>
      </div>
      <div className="grid @xl:grid-cols-3 gap-x-4">
        <div>
          <Field label="Pain now (0-10)"><input data-testid="ts-pain" className={inputCls} inputMode="numeric" value={f.pain} onChange={set('pain')} placeholder="e.g. 4" /></Field>
          {said(draft?.pain)}
        </div>
        <div className="@xl:col-span-2">
          <Field label="Range of motion"><textarea rows={1} data-testid="ts-rom" className={`${inputCls} block`} value={f.rom} onChange={set('rom')} placeholder="e.g. Knee flexion 0-110 deg" /></Field>
          {said(draft?.rom)}
        </div>
        <div>
          <Field label="Strength"><textarea rows={1} data-testid="ts-strength" className={`${inputCls} block`} value={f.strength} onChange={set('strength')} placeholder="e.g. Quadriceps 4/5" /></Field>
          {said(draft?.strength)}
        </div>
        <div className="@xl:col-span-2">
          <Field label="Function / mobility"><NoteBox label="Function / mobility" data-testid="ts-mobility" className="min-h-16" value={f.mobility} onChange={setV('mobility')} placeholder="e.g. Stairs one at a time" /></Field>
          {said(draft?.mobility)}
        </div>
        <div className="@xl:col-span-3">
          <Field label="Tolerance"><textarea rows={1} data-testid="ts-tolerance" className={`${inputCls} block`} value={f.tolerance} onChange={set('tolerance')} placeholder="e.g. Good, mild ache after" /></Field>
          {said(draft?.tolerance)}
        </div>
      </div>

      <div className="mt-3 mb-3">
        <span className="block text-[13px] font-semibold text-ink-soft mb-1.5">Exercises done today</span>
        <div className="flex flex-wrap gap-2">
          {choices.map((name) => {
            const on = f.exercises.includes(name);
            return (
              <button type="button" key={name} aria-pressed={on} data-testid="ts-exercise"
                onClick={() => { touched.current.add('exercises'); setF((x) => ({ ...x, exercises: on ? x.exercises.filter((n) => n !== name) : [...x.exercises, name] })); }}
                className={`min-h-11 px-3 rounded-full border text-sm font-medium ${on ? 'bg-accent text-on-accent border-accent' : 'border-line-strong text-ink'}`}>
                {name}
              </button>
            );
          })}
          {choices.length === 0 && <span className="text-sm text-ink-soft">No home programme yet; exercises named during the session appear here.</span>}
        </div>
      </div>

      {f.home.length > 0 && (
        <section aria-label="Home programme changes" className="mb-3" data-testid="ts-home">
          <span className="block text-[13px] font-semibold text-ink-soft mb-1.5">Home programme: what you told the patient</span>
          <ul className="flex flex-col gap-1.5">
            {f.home.map((h) => (
              <li key={h.name} className="bg-surface-2 rounded-lg px-3 py-2">
                <label className="flex items-start gap-2.5 cursor-pointer min-h-11">
                  <input type="checkbox" className="mt-1 size-4 accent-accent" checked={!unticked[h.name]}
                    onChange={(e) => setUnticked((u) => ({ ...u, [h.name]: !e.target.checked }))} data-testid="ts-home-item" />
                  <span className="min-w-0">
                    <span className="text-sm font-semibold text-ink">{h.inProgramme ? 'Update' : 'Add'}: {homeLine(h)}</span>
                    <span className="block text-xs text-ink-soft">Said: <q>{h.quote}</q></span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p className="text-xs text-ink-soft mt-1">Ticked changes go into the plan's home programme when you sign. The patient sees them in their app.</p>
        </section>
      )}

      <Field label="Progress note"><NoteBox label="Progress note" data-testid="ts-note" className="min-h-24" value={f.note} onChange={setV('note')} placeholder="How the session went and what's next" /></Field>
      {draft?.nextSession.value && <p className="text-sm text-ink-soft mt-2">Next session: {draft.nextSession.value}.</p>}
    </Card>
  );
}
