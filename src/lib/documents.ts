// Documents both ways (migration 0027). Real files in the private
// 'patient-documents' bucket, at <org_id>/<patient_id>/<document id>-<name>.
// Staff upload into their hospital's records; a patient sends into their own
// record (it waits in the desk's From patients inbox). Staff documents are
// staff-only until someone shares them. Nobody deletes through the app.

import { supabase } from './supabaseClient';
import { newId } from './frontDesk';
import type { DocumentLabel, DocumentRow } from '../types/db';

export const BUCKET = 'patient-documents';
export const MAX_BYTES = 10 * 1024 * 1024;
export const ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp,image/heic';
const TYPES = ACCEPT.split(',');

export const LABELS: { id: DocumentLabel; name: string }[] = [
  { id: 'report', name: 'Report' },
  { id: 'xray', name: 'X-ray or scan' },
  { id: 'prescription', name: 'Prescription' },
  { id: 'other', name: 'Other' },
];

/** A guess at the kind of document from its name (the person can change it). */
export function labelFromName(name: string): DocumentLabel {
  const n = name.toLowerCase();
  if (/x-?ray|xray|mri|ct|scan|usg|ultrasound/.test(n)) return 'xray';
  if (/rx|prescription|presc/.test(n)) return 'prescription';
  if (/report|cbc|lab|blood|test|lipid|sugar|hba1c|thyroid|summary|discharge/.test(n)) return 'report';
  return 'other';
}

/** Why a file cannot be sent, or null if it can. */
export function fileProblem(file: { name: string; size: number; type: string }): string | null {
  const type = file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : /\.(jpe?g)$/i.test(file.name) ? 'image/jpeg' : /\.png$/i.test(file.name) ? 'image/png' : /\.heic$/i.test(file.name) ? 'image/heic' : '');
  if (!TYPES.includes(type)) return `${file.name}: only photos (JPG, PNG, HEIC) and PDFs can be sent.`;
  if (file.size > MAX_BYTES) return `${file.name} is larger than 10 MB. Send a smaller photo or split the PDF.`;
  if (file.size === 0) return `${file.name} is empty.`;
  return null;
}

/** A file name that is safe in a storage path. */
export const safeName = (name: string) => name.normalize('NFKD').replace(/[^\w.-]+/g, '_').replace(/_+/g, '_').slice(-80) || 'file';

export const isPatientVisible = (d: DocumentRow) => d.visible_to_patient !== false || d.source === 'patient';

/** Demo records from before real files have no file behind them. */
export const hasFile = (d: DocumentRow) => !/^(mock|demo)\//.test(d.storage_path);

export async function uploadDocument(o: {
  orgId: string; patientId: string; file: File; label: DocumentLabel; by: string | null;
  source: 'staff' | 'patient'; note?: string; shareWithPatient?: boolean;
}): Promise<{ doc: DocumentRow | null; error: string | null }> {
  const problem = fileProblem(o.file);
  if (problem) return { doc: null, error: problem };
  const id = newId('doc');
  const path = `${o.orgId}/${o.patientId}/${id}-${safeName(o.file.name)}`;
  const up = await supabase.storage.from(BUCKET).upload(path, o.file, { contentType: o.file.type || undefined, upsert: false });
  if (up.error) return { doc: null, error: `Could not send ${o.file.name}: ${up.error.message}` };
  const now = new Date().toISOString();
  const row = {
    id, org_id: o.orgId, patient_id: o.patientId, label: o.label, file_name: o.file.name, storage_path: path,
    content_type: o.file.type || null, size_bytes: o.file.size, uploaded_by: o.by,
    source: o.source, status: o.source === 'patient' ? 'new' as const : 'filed' as const,
    visible_to_patient: o.source === 'patient' ? true : !!o.shareWithPatient, note: o.note?.trim() || null,
    shared_by: o.source === 'staff' && o.shareWithPatient ? o.by : null, shared_at: o.source === 'staff' && o.shareWithPatient ? now : null,
  };
  const { error } = await supabase.from('documents').insert(row);
  if (error) return { doc: null, error: `${o.file.name} was uploaded but could not be recorded: ${error.message}` };
  return { doc: { ...row, uploaded_at: now }, error: null };
}

/** Opens the file in a new tab through a link valid for five minutes. */
export async function openDocument(d: DocumentRow): Promise<string | null> {
  if (!hasFile(d)) return 'This is a sample record from the demo; it has no file attached.';
  // Open the tab first (browsers block pop-ups opened after a wait), then point it at the file.
  const tab = window.open('', '_blank');
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(d.storage_path, 300);
  if (error || !data?.signedUrl) { tab?.close(); return `Could not open ${d.file_name}.`; }
  if (tab) tab.location.href = data.signedUrl; else window.location.assign(data.signedUrl);
  return null;
}

export async function shareDocument(d: DocumentRow, share: boolean, by: string | null): Promise<string | null> {
  const { error } = await supabase.from('documents').update({
    visible_to_patient: share, shared_by: share ? by : null, shared_at: share ? new Date().toISOString() : null,
  }).eq('id', d.id);
  return error?.message ?? null;
}

export async function fileDocument(d: DocumentRow, label: DocumentLabel, note: string | null): Promise<string | null> {
  const { error } = await supabase.from('documents').update({ status: 'filed', label, note }).eq('id', d.id);
  return error?.message ?? null;
}
