// "Ready to approve": the prescription lines, tests, follow-up and advice the
// doctor said aloud, drafted with the words they came from. One tap each, or
// all at once. Nothing is saved before the doctor approves.

import { useState } from 'react';
import { Btn, Card } from '../ui';
import { rxWarnings } from '../../lib/rxSafety';
import { parseDay } from '../../lib/schedule';
import type { RxDraft, TestDraft, FollowUpDraft, AdviceDraft, VisitDrafts as Drafts } from '../../lib/visitDrafts';
import { draftCount } from '../../lib/visitDrafts';

export type DraftKind = 'rx' | 'test' | 'followUp' | 'advice';
export type AnyDraft = RxDraft | TestDraft | FollowUpDraft | AdviceDraft;

export function VisitDrafts({ drafts: all, allergies, currentRx, canOrderTests, canPrescribe = true, onApprove, onDismiss }: {
  drafts: Drafts;
  allergies: string[];
  currentRx: { name: string }[];
  canOrderTests: boolean;
  /** Physiotherapists do not prescribe: no medicine drafts for them. */
  canPrescribe?: boolean;
  onApprove: (kind: DraftKind, draft: AnyDraft) => Promise<void>;
  onDismiss: (kind: DraftKind, draft: AnyDraft) => void;
}) {
  const [busy, setBusy] = useState(false);
  const drafts = canPrescribe ? all : { ...all, rx: [] };
  const total = draftCount(drafts);
  if (!total) return null;
  const tests = canOrderTests ? drafts.tests : [];

  async function approve(kind: DraftKind, d: AnyDraft) {
    setBusy(true);
    try { await onApprove(kind, d); } finally { setBusy(false); }
  }
  async function approveAll() {
    setBusy(true);
    try {
      for (const d of drafts.rx.filter((x) => x.known)) await onApprove('rx', d);
      for (const d of tests.filter((x) => x.known)) await onApprove('test', d);
      if (drafts.followUp) await onApprove('followUp', drafts.followUp);
      for (const d of drafts.advice) await onApprove('advice', d);
    } finally { setBusy(false); }
  }

  const Row = ({ kind, d, title, line, warn, missing }: { kind: DraftKind; d: AnyDraft; title: string; line: string; warn?: string[]; missing?: string[] }) => (
    <li className="bg-surface-2 rounded-lg px-3 py-2" data-testid="draft-row" data-kind={kind}>
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-ink">{title}</div>
          {line && <div className="text-sm text-ink">{line}</div>}
          <div className="text-xs text-ink-soft mt-0.5">You said: <q>{d.quote}</q></div>
          {missing && missing.length > 0 && (
            <div className="text-sm text-gate font-semibold mt-0.5" data-testid="draft-missing">
              Not said: {missing.join(', ')}. Add it in the Prescription tab after approving.
            </div>
          )}
          {warn?.map((w) => <div key={w} className="text-sm text-danger font-semibold mt-0.5">{w}</div>)}
        </div>
        <div className="flex gap-1">
          <Btn variant="primary" disabled={busy} data-testid="draft-approve" onClick={() => { void approve(kind, d); }}>Approve</Btn>
          <Btn disabled={busy} data-testid="draft-dismiss" onClick={() => onDismiss(kind, d)}>Not now</Btn>
        </div>
      </div>
    </li>
  );

  return (
    <Card data-testid="visit-drafts">
      <div className="flex items-start justify-between gap-3 flex-wrap mb-2">
        <div>
          <h2 className="text-base font-bold text-ink">Ready to approve</h2>
          <p className="text-ink-soft text-sm">Drafted from what you said. Check each one; approving puts it in the prescription, the test list, the desk's follow-ups or the patient's advice.</p>
        </div>
        <Btn variant="glow" disabled={busy} data-testid="drafts-approve-all" onClick={() => { void approveAll(); }}>Approve all</Btn>
      </div>

      {drafts.rx.length > 0 && (
        <section aria-label="Prescription" className="mt-2">
          <h3 className="text-[13px] font-semibold uppercase tracking-wide text-ink-soft mb-1.5">Prescription</h3>
          <ul className="flex flex-col gap-1.5">
            {drafts.rx.map((d) => {
              const warn = rxWarnings([...currentRx, { name: d.name }], allergies)
                .filter((w) => w.text.toLowerCase().includes(d.name.toLowerCase().split(' ')[0]))
                .map((w) => w.text);
              if (!d.known) warn.unshift('Not in the medicine list: check the name before approving.');
              const notSaid = [!d.dosage && 'dose', !d.frequency && 'when to take it', !d.duration && 'how many days'].filter(Boolean) as string[];
              return <Row key={d.factId} kind="rx" d={d} title={`${d.name}${d.dosage ? ` ${d.dosage}` : ''}`}
                line={[d.frequency, d.duration, d.food].filter(Boolean).join(' · ')} warn={warn} missing={notSaid} />;
            })}
          </ul>
        </section>
      )}

      {drafts.tests.length > 0 && (
        <section aria-label="Tests" className="mt-3">
          <h3 className="text-[13px] font-semibold uppercase tracking-wide text-ink-soft mb-1.5">Tests</h3>
          {canOrderTests ? (
            <ul className="flex flex-col gap-1.5">
              {tests.map((d) => <Row key={d.factId} kind="test" d={d} title={d.name} line={d.known ? '' : 'Not in the test list: it will be ordered as said.'} />)}
            </ul>
          ) : <p className="text-sm text-ink-soft">Tests are ordered by a doctor. They are listed in the note's plan.</p>}
        </section>
      )}

      {drafts.followUp && (
        <section aria-label="Follow-up" className="mt-3">
          <h3 className="text-[13px] font-semibold uppercase tracking-wide text-ink-soft mb-1.5">Follow-up</h3>
          <ul><Row kind="followUp" d={drafts.followUp} title={`In ${drafts.followUp.days} days · ${parseDay(drafts.followUp.dueOn).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}`}
            line="The front desk will call the patient to book." /></ul>
        </section>
      )}

      {drafts.advice.length > 0 && (
        <section aria-label="Advice" className="mt-3">
          <h3 className="text-[13px] font-semibold uppercase tracking-wide text-ink-soft mb-1.5">Advice for the patient</h3>
          <ul className="flex flex-col gap-1.5">
            {drafts.advice.map((d) => <Row key={d.factId} kind="advice" d={d} title={d.text} line="" />)}
          </ul>
        </section>
      )}
    </Card>
  );
}
