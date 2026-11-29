-- 0026 — Demo data only: give two of the demo hospital's patients a realistic
-- history, so the doctor's History tab, the "Before you start" brief and Ask
-- the chart have something real to show on the live site.
--
-- Fictional patients of org1 "Naad Demo Hospital". Adds rows only; changes
-- nothing that exists. Every new row's id contains "h26", so it can be removed
-- cleanly.
--
-- Meera Nair (p-meera, 61, knee osteoarthritis, hypertension), Dr. Sagar:
--   3 earlier visits (20 May, 12 Aug, 30 Oct 2026); Etoricoxib stopped for
--   acidity and Aceclofenac started; Amlodipine for BP; vitamin D course;
--   knee X-ray, vitamin D twice (14 → 31), kidney function; BP 158/96 → 142/90.
-- Deepak Rane (p-deepak, 60, patient-app login), Dr. Sagar: 2 visits before
--   his knee replacement (10 Apr, 22 Jun 2026) and a review after it
--   (15 Oct 2026); knee X-ray, HbA1c, blood count; his patient app shows them.
--
-- Rollback:
--   delete from public.vitals where id like 'vt-h26-%';
--   delete from public.lab_orders where id like 'lab-h26-%';
--   delete from public.prescriptions where id like 'rx-h26-%';
--   delete from public.encounters where id like 'enc-h26-%';

insert into public.encounters (id, org_id, patient_id, practitioner_id, specialty, status, started_at, pre_consult_summary, clinical_note, setting, recording_consent, capture_mode, consultation_fee, payment_status) values
('enc-h26-meera-1', 'org1', 'p-meera', 'pr-surgeon', 'Orthopedics', 'completed', '2026-05-20T05:30:00Z',
 '{"height": 160, "weight": 74, "bloodPressure": "158/96", "pulseRate": 88, "complaints": "Both knees painful for a year, right worse, on stairs"}',
 '{"soapSummary": {"history": "Both knees painful for a year, right worse; worse on stairs and after sitting. No injury. Morning stiffness 20 minutes.", "examination": ["Crepitus both knees", "Medial joint line tenderness, right more than left"], "assessment": [], "plan": "X-ray both knees standing. Vitamin D. Etoricoxib 90 at night with pantoprazole. Quadriceps exercises. Review in 3 months."}, "rehabExercises": [], "precautions": [], "dosAndDonts": [], "diagnoses": [{"code": "M17.0", "label": "Bilateral primary osteoarthritis of knee"}], "lastUpdatedBy": "Dr. Sagar Karvir", "timestamp": "2026-05-20T05:30:00Z"}',
 'clinic', 'given', 'conversation', 600, 'paid'),
('enc-h26-meera-2', 'org1', 'p-meera', 'pr-surgeon', 'Orthopedics', 'completed', '2026-08-12T05:30:00Z',
 '{"height": 160, "weight": 73, "bloodPressure": "150/94", "pulseRate": 84, "complaints": "Knee pain better; acidity with tablets"}',
 '{"soapSummary": {"history": "Knee pain better. Acidity and burning with the night tablet. BP high at the pharmacy twice.", "examination": ["Right knee crepitus, range 0-110"], "assessment": [], "plan": "Stop Etoricoxib (acidity). Start Aceclofenac 100 twice a day after food. Start Amlodipine 5 for BP. Vitamin D weekly. Review in 10 weeks."}, "rehabExercises": [], "precautions": [], "dosAndDonts": [], "diagnoses": [{"code": "M17.0", "label": "Bilateral primary osteoarthritis of knee"}, {"code": "I10", "label": "Essential hypertension"}], "lastUpdatedBy": "Dr. Sagar Karvir", "timestamp": "2026-08-12T05:30:00Z"}',
 'clinic', 'given', 'conversation', 600, 'paid'),
('enc-h26-meera-3', 'org1', 'p-meera', 'pr-surgeon', 'Orthopedics', 'completed', '2026-10-30T05:30:00Z',
 '{"height": 160, "weight": 72, "bloodPressure": "142/90", "pulseRate": 82, "complaints": "Right knee still painful on walking; considering surgery"}',
 '{"soapSummary": {"history": "Right knee pain limits walking to 15 minutes despite medicines and exercises. Wants to discuss surgery.", "examination": ["Right knee varus, range 0-100, crepitus"], "assessment": [], "plan": "Listed for right total knee replacement after pre-operative assessment and physician clearance. Continue medicines."}, "rehabExercises": [], "precautions": [], "dosAndDonts": [], "diagnoses": [{"code": "M17.0", "label": "Bilateral primary osteoarthritis of knee"}, {"code": "I10", "label": "Essential hypertension"}], "lastUpdatedBy": "Dr. Sagar Karvir", "timestamp": "2026-10-30T05:30:00Z"}',
 'clinic', 'given', 'conversation', 600, 'paid'),
('enc-h26-deepak-1', 'org1', 'p-deepak', 'pr-surgeon', 'Orthopedics', 'completed', '2026-04-10T06:00:00Z',
 '{"height": 170, "weight": 84, "bloodPressure": "136/86", "pulseRate": 78, "complaints": "Right knee pain for 3 years, now at rest and at night"}',
 '{"soapSummary": {"history": "Right knee pain for 3 years, now at rest and at night; walks less than 10 minutes. Tried physiotherapy and painkillers.", "examination": ["Right knee varus deformity, range 5-90, crepitus"], "assessment": [], "plan": "X-ray right knee standing. Paracetamol and Pantoprazole. Discuss knee replacement."}, "rehabExercises": [], "precautions": [], "dosAndDonts": [], "diagnoses": [{"code": "M17.1", "label": "Unilateral primary osteoarthritis of knee"}], "lastUpdatedBy": "Dr. Sagar Karvir", "timestamp": "2026-04-10T06:00:00Z"}',
 'clinic', 'given', 'conversation', 600, 'paid'),
('enc-h26-deepak-2', 'org1', 'p-deepak', 'pr-surgeon', 'Orthopedics', 'completed', '2026-06-22T06:00:00Z',
 '{"height": 170, "weight": 83, "bloodPressure": "132/84", "pulseRate": 76, "complaints": "Pre-operative assessment, right knee replacement"}',
 '{"soapSummary": {"history": "Agrees to right total knee replacement. No chest pain or breathlessness. Sugar borderline last year.", "examination": ["Fit for surgery on examination"], "assessment": [], "plan": "Pre-operative blood tests. Surgery date to be booked. Stop Paracetamol two days before."}, "rehabExercises": [], "precautions": [], "dosAndDonts": [], "diagnoses": [{"code": "M17.1", "label": "Unilateral primary osteoarthritis of knee"}], "lastUpdatedBy": "Dr. Sagar Karvir", "timestamp": "2026-06-22T06:00:00Z"}',
 'clinic', 'given', 'conversation', 600, 'paid'),
('enc-h26-deepak-3', 'org1', 'p-deepak', 'pr-surgeon', 'Orthopedics', 'completed', '2026-10-15T06:00:00Z',
 '{"height": 170, "weight": 82, "bloodPressure": "128/82", "pulseRate": 74, "complaints": "Review 8 weeks after right knee replacement"}',
 '{"soapSummary": {"history": "Walking with a stick, pain 2/10, climbing stairs one at a time. Doing exercises daily.", "examination": ["Wound healed", "Range 0-115, no swelling"], "assessment": [], "plan": "Stop Aspirin. Continue physiotherapy for 4 weeks. Review in 3 months."}, "rehabExercises": [], "precautions": [], "dosAndDonts": [], "diagnoses": [{"code": "Z96.651", "label": "Presence of right artificial knee joint"}], "lastUpdatedBy": "Dr. Sagar Karvir", "timestamp": "2026-10-15T06:00:00Z"}',
 'clinic', 'given', 'conversation', 600, 'paid');

insert into public.prescriptions (id, org_id, encounter_id, patient_id, status, items, approved_by, approved_at) values
('rx-h26-meera-1', 'org1', 'enc-h26-meera-1', 'p-meera', 'sent_to_pharmacy',
 '[{"medicationId": "med-h26-etoricoxib", "name": "Etoricoxib", "dosage": "90 mg", "frequency": "0-0-1", "duration": "30 days", "foodInstruction": "After food", "isStockAvailable": true, "substitutionApproved": false, "price": 0},
   {"medicationId": "med-h26-pantoprazole", "name": "Pantoprazole", "dosage": "40 mg", "frequency": "1-0-0", "duration": "30 days", "foodInstruction": "Before food (empty stomach)", "isStockAvailable": true, "substitutionApproved": false, "price": 0}]',
 'Dr. Sagar Karvir', '2026-05-20T05:45:00Z'),
('rx-h26-meera-2', 'org1', 'enc-h26-meera-2', 'p-meera', 'sent_to_pharmacy',
 '[{"medicationId": "med-h26-aceclofenac", "name": "Aceclofenac", "dosage": "100 mg", "frequency": "1-0-1", "duration": "30 days", "foodInstruction": "After food", "isStockAvailable": true, "substitutionApproved": false, "price": 0},
   {"medicationId": "med-h26-pantoprazole", "name": "Pantoprazole", "dosage": "40 mg", "frequency": "1-0-0", "duration": "30 days", "foodInstruction": "Before food (empty stomach)", "isStockAvailable": true, "substitutionApproved": false, "price": 0},
   {"medicationId": "med-h26-amlodipine", "name": "Amlodipine", "dosage": "5 mg", "frequency": "1-0-0", "duration": "Continue", "foodInstruction": "After food", "isStockAvailable": true, "substitutionApproved": false, "price": 0},
   {"medicationId": "med-h26-cholecalciferol", "name": "Cholecalciferol", "dosage": "60000 IU", "frequency": "Once a week", "duration": "8 weeks", "foodInstruction": "After food", "isStockAvailable": true, "substitutionApproved": false, "price": 0}]',
 'Dr. Sagar Karvir', '2026-08-12T05:45:00Z'),
('rx-h26-meera-3', 'org1', 'enc-h26-meera-3', 'p-meera', 'sent_to_pharmacy',
 '[{"medicationId": "med-h26-aceclofenac", "name": "Aceclofenac", "dosage": "100 mg", "frequency": "1-0-1", "duration": "30 days", "foodInstruction": "After food", "isStockAvailable": true, "substitutionApproved": false, "price": 0},
   {"medicationId": "med-h26-pantoprazole", "name": "Pantoprazole", "dosage": "40 mg", "frequency": "1-0-0", "duration": "30 days", "foodInstruction": "Before food (empty stomach)", "isStockAvailable": true, "substitutionApproved": false, "price": 0},
   {"medicationId": "med-h26-amlodipine", "name": "Amlodipine", "dosage": "5 mg", "frequency": "1-0-0", "duration": "Continue", "foodInstruction": "After food", "isStockAvailable": true, "substitutionApproved": false, "price": 0}]',
 'Dr. Sagar Karvir', '2026-10-30T05:45:00Z'),
('rx-h26-deepak-1', 'org1', 'enc-h26-deepak-1', 'p-deepak', 'sent_to_pharmacy',
 '[{"medicationId": "med-h26-paracetamol", "name": "Paracetamol", "dosage": "650 mg", "frequency": "1-1-1", "duration": "30 days", "foodInstruction": "After food", "isStockAvailable": true, "substitutionApproved": false, "price": 0},
   {"medicationId": "med-h26-pantoprazole", "name": "Pantoprazole", "dosage": "40 mg", "frequency": "1-0-0", "duration": "30 days", "foodInstruction": "Before food (empty stomach)", "isStockAvailable": true, "substitutionApproved": false, "price": 0}]',
 'Dr. Sagar Karvir', '2026-04-10T06:15:00Z'),
('rx-h26-deepak-3', 'org1', 'enc-h26-deepak-3', 'p-deepak', 'sent_to_pharmacy',
 '[{"medicationId": "med-h26-paracetamol", "name": "Paracetamol", "dosage": "650 mg", "frequency": "1-0-1", "duration": "14 days", "foodInstruction": "After food", "isStockAvailable": true, "substitutionApproved": false, "price": 0}]',
 'Dr. Sagar Karvir', '2026-10-15T06:15:00Z');

insert into public.lab_orders (id, org_id, patient_id, encounter_id, ordered_by, test_name, test_type, urgency, status, result_summary, flagged, ordered_at, reviewed_by, reviewed_at) values
('lab-h26-meera-1', 'org1', 'p-meera', 'enc-h26-meera-1', 'pr-surgeon', 'X-ray, knee (AP and lateral)', 'xray', 'routine', 'reviewed', 'Grade 3 osteoarthritis, medial compartment, right worse than left', false, '2026-05-20T05:40:00Z', 'pr-surgeon', '2026-05-21T09:00:00Z'),
('lab-h26-meera-2', 'org1', 'p-meera', 'enc-h26-meera-1', 'pr-surgeon', 'Vitamin D and B12', 'blood', 'routine', 'reviewed', 'Vitamin D 14 ng/mL (low), B12 normal', true, '2026-05-20T05:40:00Z', 'pr-surgeon', '2026-05-22T09:00:00Z'),
('lab-h26-meera-3', 'org1', 'p-meera', 'enc-h26-meera-3', 'pr-surgeon', 'Vitamin D and B12', 'blood', 'routine', 'reviewed', 'Vitamin D 31 ng/mL (normal), B12 normal', false, '2026-10-30T05:40:00Z', 'pr-surgeon', '2026-11-01T09:00:00Z'),
('lab-h26-meera-4', 'org1', 'p-meera', 'enc-h26-meera-3', 'pr-surgeon', 'Kidney function (urea, creatinine)', 'blood', 'routine', 'reviewed', 'Creatinine 0.9 mg/dL, urea normal', false, '2026-10-30T05:40:00Z', 'pr-surgeon', '2026-11-01T09:00:00Z'),
('lab-h26-deepak-1', 'org1', 'p-deepak', 'enc-h26-deepak-1', 'pr-surgeon', 'X-ray, knee (AP and lateral)', 'xray', 'routine', 'reviewed', 'Grade 4 osteoarthritis right knee, bone on bone medially', false, '2026-04-10T06:10:00Z', 'pr-surgeon', '2026-04-11T09:00:00Z'),
('lab-h26-deepak-2', 'org1', 'p-deepak', 'enc-h26-deepak-2', 'pr-surgeon', 'HbA1c', 'blood', 'routine', 'reviewed', 'HbA1c 6.4% (borderline)', true, '2026-06-22T06:10:00Z', 'pr-surgeon', '2026-06-23T09:00:00Z'),
('lab-h26-deepak-3', 'org1', 'p-deepak', 'enc-h26-deepak-2', 'pr-surgeon', 'Complete blood count', 'blood', 'routine', 'reviewed', 'Haemoglobin 13.6 g/dL, counts normal', false, '2026-06-22T06:10:00Z', 'pr-surgeon', '2026-06-23T09:00:00Z');

insert into public.vitals (id, org_id, patient_id, taken_at, bp_systolic, bp_diastolic, pulse, spo2, pain, note, recorded_by) values
('vt-h26-meera-1', 'org1', 'p-meera', '2026-05-20T05:30:00Z', 158, 96, 88, 98, 7, 'Clinic', 'Front desk'),
('vt-h26-meera-2', 'org1', 'p-meera', '2026-08-12T05:30:00Z', 150, 94, 84, 98, 5, 'Clinic', 'Front desk'),
('vt-h26-meera-3', 'org1', 'p-meera', '2026-10-30T05:30:00Z', 142, 90, 82, 98, 6, 'Clinic', 'Front desk'),
('vt-h26-deepak-1', 'org1', 'p-deepak', '2026-04-10T06:00:00Z', 136, 86, 78, 97, 8, 'Clinic', 'Front desk'),
('vt-h26-deepak-2', 'org1', 'p-deepak', '2026-10-15T06:00:00Z', 128, 82, 74, 98, 2, 'Clinic', 'Front desk');
