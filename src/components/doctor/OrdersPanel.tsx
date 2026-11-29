import { useState } from 'react';
import { Btn, Card, Field, Modal, inputCls } from '../ui';
import { useAuth } from '../../context/AuthContext';
import { useClinic } from '../../context/ClinicContext';
import { useOrgTable } from '../../hooks/useOrgTable';
import { useFollowUps } from '../../hooks/useDesk';
import { useOrganization } from '../../hooks/useOrganization';
import { supabase } from '../../lib/supabaseClient';
import { newId } from '../../lib/frontDesk';
import { addFollowUp } from '../../lib/deskActions';
import { addDays, clinicNow, clinicToday, parseDay } from '../../lib/schedule';
import { searchIcd } from '../../lib/icd10';
import { ADVICE, LANG_LABEL, adviceText, type Lang } from '../../lib/advice';
import type { ClinicalNote, EncounterRow, LabOrderRow, PatientRow } from '../../types/db';

const TESTS: { name: string; type: LabOrderRow['test_type'] }[] = [
  { name: 'X-ray, knee (AP and lateral)', type: 'xray' }, { name: 'X-ray, lumbar spine (AP and lateral)', type: 'xray' },
  { name: 'X-ray, cervical spine', type: 'xray' }, { name: 'X-ray, shoulder', type: 'xray' }, { name: 'X-ray, chest PA', type: 'xray' },
  { name: 'MRI, lumbar spine', type: 'mri' }, { name: 'MRI, knee', type: 'mri' }, { name: 'MRI, shoulder', type: 'mri' }, { name: 'CT, brain', type: 'ct' },
  { name: 'Complete blood count', type: 'blood' }, { name: 'ESR and CRP', type: 'blood' }, { name: 'HbA1c', type: 'blood' },
  { name: 'Blood sugar, fasting', type: 'blood' }, { name: 'Lipid profile', type: 'blood' }, { name: 'Kidney function (urea, creatinine)', type: 'blood' },
  { name: 'Liver function', type: 'blood' }, { name: 'Vitamin D and B12', type: 'blood' }, { name: 'Uric acid', type: 'blood' },
  { name: 'Thyroid (TSH)', type: 'blood' }, { name: 'RA factor and anti-CCP', type: 'blood' }, { name: 'Urine routine', type: 'urine' }, { name: 'ECG', type: 'other' },
];

/**
 * The consult's orders: the diagnosis (the doctor's own, by ICD-10), tests,
 * the follow-up date (the front desk calls the patient), advice in the
 * patient's language, and certificates.
 */
export function OrdersPanel({ patient, encounter, note, onNote, canOrderTests }: {
  patient: PatientRow; encounter: EncounterRow | null; note: ClinicalNote | null; onNote: (patch: Partial<ClinicalNote>) => void; canOrderTests: boolean;
}) {
  const { practitioner: me } = useAuth();
  const { orgId, pushToast, logAudit } = useClinic();
  const { rows: labs } = useOrgTable<LabOrderRow>('lab_orders', orgId);
  const followUps = useFollowUps(orgId);
  const [q, setQ] = useState('');
  const [custom, setCustom] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [fuDue, setFuDue] = useState(addDays(clinicToday(), 14));
  const [fuReason, setFuReason] = useState('');
  const [lang, setLang] = useState<Lang>(note?.patientAdvice?.lang ?? (patient.preferred_language === 'hi' ? 'hi' : 'en'));
  const [cert, setCert] = useState<'rest' | 'fitness' | null>(null);
  const [busy, setBusy] = useState(false);
  const dx = note?.diagnoses ?? [];
  const thisVisit = labs.filter((l) => encounter && l.encounter_id === encounter.id);
  const openFu = followUps.filter((f) => f.patient_id === patient.id && f.status === 'open');
  const chosenAdvice = note?.patientAdvice?.items ?? [];
  const adviceKeys = ADVICE.flatMap((t) => t.items.map((it, i) => ({ key: `${t.id}:${i}`, en: it.en })));
  const keyOf = (text: string) => adviceKeys.find((k) => ADVICE.some((t) => t.items.some((it) => (it.en === text || it.hi === text || it.mr === text) && k.en === it.en)))?.key;
  const chosenKeys = chosenAdvice.map(keyOf).filter((k): k is string => !!k);

  if (!encounter || !note) {
    return <Card><p className="text-ink-faint text-sm">Start the consultation first; orders belong to this visit.</p></Card>;
  }

  async function order(name: string, type: LabOrderRow['test_type']) {
    if (!me || !encounter) return;
    setBusy(true);
    const { error } = await supabase.from('lab_orders').insert({
      id: newId('lab'), org_id: orgId, patient_id: patient.id, encounter_id: encounter.id, ordered_by: me.id, test_name: name, test_type: type,
      urgency: urgent ? 'urgent' : 'routine', status: 'ordered', notes: null, result_document_id: null, result_summary: null, flagged: false,
      ordered_at: clinicNow().toISOString(), reviewed_by: null, reviewed_at: null,
    });
    setBusy(false);
    if (error) { pushToast({ tone: 'critical', title: 'Could not order', detail: error.message }); return; }
    await logAudit('doctor-order-test', `${patient.name}: ${name}${urgent ? ' (urgent)' : ''}`);
    pushToast({ tone: 'ok', title: 'Test ordered', detail: `${name}. The desk sees it under Tests and reports.` });
  }

  async function setFollowUp() {
    if (!me) return;
    setBusy(true);
    const e = await addFollowUp(orgId, { patientId: patient.id, practitionerId: me.id, dueOn: fuDue, reason: fuReason, by: me.name });
    setBusy(false);
    if (e) { pushToast({ tone: 'critical', title: 'Could not set the follow-up', detail: e }); return; }
    await logAudit('doctor-follow-up', `${patient.name}, ${fuDue}`);
    pushToast({ tone: 'ok', title: 'Follow-up set', detail: `${parseDay(fuDue).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}. The front desk will call to book.` });
    setFuReason('');
  }

  const toggleAdvice = (key: string) => {
    const next = chosenKeys.includes(key) ? chosenKeys.filter((k) => k !== key) : [...chosenKeys, key];
    onNote({ patientAdvice: { lang, items: adviceText(next, lang) } });
  };
  const switchLang = (l: Lang) => { setLang(l); onNote({ patientAdvice: { lang: l, items: adviceText(chosenKeys, l) } }); };

  return (
    <div className="flex flex-col gap-4" data-testid="orders-panel">
      <Card>
        <h3 className="text-base font-bold text-ink">Diagnosis</h3>
        <p className="text-[13px] text-ink-soft">Your diagnosis; Naad never fills this in.</p>
        <ul className="mt-2 flex flex-wrap gap-1.5" data-testid="dx-chosen">
          {dx.map((x) => (
            <li key={x.code} className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-[13px] font-semibold text-ink">
              {x.label} <span className="text-ink-soft">({x.code})</span>
              <button type="button" aria-label={`Remove ${x.label}`} className="ml-1 text-ink-soft hover:text-danger" onClick={() => onNote({ diagnoses: dx.filter((y) => y.code !== x.code) })}>✕</button>
            </li>
          ))}
        </ul>
        <div className="relative mt-2">
          <input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: knee osteoarthritis, M54.5, frozen shoulder…" aria-label="Search diagnoses" data-testid="dx-search" />
          {searchIcd(q).length > 0 && (
            <ul className="absolute z-20 mt-1 w-full rounded-xl border border-line-strong bg-surface-solid shadow-xl" data-testid="dx-results">
              {searchIcd(q).map((i) => (
                <li key={i.code}><button type="button" className="w-full min-h-11 px-3 text-left text-sm hover:bg-hover" data-testid="dx-result"
                  onClick={() => { if (!dx.some((x) => x.code === i.code)) onNote({ diagnoses: [...dx, { code: i.code, label: i.label }] }); setQ(''); }}>
                  <span className="font-semibold text-ink">{i.label}</span> <span className="text-ink-soft">{i.code}</span></button></li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      {canOrderTests && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-ink">Order tests</h3>
            <label className="inline-flex items-center gap-2 text-sm text-ink min-h-11"><input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} className="w-4 h-4 accent-[var(--accent)]" data-testid="order-urgent" /> Urgent</label>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5" data-testid="order-quick">
            {TESTS.map((t) => {
              const done = thisVisit.some((l) => l.test_name === t.name);
              return <button key={t.name} type="button" disabled={busy || done} onClick={() => order(t.name, t.type)} data-testid="order-test"
                className={`min-h-9 rounded-full border px-3 text-[13px] font-semibold ${done ? 'border-accent bg-accent-soft text-ink' : 'border-line-strong text-ink-soft hover:bg-hover'}`}>{done ? '✓ ' : '+ '}{t.name}</button>;
            })}
          </div>
          <div className="mt-2 flex gap-2">
            <input className={inputCls} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Other test" aria-label="Other test" />
            <Btn variant="default" disabled={busy || !custom.trim()} onClick={async () => { await order(custom.trim(), 'other'); setCustom(''); }}>Order</Btn>
          </div>
        </Card>
      )}

      <Card>
        <h3 className="text-base font-bold text-ink">Follow-up</h3>
        {openFu.length > 0 && <p className="text-[13px] text-ink-soft" data-testid="fu-existing">Already due: {openFu.map((f) => parseDay(f.due_on).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })).join(', ')}</p>}
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[[7, '1 week'], [14, '2 weeks'], [30, '1 month'], [42, '6 weeks'], [90, '3 months']].map(([n, l]) => (
            <button key={l} type="button" onClick={() => setFuDue(addDays(clinicToday(), n as number))}
              className={`min-h-9 rounded-full border px-3 text-[13px] font-semibold ${fuDue === addDays(clinicToday(), n as number) ? 'bg-accent text-on-accent border-accent' : 'border-line-strong text-ink-soft hover:bg-hover'}`}>{l}</button>
          ))}
        </div>
        <div className="grid gap-x-3 sm:grid-cols-2">
          <Field label="On"><input type="date" className={inputCls} value={fuDue} onChange={(e) => setFuDue(e.target.value)} data-testid="fu-date" /></Field>
          <Field label="For"><input className={inputCls} value={fuReason} onChange={(e) => setFuReason(e.target.value)} placeholder="e.g. Review X-ray, suture removal" data-testid="fu-for" /></Field>
        </div>
        <Btn variant="glow" className="mt-2" data-testid="fu-set" disabled={busy} onClick={setFollowUp}>Set follow-up</Btn>
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-ink">Advice for the patient</h3>
          <span className="inline-flex rounded-lg border border-line-strong p-0.5" role="group" aria-label="Language">
            {(Object.keys(LANG_LABEL) as Lang[]).map((l) => (
              <button key={l} type="button" aria-pressed={lang === l} data-testid={`advice-lang-${l}`} onClick={() => switchLang(l)}
                className={`min-h-9 rounded-md px-2.5 text-[13px] font-semibold ${lang === l ? 'bg-accent text-on-accent' : 'text-ink-soft hover:bg-hover'}`}>{LANG_LABEL[l]}</button>
            ))}
          </span>
        </div>
        <div className="mt-2 grid gap-3 md:grid-cols-2">
          {ADVICE.map((t) => (
            <fieldset key={t.id}>
              <legend className="text-[13px] font-semibold text-ink-soft">{t.title}</legend>
              {t.items.map((it, i) => {
                const key = `${t.id}:${i}`;
                return (
                  <label key={key} className="flex items-start gap-2 py-1 text-[13px] text-ink">
                    <input type="checkbox" className="mt-0.5 w-4 h-4 accent-[var(--accent)]" checked={chosenKeys.includes(key)} onChange={() => toggleAdvice(key)} data-testid="advice-item" />
                    <span>{it[lang]}</span>
                  </label>
                );
              })}
            </fieldset>
          ))}
        </div>
        {chosenAdvice.length > 0 && (
          <div className="mt-3 rounded-lg bg-surface-2 p-3" data-testid="advice-chosen">
            <p className="text-[12px] font-semibold uppercase tracking-wider text-ink-soft">The patient gets ({LANG_LABEL[lang]})</p>
            <ul className="mt-1 list-disc pl-5 text-sm text-ink">{chosenAdvice.map((a) => <li key={a}>{a}</li>)}</ul>
          </div>
        )}
      </Card>

      <Card>
        <h3 className="text-base font-bold text-ink">Certificates</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          <Btn variant="default" data-testid="cert-rest" onClick={() => setCert('rest')}>Medical leave certificate</Btn>
          <Btn variant="default" data-testid="cert-fitness" onClick={() => setCert('fitness')}>Fitness certificate</Btn>
        </div>
      </Card>

      {cert && <Certificate kind={cert} patient={patient} diagnoses={dx} onClose={() => setCert(null)} />}
    </div>
  );
}

function Certificate({ kind, patient, diagnoses, onClose }: { kind: 'rest' | 'fitness'; patient: PatientRow; diagnoses: { code: string; label: string }[]; onClose: () => void }) {
  const { practitioner: me } = useAuth();
  const { orgId, logAudit } = useClinic();
  const { org } = useOrganization(orgId);
  const today = clinicToday();
  const [from, setFrom] = useState(today);
  const [days, setDays] = useState('3');
  const [remarks, setRemarks] = useState(kind === 'fitness' ? 'Fit to resume normal duties.' : 'Advised rest.');
  const to = addDays(from, Math.max(1, Number(days) || 1) - 1);
  const fmt = (d: string) => parseDay(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <Modal onClose={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="cert-title" data-testid="certificate">
        <div className="no-print grid grid-cols-2 gap-x-3">
          {kind === 'rest' && <>
            <Field label="Rest from"><input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
            <Field label="Days"><input className={inputCls} inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ''))} data-testid="cert-days" /></Field>
          </>}
          <div className="col-span-2"><Field label="Remarks"><input className={inputCls} value={remarks} onChange={(e) => setRemarks(e.target.value)} /></Field></div>
        </div>
        <div className="print-sheet mt-4 rounded-xl border border-line p-5">
          <p className="text-center text-lg font-bold text-ink">{org?.name ?? 'Hospital'}</p>
          <p className="text-center text-[13px] text-ink-soft">{[org?.address, org?.city, org?.contact_phone].filter(Boolean).join(' · ')}</p>
          <h2 id="cert-title" className="mt-4 text-center text-base font-bold uppercase tracking-wider text-ink">{kind === 'rest' ? 'Medical certificate' : 'Certificate of fitness'}</h2>
          <p className="mt-4 text-sm leading-relaxed text-ink" data-testid="cert-text">
            This is to certify that <span className="font-semibold">{patient.name}</span>{patient.age != null ? `, aged ${patient.age},` : ''} ({patient.mrn}) was examined by me on {fmt(today)}
            {diagnoses.length ? <> for {diagnoses.map((x) => x.label).join(', ')}</> : null}.
            {kind === 'rest'
              ? <> {patient.gender === 'Female' ? 'She' : patient.gender === 'Male' ? 'He' : 'The patient'} is advised rest for {Math.max(1, Number(days) || 1)} day{Number(days) === 1 ? '' : 's'}, from {fmt(from)} to {fmt(to)}.</>
              : null} {remarks}
          </p>
          <div className="mt-10 flex justify-between text-sm text-ink">
            <span>Date: {fmt(today)}</span>
            <span className="text-right"><span className="block font-semibold">{me?.name}</span><span className="block text-[13px] text-ink-soft">{me?.specialty ?? me?.title ?? ''}</span></span>
          </div>
        </div>
        <div className="no-print mt-4 flex gap-2">
          <Btn variant="glow" data-testid="cert-print" onClick={async () => { await logAudit(`doctor-certificate-${kind}`, patient.name); window.print(); }}>Print</Btn>
          <Btn variant="ghost" onClick={onClose}>Close</Btn>
        </div>
      </div>
    </Modal>
  );
}
