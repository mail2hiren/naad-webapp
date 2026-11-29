// A document on the doctor's chart: open the real file, and record a result
// the doctor reads from it (no AI reading: the doctor decides what goes in).
// The result is a lab_orders row linked to the document, marked as entered by
// the doctor, so it shows in History, trends and the patient's app like any
// other reviewed result.

import { useState } from 'react';
import { Btn, Field, Modal, inputCls } from '../ui';
import { supabase } from '../../lib/supabaseClient';
import { newId } from '../../lib/frontDesk';
import { LABELS, hasFile, openDocument } from '../../lib/documents';
import { TEST_CATALOGUE } from '../../lib/tests';
import type { DocumentRow, LabOrderRow, PatientRow, PractitionerRow } from '../../types/db';

export function DocumentModal({ doc, patient, me, encounterId, canAddResult, onClose, onToast, onAudit }: {
  doc: DocumentRow;
  patient: PatientRow;
  me: PractitionerRow | null;
  encounterId: string | null;
  canAddResult: boolean;
  onClose: () => void;
  onToast: (tone: 'ok' | 'warning' | 'critical', title: string, detail?: string) => void;
  onAudit: (action: string, detail: string) => Promise<void>;
}) {
  const [adding, setAdding] = useState(false);
  const [test, setTest] = useState('');
  const [result, setResult] = useState('');
  const [on, setOn] = useState(doc.uploaded_at.slice(0, 10));
  const [flagged, setFlagged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  async function save() {
    if (!me) return;
    if (!test.trim() || !result.trim()) { setProblem('Enter the test and the result as written in the report.'); return; }
    setBusy(true);
    const known = TEST_CATALOGUE.find((t) => t.name.toLowerCase() === test.trim().toLowerCase());
    const at = new Date(`${on}T09:00:00`).toISOString();
    const row: LabOrderRow = {
      id: newId('lab'), org_id: patient.org_id, patient_id: patient.id, encounter_id: encounterId, ordered_by: me.id,
      test_name: known?.name ?? test.trim(), test_type: known?.type ?? 'other', urgency: 'routine', status: 'reviewed',
      notes: `Entered by ${me.name} from document "${doc.file_name}"`, result_document_id: doc.id,
      result_summary: result.trim(), flagged, ordered_at: at, reviewed_by: me.id, reviewed_at: at,
    };
    const { error } = await supabase.from('lab_orders').insert(row);
    setBusy(false);
    if (error) { onToast('critical', 'Could not save the result', error.message); return; }
    await onAudit('result-from-document', `${patient.name}: ${row.test_name} from ${doc.file_name}`);
    onToast('ok', 'Result added', `${row.test_name}: ${row.result_summary}. It now shows in History and the patient's app.`);
    setAdding(false); setTest(''); setResult(''); setFlagged(false); setProblem('');
  }

  return (
    <Modal onClose={onClose}>
      <div data-testid="doc-modal">
        <h2 className="text-base font-bold text-ink mb-1">{doc.file_name}</h2>
        <p className="text-sm text-ink-soft mb-3">
          {LABELS.find((l) => l.id === doc.label)?.name ?? 'Document'} · {new Date(doc.uploaded_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
          {' · '}{doc.source === 'patient' ? 'sent by the patient' : doc.uploaded_by ?? 'hospital'}
        </p>
        {doc.note && <p className="text-sm text-ink mb-3">Note: {doc.note}</p>}
        <div className="flex gap-2 flex-wrap mb-3">
          <Btn variant="glow" data-testid="doc-modal-open" onClick={async () => { const e = await openDocument(doc); if (e) onToast('warning', 'Documents', e); }}>
            {hasFile(doc) ? 'Open the file' : 'No file attached'}
          </Btn>
          {canAddResult && !adding && <Btn data-testid="doc-add-result" onClick={() => setAdding(true)}>Add a result from this document</Btn>}
          <Btn onClick={onClose}>Close</Btn>
        </div>
        {adding && (
          <form className="flex flex-col gap-2 border-t border-line pt-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
            <p className="text-sm text-ink-soft">Type what the report says. It is saved as entered by you, linked to this document.</p>
            <Field label="Test">
              <input className={inputCls} list="doc-tests" value={test} onChange={(e) => setTest(e.target.value)} placeholder="HbA1c" data-testid="doc-result-test" />
              <datalist id="doc-tests">{TEST_CATALOGUE.map((t) => <option key={t.name} value={t.name} />)}</datalist>
            </Field>
            <Field label="Result as written">
              <input className={inputCls} value={result} onChange={(e) => setResult(e.target.value)} placeholder="HbA1c 7.2%" data-testid="doc-result-value" />
            </Field>
            <Field label="Date of the test">
              <input className={inputCls} type="date" value={on} onChange={(e) => setOn(e.target.value)} />
            </Field>
            <label className="flex items-center gap-2 text-sm text-ink min-h-11">
              <input type="checkbox" checked={flagged} onChange={(e) => setFlagged(e.target.checked)} /> Abnormal: flag it for follow-up
            </label>
            {problem && <p className="text-sm text-danger" role="alert">{problem}</p>}
            <div className="flex gap-2">
              <Btn variant="primary" type="submit" disabled={busy} data-testid="doc-result-save">{busy ? 'Saving…' : 'Save result'}</Btn>
              <Btn onClick={() => setAdding(false)}>Cancel</Btn>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
