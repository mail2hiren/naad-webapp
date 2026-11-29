// History: the patient's memory on one screen. A two-line brief, what changed
// since the last visit, Ask the chart, medicines started and stopped, trends
// and every visit and result. Everything names its source. Rules in
// src/lib/patientHistory.ts.

import { useMemo, useState } from 'react';
import { Btn, Card, Pill, inputCls } from '../ui';
import { LineChart } from '../LineChart';
import { useClinic } from '../../context/ClinicContext';
import { usePatientRecord } from '../../hooks/usePatientRecord';
import { useOrgTable } from '../../hooks/useOrgTable';
import { askChart, brief, medicineCourse, sinceLast, timeline, trends, type Answer, type HistoryInput } from '../../lib/patientHistory';
import type { LabOrderRow, PatientRow } from '../../types/db';

const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const short = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** The patient's record as history input. */
function useHistoryInput(patient: PatientRow, now: Date): HistoryInput {
  const { orgId, encounters, prescriptions, practitioners } = useClinic();
  const { extras } = usePatientRecord(patient.id);
  // Results live, so one the doctor adds from a document shows at once.
  const { rows: orgLabs } = useOrgTable<LabOrderRow>('lab_orders', orgId);
  const labs = useMemo(() => orgLabs.filter((l) => l.patient_id === patient.id), [orgLabs, patient.id]);
  return useMemo(() => ({
    patient, encounters, prescriptions, labs, vitals: extras.vitals, sessions: extras.sessions,
    doctorName: (id: string | null) => practitioners.find((p) => p.id === id)?.name ?? 'a colleague',
    now,
  }), [patient, encounters, prescriptions, labs, extras, practitioners, now]);
}

export function PatientHistory({ patient, now }: { patient: PatientRow; now: Date }) {
  const h = useHistoryInput(patient, now);
  const events = useMemo(() => timeline(h), [h]);
  const meds = useMemo(() => medicineCourse(h), [h]);
  const series = useMemo(() => trends(h), [h]);
  const changes = useMemo(() => sinceLast(h), [h]);
  const [q, setQ] = useState('');
  const [answer, setAnswer] = useState<(Answer & { question: string }) | null>(null);

  const examples = [
    meds.find((m) => m.current) && `When did we start ${meds.find((m) => m.current)!.name}?`,
    h.labs.find((l) => l.result_summary) && `Last ${h.labs.find((l) => l.result_summary)!.test_name.split(/[,(]/)[0].trim()}?`,
    series.find((t) => t.key === 'bp') && 'BP trend',
    'Allergies?',
  ].filter(Boolean) as string[];

  const ask = (question: string) => {
    if (!question.trim()) return;
    setAnswer({ ...askChart(question, h), question });
  };

  return (
    <div className="flex flex-col gap-4" data-testid="patient-history">
      <Card>
        <h2 className="text-base font-bold text-ink mb-1">In two lines</h2>
        <p className="text-ink" data-testid="history-brief">{brief(h)}</p>
        {changes.length > 0 && (
          <>
            <h3 className="text-[13px] font-semibold uppercase tracking-wide text-ink-soft mt-3 mb-1">Since the last visit</h3>
            <ul className="flex flex-col gap-1" data-testid="history-since">
              {changes.map((c) => (
                <li key={c.text} className="text-sm text-ink">{c.text} <span className="text-ink-soft">· {c.source}</span></li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Card>
        <h2 className="text-base font-bold text-ink mb-1">Ask the chart</h2>
        <p className="text-ink-soft text-sm mb-2">Answers come only from this patient's record, with the source.</p>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
          <input className={inputCls} aria-label="Question about this patient" placeholder="When did we start pantoprazole?" value={q}
            onChange={(e) => setQ(e.target.value)} data-testid="ask-chart-input" />
          <Btn variant="glow" type="submit" data-testid="ask-chart-go">Ask</Btn>
        </form>
        <div className="flex gap-1.5 flex-wrap mt-2">
          {examples.map((x) => (
            <button key={x} type="button" onClick={() => { setQ(x); ask(x); }}
              className="min-h-11 rounded-full px-3 text-sm text-ink-soft bg-surface-2 hover:bg-hover hover:text-ink">{x}</button>
          ))}
        </div>
        {answer && (
          <div className="mt-3 rounded-lg bg-surface-2 px-3 py-2" role="status" data-testid="ask-chart-answer">
            <p className="text-sm text-ink-soft">{answer.question}</p>
            <p className="text-ink">{answer.answer}</p>
            {answer.sources.length > 0 && <p className="text-xs text-ink-soft mt-1">From: {[...new Set(answer.sources)].join(' · ')}</p>}
          </div>
        )}
      </Card>

      {meds.length > 0 && (
        <Card>
          <h2 className="text-base font-bold text-ink mb-2">Medicines over time</h2>
          <ul className="flex flex-col gap-1.5" data-testid="history-medicines">
            {meds.map((m) => (
              <li key={m.name} className="flex items-start justify-between gap-2 bg-surface-2 rounded-lg px-3 py-2">
                <span className="min-w-0">
                  <span className="text-sm font-semibold text-ink">{m.name}</span>
                  <span className="block text-sm text-ink-soft">{m.latest}</span>
                  <span className="block text-xs text-ink-soft">
                    Started {day(m.started)}{m.current ? '' : ` · last given ${day(m.lastGiven)}`} · prescribed {m.times} time{m.times === 1 ? '' : 's'}
                  </span>
                </span>
                {m.current ? <Pill tone="ok">Current</Pill> : <span className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Stopped</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {series.length > 0 && (
        <Card>
          <h2 className="text-base font-bold text-ink mb-2">Trends</h2>
          <div className="grid gap-4 sm:grid-cols-2" data-testid="history-trends">
            {series.map((t) => {
              const vals = t.points.map((p) => p.value);
              const max = Math.max(...vals);
              const min = Math.min(...vals);
              const pad = Math.max(1, (max - min) * 0.3);
              return (
                <div key={t.key}>
                  <LineChart
                    title={t.key === 'bp' ? 'Blood pressure (upper)' : t.label}
                    unit={t.unit.startsWith('/') ? '' : ` ${t.unit}`}
                    points={t.points.map((p) => ({ label: short(p.at), value: p.value }))}
                    yMin={Math.max(0, Math.floor(min - pad))}
                    yMax={Math.ceil(max + pad)}
                  />
                  <p className="text-xs text-ink-soft">
                    {t.points.map((p) => (p.value2 != null ? `${p.value}/${p.value2}` : p.value)).join(' → ')}{t.unit ? ` ${t.unit}` : ''}
                  </p>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Card>
        <h2 className="text-base font-bold text-ink mb-2">Every visit and result</h2>
        {events.length === 0 ? <p className="text-ink-soft text-sm">No earlier visits or results.</p> : (
          <ol className="flex flex-col gap-2" data-testid="history-timeline">
            {events.map((e) => (
              <li key={e.id} className="border-l-2 border-line-strong pl-3">
                <div className="text-xs text-ink-soft">{day(e.at)}</div>
                <div className="text-sm font-semibold text-ink">{e.title}</div>
                {e.lines.map((l) => <div key={l} className="text-sm text-ink">{l}</div>)}
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
