// What the doctor sees while Naad listens: the conversation as it is spoken,
// a one-line Whisperer strip on phones, and at Stop a short "Not asked yet"
// card with Continue recording. Data comes from useLiveListen.

import { useState } from 'react';
import { Btn, Card, Pill } from '../ui';
import type { LiveStatus, Heard } from '../../hooks/useLiveListen';
import type { Turn } from '../../../supabase/functions/ambient-facts/facts.ts';

const WHO: Record<string, string> = { clinician: 'You', patient: 'Patient', attendant: 'Attendant', unknown: 'Voice' };

export function LiveTranscript({ status, turns, interim }: { status: LiveStatus; turns: Turn[]; interim: string }) {
  if (status === 'off' && !turns.length) return null;
  const recent = turns.slice(-6);
  return (
    <div className="mt-3 rounded-lg bg-surface-2 px-3 py-2" data-testid="live-transcript">
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-[13px] font-semibold text-ink-soft">What Naad is hearing</span>
        {status === 'live' && <Pill tone="danger">Live</Pill>}
        {status === 'connecting' && <Pill>Connecting</Pill>}
      </div>
      {status === 'unavailable' && (
        <p className="text-sm text-ink-soft" role="status">Live view is not available right now. The note is still made from the full recording.</p>
      )}
      <div role="log" aria-label="Live conversation" className="flex flex-col gap-1 text-sm">
        {recent.map((t, i) => (
          <p key={turns.length - recent.length + i} className="text-ink">
            <span className="font-semibold text-ink-soft">{WHO[t.speaker] ?? 'Voice'}:</span> {t.text}
          </p>
        ))}
        {interim && <p className="text-ink-soft italic">{interim}…</p>}
        {!recent.length && !interim && status !== 'unavailable' && <p className="text-ink-soft">Listening…</p>}
      </div>
      {turns.length > 0 && <p className="mt-1 text-xs text-ink-soft">Provisional. The final note is checked against the full recording when you stop.</p>}
    </div>
  );
}

/** Phones only: the Whisperer's list right under the live words while recording,
 * because on a phone the full Whisperer card sits below every tab. Tap an item to tick it. */
export function WhisperList({ items, heard, ticked, aiActive, loading, onToggle }: {
  items: string[];
  heard: Record<string, Heard>;
  ticked: Record<string, boolean>;
  aiActive: boolean;
  loading: boolean;
  onToggle: (item: string) => void;
}) {
  if (!items.length && !loading) return null;
  const covered = items.filter((it) => heard[it] || ticked[it]).length;
  return (
    <div className="lg:hidden mt-3 rounded-lg border border-line px-3 py-2" data-testid="phone-whisperer">
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-[13px] font-semibold text-ink">
          Clinical Whisperer <span className="font-normal text-ink-soft">· {loading ? 'reading the case…' : aiActive ? 'for this patient' : 'standard'}</span>
        </span>
        <span className="text-xs text-ink-soft" data-testid="phone-whisperer-count">{covered} of {items.length} covered</span>
      </div>
      <ul className="flex flex-col">
        {items.map((it) => {
          const done = !!(heard[it] || ticked[it]);
          return (
            <li key={it}>
              <button type="button" onClick={() => onToggle(it)} aria-pressed={done} data-testid="phone-whisperer-item"
                className="w-full min-h-11 text-left flex items-start gap-2 rounded-md px-1 py-1.5 text-sm hover:bg-hover">
                <span aria-hidden="true" className={`shrink-0 ${done ? 'text-ok' : 'text-ink-soft'}`}>{done ? '✓' : '○'}</span>
                <span>
                  <span className={done ? 'text-ink-soft' : 'text-ink'}>{it}</span>
                  {heard[it] && <span className="block text-ink-soft">Heard: {heard[it].answer}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Phones only: one quiet line at the bottom while recording; tap for the list. */
export function WhisperStrip({ questions, heard, ticked, onStop }: {
  questions: string[];
  heard: Record<string, Heard>;
  ticked: Record<string, boolean>;
  /** Stop from the bottom of the screen, without scrolling back up. */
  onStop: () => void;
}) {
  const [open, setOpen] = useState(false);
  const done = questions.filter((q) => heard[q] || ticked[q]);
  const next = questions.find((q) => !heard[q] && !ticked[q]);
  return (
    <>
    <div className="lg:hidden h-24" aria-hidden="true" />
    <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-3" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }} data-testid="whisper-strip">
      {open && questions.length > 0 && (
        <Card className="!p-3 mb-2 max-h-[50vh] overflow-y-auto">
          <ul className="flex flex-col gap-1.5 text-sm">
            {questions.map((q) => (
              <li key={q} className="flex gap-2">
                <span aria-hidden="true" className={heard[q] || ticked[q] ? 'text-ok' : 'text-ink-soft'}>{heard[q] || ticked[q] ? '✓' : '○'}</span>
                <span>
                  <span className="text-ink">{q}</span>
                  {heard[q] && <span className="block text-ink-soft">Heard: {heard[q].answer}</span>}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <div className="flex items-stretch gap-2 rounded-xl bg-surface-solid border border-line-strong shadow-lg p-1.5">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid="whisper-strip-toggle"
          className="flex-1 min-w-0 min-h-12 text-left rounded-lg px-2.5 py-1 hover:bg-hover">
          <span className="block text-xs font-semibold text-accent-ink">
            {questions.length ? `Whisperer · ${done.length} of ${questions.length} asked` : 'Naad is listening'}
          </span>
          <span className="block text-sm text-ink truncate">{questions.length ? (next ? `Next: ${next}` : 'All questions covered') : 'Speak normally'}</span>
        </button>
        <button type="button" onClick={onStop} data-testid="whisper-strip-stop"
          className="shrink-0 min-h-12 min-w-16 rounded-lg px-3 text-sm font-bold text-gate hover:bg-hover">Stop</button>
      </div>
    </div>
    </>
  );
}

/** At Stop: only what is missing, with a way to keep going. */
export function NotAskedCard({ items, asked, onContinue, onSkip }: {
  items: string[];
  asked: Record<string, boolean>;
  onContinue: () => void;
  onSkip: (q: string) => void;
}) {
  if (!items.length) return null;
  return (
    <Card data-testid="not-asked">
      <h2 className="text-base font-bold text-ink">Not asked yet</h2>
      <p className="text-ink-soft text-sm mb-2">The patient is still here. Continue recording to ask, or mark what is not needed.</p>
      <ul className="flex flex-col gap-1.5 mb-3">
        {items.map((q) => (
          <li key={q} className="flex items-center justify-between gap-2 bg-surface-2 rounded-lg px-3 py-2">
            <span className="text-sm text-ink">{q}{asked[q] && <span className="text-ink-soft"> (asked, no answer heard)</span>}</span>
            <Btn data-testid="not-asked-skip" onClick={() => onSkip(q)}>Not needed</Btn>
          </li>
        ))}
      </ul>
      <Btn variant="glow" data-testid="not-asked-continue" onClick={onContinue}>Continue recording</Btn>
    </Card>
  );
}
