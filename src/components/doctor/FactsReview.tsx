// "What was said" — the review tray. Every fact the engine heard, grouped,
// each with its evidence (who said it, which turn, the exact words). The
// clinician accepts, edits or rejects; only accepted facts reach the note.
// Facts the engine could not match to the words are shown apart and cannot
// be accepted. The left-out list shows what was said but is not yet in the
// note; DoctorView stops sign-off on the serious ones.

import { useState } from 'react';
import { Btn, Card, Pill, inputCls } from '../ui';
import type { FactRow, FactsStatus, Review } from '../../hooks/useAmbientFacts';
import type { Turn } from '../../../supabase/functions/ambient-facts/facts.ts';
import { GROUPS, MUST_NOT_MISS, factLine } from '../../lib/factsNote';

const WHO: Record<string, string> = { clinician: 'You', patient: 'Patient', attendant: 'Attendant', unknown: 'Someone' };

export function FactsReview({
  status, facts, turns, gaps, contradictions, onReview, onAddToNote,
}: {
  status: FactsStatus;
  facts: FactRow[];
  turns: Turn[];
  gaps: FactRow[];
  contradictions: string[];
  onReview: (id: string, review: Review, edits?: { label: string; detail: string }) => void;
  onAddToNote: () => void;
}) {
  if (status === 'idle' || status === 'unavailable') return null;
  if (status === 'working') {
    return <Card data-testid="facts-review"><p className="text-ink-soft text-sm" role="status">Checking what was said…</p></Card>;
  }
  if (status === 'error') {
    return <Card data-testid="facts-review"><p className="text-ink-soft text-sm" role="status">The review list could not be made this time. The note works as usual.</p></Card>;
  }

  const verified = facts.filter((f) => f.supported);
  const unverified = facts.filter((f) => !f.supported);
  const pending = verified.filter((f) => f.review === 'pending').length;
  const readyForNote = verified.filter((f) => (f.review === 'accepted' || f.review === 'edited') && !f.inNote).length;

  return (
    <Card data-testid="facts-review">
      <div className="flex items-start justify-between gap-3 flex-wrap mb-1">
        <div>
          <h2 className="text-base font-bold text-ink">What was said</h2>
          <p className="text-ink-soft text-sm">
            {verified.length} facts heard, each linked to the words. Accept what is right; only accepted facts go into the note.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {pending > 0 && (
            <Btn data-testid="facts-accept-all" onClick={() => verified.filter((f) => f.review === 'pending').forEach((f) => onReview(f.id, 'accepted'))}>
              Accept all {pending}
            </Btn>
          )}
          <Btn variant="glow" data-testid="facts-add-to-note" disabled={readyForNote === 0} onClick={onAddToNote}>
            Add {readyForNote || ''} to note
          </Btn>
        </div>
      </div>

      {contradictions.length > 0 && (
        <div className="mt-3 rounded-lg bg-danger-soft px-3 py-2" data-testid="facts-contradictions">
          <div className="text-[13px] font-semibold text-danger mb-1">Does not match the record</div>
          <ul className="text-sm text-ink list-disc pl-5">{contradictions.map((c) => <li key={c}>{c}</li>)}</ul>
        </div>
      )}

      {gaps.length > 0 && (
        <div className="mt-3 rounded-lg bg-surface-2 px-3 py-2" data-testid="facts-left-out">
          <div className="text-[13px] font-semibold text-ink-soft mb-1">Said, but not in the note yet</div>
          <ul className="text-sm text-ink list-disc pl-5">
            {gaps.map((g) => (
              <li key={g.id}>
                {factLine(g)}
                {MUST_NOT_MISS.includes(g.type) && <span className="text-danger font-semibold"> · must be in the note before you sign</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {GROUPS.map((g) => {
        const rows = verified.filter((f) => g.types.includes(f.type));
        if (!rows.length) return null;
        return (
          <section key={g.title} className="mt-4" aria-label={g.title}>
            <h3 className="text-[13px] font-semibold uppercase tracking-wide text-ink-soft mb-1.5">{g.title}</h3>
            <ul className="flex flex-col gap-1.5">
              {rows.map((f) => <FactItem key={f.id} fact={f} turn={turns[f.turn_idx]} onReview={onReview} />)}
            </ul>
          </section>
        );
      })}

      {unverified.length > 0 && (
        <section className="mt-4" aria-label="Not found in the conversation" data-testid="facts-unverified">
          <h3 className="text-[13px] font-semibold uppercase tracking-wide text-ink-soft mb-1.5">Not found in the conversation — not used</h3>
          <ul className="flex flex-col gap-1">
            {unverified.map((f) => (
              <li key={f.id} className="text-sm text-ink-soft bg-surface-2 rounded-lg px-3 py-2">
                <span className="line-through">{factLine(f)}</span> <span>— {f.problem ?? 'could not be checked'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Card>
  );
}

function FactItem({ fact, turn, onReview }: {
  fact: FactRow;
  turn: Turn | undefined;
  onReview: (id: string, review: Review, edits?: { label: string; detail: string }) => void;
}) {
  const [showEvidence, setShowEvidence] = useState(false);
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(fact.edited_label ?? fact.label);
  const [detail, setDetail] = useState(fact.edited_detail ?? fact.detail ?? '');
  const rejected = fact.review === 'rejected';
  const done = fact.review === 'accepted' || fact.review === 'edited';
  const evidenceId = `evidence-${fact.id}`;

  return (
    <li className={`rounded-lg px-3 py-2 bg-surface-2`} data-testid="fact-row" data-fact-type={fact.type}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <span className={`text-sm font-semibold text-ink ${rejected ? 'line-through' : ''}`}>{factLine(fact)}</span>
          {done && <span className="ml-2"><Pill tone="ok">{fact.inNote ? 'In note' : 'Accepted'}</Pill></span>}
          {rejected && <span className="ml-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">Rejected</span>}
        </div>
        <div className="flex gap-1 flex-wrap">
          <Btn aria-expanded={showEvidence} aria-controls={evidenceId} onClick={() => setShowEvidence((s) => !s)}>
            Evidence
          </Btn>
          {!done && !rejected && <Btn variant="primary" onClick={() => onReview(fact.id, 'accepted')}>Accept</Btn>}
          {!rejected && !fact.inNote && <Btn onClick={() => setEditing((e) => !e)}>Edit</Btn>}
          {!rejected && !fact.inNote && <Btn variant="danger" onClick={() => onReview(fact.id, 'rejected')}>Reject</Btn>}
          {rejected && <Btn onClick={() => onReview(fact.id, 'pending')}>Undo</Btn>}
        </div>
      </div>
      {showEvidence && (
        <p id={evidenceId} className="mt-1.5 text-sm text-ink-soft">
          {WHO[fact.speaker] ?? 'Someone'} said (turn {fact.turn_idx + 1}): “<Highlighted text={turn?.text ?? fact.quote} quote={fact.quote} />”
        </p>
      )}
      {editing && (
        <form
          className="mt-2 grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-1.5"
          onSubmit={(e) => { e.preventDefault(); onReview(fact.id, 'edited', { label: label.trim() || fact.label, detail: detail.trim() }); setEditing(false); }}
        >
          <input className={inputCls} aria-label="Fact" value={label} onChange={(e) => setLabel(e.target.value)} />
          <input className={inputCls} aria-label="Detail" value={detail} onChange={(e) => setDetail(e.target.value)} />
          <Btn variant="primary" type="submit">Save</Btn>
        </form>
      )}
    </li>
  );
}

/** The turn with the quoted words marked, so the doctor sees them in context. */
function Highlighted({ text, quote }: { text: string; quote: string }) {
  const at = text.toLowerCase().indexOf(quote.toLowerCase());
  if (at < 0 || !quote) return <>{text}</>;
  return <>{text.slice(0, at)}<mark className="bg-accent-soft text-ink rounded px-0.5">{text.slice(at, at + quote.length)}</mark>{text.slice(at + quote.length)}</>;
}
