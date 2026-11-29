// "From patients": reports a patient sent from the app wait here until the
// desk checks them (open, right patient, right kind) and files them into the
// record. Live: a report appears the moment the patient sends it.

import { useState } from 'react';
import { Btn, Card, inputCls } from '../ui';
import { useClinic } from '../../context/ClinicContext';
import { useOrgTable } from '../../hooks/useOrgTable';
import { LABELS, fileDocument, openDocument } from '../../lib/documents';
import type { DocumentLabel, DocumentRow } from '../../types/db';

export function DocumentsInbox({ onOpenPatient }: { onOpenPatient: (patientId: string) => void }) {
  const { orgId, patients, pushToast, logAudit } = useClinic();
  const { rows } = useOrgTable<DocumentRow>('documents', orgId);
  const waiting = rows.filter((d) => d.source === 'patient' && d.status === 'new').sort((a, b) => a.uploaded_at.localeCompare(b.uploaded_at));
  const [labels, setLabels] = useState<Record<string, DocumentLabel>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  if (!waiting.length) return null;
  const name = (id: string) => patients.find((p) => p.id === id)?.name ?? 'Patient';

  return (
    <Card data-testid="docs-inbox">
      <h2 className="text-base font-bold text-ink">From patients</h2>
      <p className="text-ink-soft text-sm mb-2">Reports patients sent from their app. Open each one, check it is theirs, then file it into their record.</p>
      <ul className="flex flex-col gap-2">
        {waiting.map((d) => (
          <li key={d.id} className="bg-surface-2 rounded-lg px-3 py-2" data-testid="inbox-row">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div className="min-w-0">
                <button type="button" className="text-sm font-semibold text-accent-ink underline underline-offset-2 min-h-11" onClick={() => onOpenPatient(d.patient_id)}>{name(d.patient_id)}</button>
                <span className="block text-sm text-ink truncate">{d.file_name}</span>
                <span className="block text-[13px] text-ink-soft">Sent {new Date(d.uploaded_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}{d.note ? ` · "${d.note}"` : ''}</span>
              </div>
              <Btn onClick={async () => { const e = await openDocument(d); if (e) pushToast({ tone: 'warning', title: 'Documents', detail: e }); }}>Open</Btn>
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-[180px_1fr_auto]">
              <select className={inputCls} aria-label={`Kind of document: ${d.file_name}`} value={labels[d.id] ?? d.label} onChange={(e) => setLabels((p) => ({ ...p, [d.id]: e.target.value as DocumentLabel }))}>
                {LABELS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
              <input className={inputCls} aria-label={`Note: ${d.file_name}`} placeholder="Note for the doctor (optional)" value={notes[d.id] ?? d.note ?? ''} onChange={(e) => setNotes((p) => ({ ...p, [d.id]: e.target.value }))} />
              <Btn variant="glow" data-testid="inbox-file" onClick={async () => {
                const e = await fileDocument(d, labels[d.id] ?? d.label, (notes[d.id] ?? d.note ?? '').trim() || null);
                if (e) { pushToast({ tone: 'critical', title: 'Could not file', detail: e }); return; }
                await logAudit('document-file', `${name(d.patient_id)}: ${d.file_name}`);
                pushToast({ tone: 'ok', title: 'Filed', detail: `${d.file_name} is in ${name(d.patient_id)}'s record.` });
              }}>File into record</Btn>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
