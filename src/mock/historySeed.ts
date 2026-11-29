// Demo history for Meera Nair (61, knee osteoarthritis, hypertension): three
// earlier visits with Dr. Sagar over six months, a medicine switch (Etoricoxib
// stopped for acidity, Aceclofenac started), blood pressure brought under
// treatment, vitamin D replaced, and an X-ray. Gives "History" something real
// to show. Fictional. Dates are before the frozen demo day (2026-08-29) and
// shift with the other demo data.

import type { DocumentRow, EncounterRow, LabOrderRow, PrescriptionItem, PrescriptionRow, VitalsRow } from '../types/db';
const ORG_ID = 'org1'; // same as seed.ts (kept local so the rules' tests can load this file)

const P = 'p-meera';
const DOC = 'pr-surgeon';
const visit = (id: string, at: string, pre: EncounterRow['pre_consult_summary'], history: string, exam: string[], dx: { code: string; label: string }[], plan: string): EncounterRow => ({
  id, org_id: ORG_ID, patient_id: P, practitioner_id: DOC, specialty: 'Orthopedics', status: 'completed', started_at: at,
  pre_consult_summary: pre,
  clinical_note: {
    soapSummary: { history, examination: exam, assessment: [], plan },
    rehabExercises: [], precautions: [], dosAndDonts: [], diagnoses: dx,
    lastUpdatedBy: 'Dr. Sagar Karvir', timestamp: at,
  },
  setting: 'clinic', ward: null, bed: null, recording_consent: 'given', capture_mode: 'conversation',
  consultation_fee: 600, billing_notes: null, payment_status: 'paid',
});
const med = (name: string, dosage: string, frequency: string, duration: string, food: string): PrescriptionItem => ({
  medicationId: `med-h-${name.toLowerCase().replace(/\W+/g, '-')}`, name, dosage, frequency, duration, foodInstruction: food,
  isStockAvailable: true, substitutionApproved: false, price: 0,
});
const rx = (id: string, enc: string, at: string, items: PrescriptionItem[]): PrescriptionRow => ({
  id, org_id: ORG_ID, encounter_id: enc, patient_id: P, status: 'sent_to_pharmacy', items, approved_by: 'Dr. Sagar Karvir', approved_at: at,
});
const lab = (id: string, enc: string, name: string, type: LabOrderRow['test_type'], at: string, result: string, back: string, flagged = false): LabOrderRow => ({
  id, org_id: ORG_ID, patient_id: P, encounter_id: enc, ordered_by: DOC, test_name: name, test_type: type, urgency: 'routine',
  status: 'reviewed', notes: null, result_document_id: null, result_summary: result, flagged, ordered_at: at, reviewed_by: DOC, reviewed_at: back,
});

const V1 = '2026-02-20T05:30:00Z';
const V2 = '2026-05-15T05:30:00Z';
const V3 = '2026-07-30T05:30:00Z';
const OA = { code: 'M17.0', label: 'Bilateral primary osteoarthritis of knee' };
const HTN = { code: 'I10', label: 'Essential hypertension' };

export const historyEncounters: EncounterRow[] = [
  visit('enc-meera-h1', V1, { height: 160, weight: 74, bloodPressure: '158/96', pulseRate: 88, complaints: 'Both knees painful for a year, right worse, on stairs' },
    'Both knees painful for a year, right worse; worse on stairs and after sitting. No injury. Morning stiffness 20 minutes.',
    ['Crepitus both knees', 'Medial joint line tenderness, right more than left'], [OA],
    'X-ray both knees standing. Vitamin D. Etoricoxib 90 at night with pantoprazole. Quadriceps exercises. Review in 3 months.'),
  visit('enc-meera-h2', V2, { height: 160, weight: 73, bloodPressure: '150/94', pulseRate: 84, complaints: 'Knee pain better; acidity with tablets' },
    'Knee pain better. Acidity and burning with the night tablet. BP high at the pharmacy twice.',
    ['Right knee crepitus, range 0-110'], [OA, HTN],
    'Stop Etoricoxib (acidity). Start Aceclofenac 100 twice a day after food. Start Amlodipine 5 for BP. Vitamin D weekly. Review in 10 weeks.'),
  visit('enc-meera-h3', V3, { height: 160, weight: 72, bloodPressure: '142/90', pulseRate: 82, complaints: 'Right knee still painful on walking; considering surgery' },
    'Right knee pain limits walking to 15 minutes despite medicines and exercises. Wants to discuss surgery.',
    ['Right knee varus, range 0-100, crepitus'], [OA, HTN],
    'Listed for right total knee replacement after pre-operative assessment and physician clearance. Continue medicines.'),
];

export const historyPrescriptions: PrescriptionRow[] = [
  rx('rx-meera-h1', 'enc-meera-h1', V1, [
    med('Etoricoxib', '90 mg', '0-0-1', '30 days', 'After food'),
    med('Pantoprazole', '40 mg', '1-0-0', '30 days', 'Before food (empty stomach)'),
  ]),
  rx('rx-meera-h2', 'enc-meera-h2', V2, [
    med('Aceclofenac', '100 mg', '1-0-1', '30 days', 'After food'),
    med('Pantoprazole', '40 mg', '1-0-0', '30 days', 'Before food (empty stomach)'),
    med('Amlodipine', '5 mg', '1-0-0', 'Continue', 'After food'),
    med('Cholecalciferol', '60000 IU', 'Once a week', '8 weeks', 'After food'),
  ]),
  rx('rx-meera-h3', 'enc-meera-h3', V3, [
    med('Aceclofenac', '100 mg', '1-0-1', '30 days', 'After food'),
    med('Pantoprazole', '40 mg', '1-0-0', '30 days', 'Before food (empty stomach)'),
    med('Amlodipine', '5 mg', '1-0-0', 'Continue', 'After food'),
  ]),
];

export const historyLabs: LabOrderRow[] = [
  lab('lab-meera-h1', 'enc-meera-h1', 'X-ray, knee (AP and lateral)', 'xray', V1, 'Grade 3 osteoarthritis, medial compartment, right worse than left', '2026-02-21T09:00:00Z'),
  lab('lab-meera-h2', 'enc-meera-h1', 'Vitamin D and B12', 'blood', V1, 'Vitamin D 14 ng/mL (low), B12 normal', '2026-02-22T09:00:00Z', true),
  lab('lab-meera-h3', 'enc-meera-h3', 'Vitamin D and B12', 'blood', V3, 'Vitamin D 31 ng/mL (normal), B12 normal', '2026-08-01T09:00:00Z'),
  lab('lab-meera-h4', 'enc-meera-h3', 'Kidney function (urea, creatinine)', 'blood', V3, 'Creatinine 0.9 mg/dL, urea normal', '2026-08-01T09:00:00Z'),
];

export const historyVitals: VitalsRow[] = [
  { id: 'vt-meera-h1', org_id: ORG_ID, patient_id: P, taken_at: V1, bp_systolic: 158, bp_diastolic: 96, pulse: 88, temp_c: null, spo2: 98, resp_rate: null, pain: 7, note: 'Clinic', recorded_by: 'Front desk' },
  { id: 'vt-meera-h2', org_id: ORG_ID, patient_id: P, taken_at: V2, bp_systolic: 150, bp_diastolic: 94, pulse: 84, temp_c: null, spo2: 98, resp_rate: null, pain: 5, note: 'Clinic', recorded_by: 'Front desk' },
  { id: 'vt-meera-h3', org_id: ORG_ID, patient_id: P, taken_at: V3, bp_systolic: 142, bp_diastolic: 90, pulse: 82, temp_c: null, spo2: 98, resp_rate: null, pain: 6, note: 'Clinic', recorded_by: 'Front desk' },
];

// Reports sent from the patient app: one waiting in the desk's inbox
// (Ramesh), one already filed on Meera's chart for the doctor.
const pdoc = (id: string, patientId: string, file: string, at: string, status: 'new' | 'filed', note: string): DocumentRow => ({
  id, org_id: ORG_ID, patient_id: patientId, label: 'report', file_name: file, storage_path: `${ORG_ID}/${patientId}/${id}-${file}`,
  content_type: 'application/pdf', size_bytes: 240000, uploaded_by: null, uploaded_at: at,
  source: 'patient', status, visible_to_patient: true, note, shared_by: null, shared_at: null,
});
export const historyDocs: DocumentRow[] = [
  pdoc('doc-h-ramesh-in', 'p-ramesh', 'Outside_MRI_hip.pdf', '2026-08-29T03:30:00Z', 'new', 'MRI from Ruby Hall last week'),
  pdoc('doc-h-meera-hba1c', 'p-meera', 'Lab_report_Aug.pdf', '2026-08-20T05:00:00Z', 'filed', 'Sugar test from my local lab'),
];
