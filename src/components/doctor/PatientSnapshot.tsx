import { Card, Pill } from '../ui';
import { useClinic } from '../../context/ClinicContext';
import { usePatientRecord } from '../../hooks/usePatientRecord';
import { useFollowUps } from '../../hooks/useDesk';
import { toBullets } from '../../lib/clinicalNote';
import { brief } from '../../lib/patientHistory';
import { clinicNow } from '../../lib/schedule';
import type { PatientRow } from '../../types/db';

const d = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Before you start: everything the doctor needs at a glance before speaking
 * to the patient. Allergies first, then problems, medicines, the last visit
 * (with its diagnosis), last vitals, recent results and what is pending.
 */
export function PatientSnapshot({ patient, myId }: { patient: PatientRow; myId: string | null }) {
  const { orgId, encounters, prescriptions, practitioners } = useClinic();
  const { extras } = usePatientRecord(patient.id);
  const followUps = useFollowUps(orgId);
  const doc = (id: string | null) => practitioners.find((p) => p.id === id)?.name ?? '';
  const past = encounters.filter((e) => e.patient_id === patient.id && e.status === 'completed').sort((a, b) => b.started_at.localeCompare(a.started_at));
  const last = past[0];
  const lastDx = last?.clinical_note?.diagnoses?.map((x) => `${x.label} (${x.code})`) ?? [];
  const lastAssessment = last ? toBullets(last.clinical_note?.soapSummary?.assessment as unknown as string[]) : [];
  const lastRx = prescriptions.filter((r) => r.patient_id === patient.id && r.status === 'sent_to_pharmacy').sort((a, b) => (b.approved_at ?? '').localeCompare(a.approved_at ?? ''))[0];
  const vitals = [...extras.vitals].sort((a, b) => b.taken_at.localeCompare(a.taken_at))[0];
  const results = [...extras.labOrders].sort((a, b) => b.ordered_at.localeCompare(a.ordered_at)).slice(0, 4);
  const openFu = followUps.filter((f) => f.patient_id === patient.id && f.status === 'open');
  const sessions = [...extras.sessions].filter((x) => x.patient_id === patient.id).sort((a, b) => b.date.localeCompare(a.date));
  const lastSession = sessions[0];
  return (
    <Card data-testid="patient-snapshot">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-ink">Before you start</h2>
        <span className="text-[13px] text-ink-soft">{past.length} earlier visit{past.length === 1 ? '' : 's'}{past.length ? ` · first ${d(past[past.length - 1].started_at)}` : ''}{sessions.length ? ` · ${sessions.length} therapy session${sessions.length === 1 ? '' : 's'}` : ''}</span>
      </div>
      {(past.length > 0 || sessions.length > 0) && (
        <p className="mt-2 text-sm text-ink" data-testid="snapshot-brief">
          {brief({ patient, encounters, prescriptions, labs: extras.labOrders, vitals: extras.vitals, sessions: extras.sessions, doctorName: doc, now: clinicNow() })}
        </p>
      )}
      <div className={`mt-2 rounded-lg px-3 py-2 text-sm font-semibold ${patient.allergies.length ? 'bg-danger-soft text-danger' : 'bg-surface-2 text-ink-soft'}`} data-testid="snapshot-allergies">
        {patient.allergies.length ? `Allergies: ${patient.allergies.join(', ')}` : 'No allergies recorded. Ask the patient.'}
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div><dt className="text-[12px] font-semibold uppercase tracking-wider text-ink-soft">Problems</dt><dd className="text-ink">{patient.conditions.join(', ') || 'None recorded'}</dd></div>
        <div><dt className="text-[12px] font-semibold uppercase tracking-wider text-ink-soft">Regular medicines</dt><dd className="text-ink">{patient.medications.join(', ') || 'None recorded'}</dd></div>
        <div data-testid="snapshot-last-visit"><dt className="text-[12px] font-semibold uppercase tracking-wider text-ink-soft">Last visit</dt>
          <dd className="text-ink">{last ? <>{d(last.started_at)} · {doc(last.practitioner_id)}{(lastDx.length ? lastDx : lastAssessment).slice(0, 2).map((x) => <span key={x} className="block text-[13px] text-ink-soft">{x}</span>)}</>
            : lastSession ? <>Therapy session · {d(lastSession.date)}{lastSession.pain_score != null ? ` · pain ${lastSession.pain_score}/10` : ''}{lastSession.rom ? <span className="block text-[13px] text-ink-soft">{lastSession.rom}</span> : null}</>
              : 'First visit'}</dd></div>
        <div><dt className="text-[12px] font-semibold uppercase tracking-wider text-ink-soft">Last prescription</dt>
          <dd className="text-ink">{lastRx ? lastRx.items.map((i) => i.name).filter(Boolean).join(', ') || '—' : 'None'}</dd></div>
        <div data-testid="snapshot-vitals"><dt className="text-[12px] font-semibold uppercase tracking-wider text-ink-soft">Last vitals</dt>
          <dd className="text-ink">{vitals ? <>{[vitals.bp_systolic && vitals.bp_diastolic ? `BP ${vitals.bp_systolic}/${vitals.bp_diastolic}` : null, vitals.pulse ? `pulse ${vitals.pulse}` : null, vitals.spo2 ? `SpO₂ ${vitals.spo2}%` : null, vitals.temp_c ? `${vitals.temp_c}°C` : null, vitals.pain != null ? `pain ${vitals.pain}/10` : null].filter(Boolean).join(' · ')}<span className="block text-[12px] text-ink-soft">{d(vitals.taken_at)}</span></> : (patient.triage?.bloodPressure ? `BP ${patient.triage.bloodPressure} (at the desk)` : 'None')}</dd></div>
        <div><dt className="text-[12px] font-semibold uppercase tracking-wider text-ink-soft">Pending</dt>
          <dd className="text-ink">{[...results.filter((r) => r.status === 'ordered' || r.status === 'in_progress').map((r) => `${r.test_name} awaited`), ...openFu.map((f) => `follow-up due ${new Date(`${f.due_on}T12:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`)].join(' · ') || 'Nothing'}</dd></div>
      </dl>
      {results.length > 0 && (
        <div className="mt-3" data-testid="snapshot-results">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-ink-soft">Recent results</h3>
          <ul className="mt-1 space-y-1">
            {results.map((r) => (
              <li key={r.id} className="text-[13px] text-ink">
                <span className="font-semibold">{r.test_name}</span> · {d(r.ordered_at)} · {r.result_summary ?? (r.status === 'ordered' ? 'not done yet' : 'awaited')} {r.flagged && <Pill tone="danger">Flagged</Pill>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {myId && patient.assigned_practitioner_id && patient.assigned_practitioner_id !== myId && <p className="mt-2 text-[12px] text-ink-faint">Usual doctor: {doc(patient.assigned_practitioner_id)}</p>}
    </Card>
  );
}
