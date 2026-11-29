// Documents both ways, shared by the desk, the doctor and the patient app:
// a list that opens the real file (and lets staff share it with the patient),
// a control to send photos or PDFs (camera on phones), and the doctor's form
// to record a result read from a document. Rules in src/lib/documents.ts.

import { useRef, useState, type ReactNode } from 'react';
import { Btn, Pill, inputCls } from './ui';
import { ACCEPT, LABELS, fileProblem, hasFile, labelFromName, openDocument, shareDocument, uploadDocument } from '../lib/documents';
import type { DocumentLabel, DocumentRow } from '../types/db';

const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const labelName = (l: DocumentLabel) => LABELS.find((x) => x.id === l)?.name ?? 'Document';

export function DocumentList({ docs, mode, by, onChanged, onError, extra }: {
  docs: DocumentRow[];
  /** Staff can share with the patient; the patient only opens. */
  mode: 'staff' | 'patient';
  by?: string | null;
  onChanged?: () => void;
  onError: (message: string) => void;
  /** Extra controls per document (e.g. the doctor's "Add a result"). */
  extra?: (d: DocumentRow) => ReactNode;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  if (!docs.length) return <p className="text-sm text-ink-soft">No documents yet.</p>;
  const sorted = [...docs].sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at));
  return (
    <ul className="divide-y divide-line" data-testid="doc-list">
      {sorted.map((d) => (
        <li key={d.id} className="py-2" data-testid="doc-row">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <span className="block text-sm font-semibold text-ink truncate">{d.file_name}</span>
              <span className="block text-[13px] text-ink-soft">
                {labelName(d.label)} · {day(d.uploaded_at)} · {d.source === 'patient' ? (mode === 'patient' ? 'sent by you' : 'sent by the patient') : (d.uploaded_by ?? 'hospital')}
              </span>
              {d.note && <span className="block text-[13px] text-ink">{d.note}</span>}
              <span className="flex gap-2 mt-0.5 flex-wrap">
                {d.source === 'patient' && d.status === 'new' && <Pill tone="gate">{mode === 'patient' ? 'With the front desk' : 'New from patient'}</Pill>}
                {mode === 'staff' && d.source === 'staff' && (d.visible_to_patient ? <Pill tone="ok">Patient can see</Pill> : <span className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Staff only</span>)}
              </span>
            </div>
            <div className="flex gap-1 flex-wrap">
              <Btn data-testid="doc-open" disabled={busy === d.id}
                onClick={async () => { setBusy(d.id); const e = await openDocument(d); setBusy(null); if (e) onError(e); }}>
                {hasFile(d) ? 'Open' : 'No file'}
              </Btn>
              {mode === 'staff' && d.source === 'staff' && (
                <Btn data-testid="doc-share" disabled={busy === d.id} onClick={async () => {
                  setBusy(d.id);
                  const e = await shareDocument(d, !d.visible_to_patient, by ?? null);
                  setBusy(null);
                  if (e) onError(e); else onChanged?.();
                }}>{d.visible_to_patient ? 'Hide from patient' : 'Show to patient'}</Btn>
              )}
              {extra?.(d)}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Pick or photograph documents and send them. Several files go as several documents. */
export function SendDocuments({ orgId, patientId, by, source, onSent, onError, defaultShare = false, compact = false }: {
  orgId: string;
  patientId: string;
  by: string | null;
  source: 'staff' | 'patient';
  onSent: (docs: DocumentRow[]) => void;
  onError: (message: string) => void;
  defaultShare?: boolean;
  compact?: boolean;
}) {
  const pick = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [label, setLabel] = useState<DocumentLabel>('report');
  const [note, setNote] = useState('');
  const [share, setShare] = useState(defaultShare);
  const [busy, setBusy] = useState(false);

  const choose = (list: FileList | null) => {
    const chosen = Array.from(list ?? []);
    const bad = chosen.map(fileProblem).filter(Boolean) as string[];
    bad.forEach(onError);
    const good = chosen.filter((f) => !fileProblem(f));
    if (good.length) { setFiles((prev) => [...prev, ...good]); setLabel(labelFromName(good[0].name)); }
  };

  async function send() {
    setBusy(true);
    const sent: DocumentRow[] = [];
    for (const file of files) {
      const { doc, error } = await uploadDocument({ orgId, patientId, file, label, by, source, note, shareWithPatient: share });
      if (error) onError(error); else if (doc) sent.push(doc);
    }
    setBusy(false);
    if (sent.length) { setFiles([]); setNote(''); onSent(sent); }
  }

  return (
    <div className={compact ? '' : 'rounded-lg bg-surface-2 px-3 py-3'} data-testid="send-docs">
      <input ref={pick} type="file" accept={ACCEPT} multiple hidden data-testid="send-docs-input" onChange={(e) => { choose(e.target.files); e.target.value = ''; }} />
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { choose(e.target.files); e.target.value = ''; }} />
      <div className="flex gap-2 flex-wrap">
        <Btn onClick={() => camera.current?.click()} data-testid="send-docs-camera">Take a photo</Btn>
        <Btn onClick={() => pick.current?.click()} data-testid="send-docs-pick">Choose photos or PDF</Btn>
      </div>
      {files.length > 0 && (
        <div className="mt-2 flex flex-col gap-2">
          <ul className="text-sm text-ink">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-2">
                <span className="truncate">{f.name} · {(f.size / 1024 / 1024).toFixed(1)} MB</span>
                <Btn variant="ghost" aria-label={`Remove ${f.name}`} onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}>✕</Btn>
              </li>
            ))}
          </ul>
          <div className="grid gap-2 sm:grid-cols-2">
            <select className={inputCls} aria-label="Kind of document" value={label} onChange={(e) => setLabel(e.target.value as DocumentLabel)}>
              {LABELS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
            <input className={inputCls} aria-label="Note" placeholder={source === 'patient' ? 'e.g. MRI from last month' : 'Note (optional)'} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          {source === 'staff' && (
            <label className="flex items-center gap-2 text-sm text-ink min-h-11">
              <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} data-testid="send-docs-share" />
              Show to the patient in their app
            </label>
          )}
          <Btn variant="glow" disabled={busy} onClick={() => { void send(); }} data-testid="send-docs-go">
            {busy ? 'Sending…' : source === 'patient' ? `Send ${files.length} to the hospital` : `Add ${files.length} to the record`}
          </Btn>
        </div>
      )}
    </div>
  );
}
