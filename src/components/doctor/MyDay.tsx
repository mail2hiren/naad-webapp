import { useEffect, useState } from 'react';
import { Btn, Card, Pill } from '../ui';
import { useAuth } from '../../context/AuthContext';
import { useClinic } from '../../context/ClinicContext';
import { useOrgTable } from '../../hooks/useOrgTable';
import { useFollowUps } from '../../hooks/useDesk';
import { supabase } from '../../lib/supabaseClient';
import { STATUS_LABEL, VISIT_LABEL, addDays, apptStart, clinicNow, clinicToday, holdsSlot, onDay, parseDay, slotsFor, timeLabel } from '../../lib/schedule';
import { minutesLabel, queueOf, runningLate, waitMinutes, LONG_WAIT_MIN } from '../../lib/calendar';
import { callIn } from '../../lib/frontDesk';
import type { AppointmentRow, LabOrderRow } from '../../types/db';

type Tab = 'today' | 'ward' | 'results' | 'followups' | 'week';

/**
 * The doctor's day: who is waiting (in arrival order, with tokens and
 * waits), "Call next", who is still to come, the ward, a results inbox to
 * review and flag, the follow-ups this doctor asked for, and the week ahead.
 */
export function MyDay({ onOpen }: { onOpen: (patientId: string) => void }) {
  const { practitioner: me } = useAuth();
  const { orgId, patients, appointments, pushToast, logAudit } = useClinic();
  const { rows: labs } = useOrgTable<LabOrderRow>('lab_orders', orgId);
  const followUps = useFollowUps(orgId);
  const [tab, setTab] = useState<Tab>('today');
  const [now, setNow] = useState(clinicNow());
  const [busy, setBusy] = useState(false);
  useEffect(() => { const t = setInterval(() => setNow(clinicNow()), 30_000); return () => clearInterval(t); }, []);
  if (!me) return null;
  const today = clinicToday();
  const mine = appointments.filter((a) => a.practitioner_id === me.id && onDay(a, today));
  const withMe = mine.find((a) => a.status === 'in_consultation');
  const queue = queueOf(me, mine, now);
  const later = mine.filter((a) => a.status === 'scheduled' || a.status === 'requested').sort((a, b) => apptStart(a)!.getTime() - apptStart(b)!.getTime());
  const done = mine.filter((a) => a.status === 'completed');
  const late = runningLate(mine, now, me);
  const ward = patients.filter((p) => p.assigned_practitioner_id === me.id && (p.queue_status === 'admitted' || p.queue_status === 'pending_discharge_clearance'));
  const inbox = labs.filter((l) => l.status === 'completed' && (l.ordered_by === me.id || patients.find((p) => p.id === l.patient_id)?.assigned_practitioner_id === me.id))
    .sort((a, b) => (a.urgency === b.urgency ? b.ordered_at.localeCompare(a.ordered_at) : a.urgency === 'urgent' ? -1 : 1));
  const myFollowUps = followUps.filter((f) => f.status === 'open' && f.practitioner_id === me.id).sort((a, b) => a.due_on.localeCompare(b.due_on));
  const name = (id: string) => patients.find((p) => p.id === id)?.name ?? 'Patient';

  async function callNext(a: AppointmentRow) {
    setBusy(true);
    const e = await callIn(a, appointments, clinicNow());
    setBusy(false);
    if (e) { pushToast({ tone: 'critical', title: 'Could not call in', detail: e }); return; }
    await logAudit('doctor-call-in', `${name(a.patient_id)}${a.token_no ? `, token ${a.token_no}` : ''}`);
    pushToast({ tone: 'ok', title: a.token_no ? `Token ${a.token_no} called in` : 'Called in', detail: name(a.patient_id) });
    onOpen(a.patient_id);
  }

  async function review(l: LabOrderRow, flag: boolean) {
    const { error } = await supabase.from('lab_orders').update({ status: 'reviewed', flagged: flag, reviewed_by: me!.id, reviewed_at: clinicNow().toISOString() }).eq('id', l.id);
    if (error) { pushToast({ tone: 'critical', title: 'Could not save', detail: error.message }); return; }
    await logAudit('doctor-result-reviewed', `${name(l.patient_id)}: ${l.test_name}${flag ? ' (flagged)' : ''}`);
    pushToast({ tone: 'ok', title: flag ? 'Flagged: the patient will be asked to come in' : 'Result reviewed', detail: `${l.test_name} · ${name(l.patient_id)}` });
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'today', label: `Today (${queue.length} waiting)` },
    { id: 'ward', label: `Ward (${ward.length})` },
    { id: 'results', label: `Results to review (${inbox.length})` },
    { id: 'followups', label: `My follow-ups (${myFollowUps.length})` },
    { id: 'week', label: 'My week' },
  ];

  return (
    <Card className="mb-4" data-testid="my-day">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-base font-bold text-ink">My day</h2>
        {late > 0 && <span className="text-[13px] font-semibold text-gate" data-testid="my-late">Running {late} min late</span>}
        <span className="ml-auto text-[13px] text-ink-soft">{done.length} seen · {queue.length} waiting · {later.length} still to come</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} data-testid={`day-tab-${t.id}`} onClick={() => setTab(t.id)}
            className={`min-h-11 rounded-full border px-3.5 text-sm font-semibold ${tab === t.id ? 'bg-accent text-on-accent border-accent' : 'border-line-strong text-ink-soft hover:bg-hover'}`}>{t.label}</button>
        ))}
      </div>

      {tab === 'today' && (
        <div className="mt-3 space-y-3">
          {withMe && (
            <div className="rounded-xl border-2 border-accent p-3 flex flex-wrap items-center justify-between gap-2" data-testid="with-me">
              <span className="text-sm text-ink"><span className="font-semibold">With you:</span> {name(withMe.patient_id)}{withMe.token_no ? ` · token ${withMe.token_no}` : ''}</span>
              <Btn variant="primary" onClick={() => onOpen(withMe.patient_id)}>Continue</Btn>
            </div>
          )}
          <div>
            <h3 className="text-[13px] font-semibold uppercase tracking-wider text-ink-soft">Waiting, in arrival order</h3>
            <ul className="divide-y divide-line" data-testid="my-waiting">
              {queue.length === 0 && <li className="py-2 text-sm text-ink-soft">Nobody is waiting.</li>}
              {queue.map(({ appt: a, position }) => {
                const w = waitMinutes(a, now) ?? 0;
                return (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2" data-testid="my-waiting-row">
                    <span className="min-w-0 flex items-center gap-2">
                      {a.token_no != null && <span className="rounded-md bg-accent px-1.5 text-[13px] font-bold text-on-accent">{a.token_no}</span>}
                      <span>
                        <span className="block text-sm font-semibold text-ink">{name(a.patient_id)}</span>
                        <span className="block text-[13px] text-ink-soft">{VISIT_LABEL[a.visit_type ?? 'consultation']}{a.reason ? ` · ${a.reason}` : ''} · <span className={w >= LONG_WAIT_MIN ? 'font-semibold text-danger' : ''}>waiting {minutesLabel(w)}</span></span>
                      </span>
                    </span>
                    {position === 1 && !withMe
                      ? <Btn variant="glow" data-testid="call-next" disabled={busy} onClick={() => callNext(a)}>Call next</Btn>
                      : <Btn variant="default" data-testid="call-this" disabled={busy} onClick={() => callNext(a)}>Call in</Btn>}
                  </li>
                );
              })}
            </ul>
          </div>
          {later.length > 0 && (
            <div>
              <h3 className="text-[13px] font-semibold uppercase tracking-wider text-ink-soft">Still to come</h3>
              <ul className="divide-y divide-line">
                {later.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
                    <span className="text-ink">{timeLabel(apptStart(a)!)} · {name(a.patient_id)}</span>
                    <span className="text-[13px] text-ink-soft">{STATUS_LABEL[a.status]}{a.reason ? ` · ${a.reason}` : ''}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {tab === 'ward' && (
        <ul className="mt-3 divide-y divide-line" data-testid="my-ward">
          {ward.length === 0 && <li className="py-2 text-sm text-ink-soft">None of your patients is on the ward.</li>}
          {ward.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 py-2">
              <span className="text-sm text-ink"><span className="font-semibold">{p.name}</span>{p.queue_status === 'pending_discharge_clearance' ? ' · discharge signed' : ''}</span>
              <Btn variant="default" onClick={() => onOpen(p.id)}>Round</Btn>
            </li>
          ))}
        </ul>
      )}

      {tab === 'results' && (
        <ul className="mt-3 divide-y divide-line" data-testid="results-inbox">
          {inbox.length === 0 && <li className="py-2 text-sm text-ink-soft">No new results.</li>}
          {inbox.map((l) => (
            <li key={l.id} className="py-2" data-testid="result-row">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink">{l.urgency === 'urgent' ? 'URGENT · ' : ''}{l.test_name} · {name(l.patient_id)}</span>
                  <span className="block text-[13px] text-ink">{l.result_summary ?? 'Result received'}</span>
                </span>
                <span className="flex gap-1.5">
                  <Btn variant="default" data-testid="result-ok" onClick={() => review(l, false)}>Reviewed, normal</Btn>
                  <Btn variant="danger" data-testid="result-flag" onClick={() => review(l, true)}>Flag: see patient</Btn>
                  <Btn variant="ghost" onClick={() => onOpen(l.patient_id)}>Open chart</Btn>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {tab === 'followups' && (
        <ul className="mt-3 divide-y divide-line" data-testid="my-follow-ups">
          {myFollowUps.length === 0 && <li className="py-2 text-sm text-ink-soft">No open follow-ups. Set one from the chart's Orders tab; the front desk calls the patient.</li>}
          {myFollowUps.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-2 py-1.5 text-sm">
              <span className="text-ink"><span className="font-semibold">{name(f.patient_id)}</span> · due {parseDay(f.due_on).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}{f.reason ? ` · ${f.reason}` : ''}</span>
              {f.due_on < today && <Pill tone="danger">Overdue</Pill>}
            </li>
          ))}
        </ul>
      )}

      {tab === 'week' && (
        <div className="mt-3 grid grid-cols-7 gap-1.5" data-testid="my-week">
          {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => {
            const slots = slotsFor(me, d).length;
            const booked = appointments.filter((a) => a.practitioner_id === me.id && onDay(a, d) && holdsSlot(a.status)).length;
            return (
              <div key={d} className="rounded-lg border border-line p-2 text-center">
                <div className="text-[12px] font-semibold text-ink">{parseDay(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })}</div>
                <div className="font-mono text-lg font-bold text-ink">{slots ? booked : '–'}</div>
                <div className="text-[12px] text-ink-soft">{slots ? `of ${slots}` : 'Off'}</div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
