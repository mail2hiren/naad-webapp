# Naad — the road to a complete product

The front desk is now built to the standard the owner set (complete, easy,
better than Practo): Today, calendar, patients and record, walk-in by voice,
follow-ups and calls, enquiries, admissions, tests and reports, billing with
UPI, packages, insurance, day-end cash. Every other person who uses Naad gets
the same treatment, one module at a time, each reviewed with a practising
clinician before it ships. Order is by how often the person uses it and how
much the hospital loses without it.

## 1. Doctor (surgeon) — the consultation, Naad's heart
Today: a queue, ambient recording, a note, a prescription, referral, sign-off.
Complete means:
- **My day:** today's patients from the calendar with token, wait and step;
  "call next"; running late shown to the desk; my week and my follow-ups.
- **Patient summary before the visit:** last visits, problems, allergies,
  medicines, last vitals and results, open referrals — on one screen.
- **Consult:** ambient note (kept as the core), templates per complaint,
  diagnosis with ICD-10 search, examination checklists by body part, orders
  (lab, imaging, procedure) in two taps, **advice in Hindi/Marathi for the
  patient**, follow-up date (feeds the desk's follow-ups), certificate
  (fitness, sick leave), referral letter.
- **Prescription:** drug search with strengths, favourite sets, dose
  calculator, allergy and interaction warnings, repeat last prescription,
  printed and on the patient app.
- **Results inbox:** new results to review, flag, message the patient.
- **Surgery:** OT list, consent, pre-op checklist, operation note.
- **Ward rounds:** my in-patients, round notes, orders, discharge summary.

## 2. Physiotherapist
Today: caseload, plans, sessions, exercise library.
Complete means: assessment forms (ROM, strength, special tests, pain maps),
outcome scores over time (VAS, Oswestry, KOOS…), session notes in one tap
from the plan, home exercise programme with pictures sent to the patient app,
package sessions used/left at every session, progress charts for the patient,
group classes.

## 3. Pharmacy
Today: orders, stock by batch, dispense with bill, sales.
Complete means: purchase orders and supplier returns, goods received against
invoices (batch, expiry, MRP, GST), reorder levels and shortage alerts,
expiry and near-expiry lists, substitutes, counter sale without
prescription (OTC), returns and refunds, GST invoices, Schedule H/H1 register,
daily sales and stock reports.

## 4. Ward and nursing (new role: nurse)
Today: beds, vitals, bed-day charges (done by doctors).
Complete means: a **nurse role**; nursing chart (vitals schedule, intake/
output, medication administration record with due times), care plans, shift
handover, doctor's orders to carry out, alerts on abnormal vitals, discharge
checklist, bed transfers, housekeeping status of beds.

## 5. Lab and imaging (new role: lab technician)
Today: tests ordered by doctors, results entered by the desk.
Complete means: a **lab role**; sample barcode labels, worklist, result
entry with normal ranges and auto-flags, report PDF with signature, report
file upload (needs document storage, proposed 0005), outsourced lab tracking,
test price list and packages (health check-ups).

## 6. Hospital admin and owner
Today: overview, staff, departments, hours, fees, beds, reports, audit,
discharge billing, UPI ID.
Complete means: owner dashboard (revenue, visits, occupancy, doctor-wise,
trends), doctor payouts and revenue share, expenses, GST reports, user roles
and permissions, branches, templates (letterheads, prescription layout),
SMS/WhatsApp templates (sending needs a paid provider), data export and backup
status, DPDP consent records.

## 7. Patient app
Today: home, visits, medicines, bills (pay by UPI), reports, booking, live queue.
Complete means: family members on one login, reminders (medicine, visit,
exercise), home exercises with video, upload own reports, teleconsult
request, feedback after a visit, Hindi/Marathi.

## 8. Platform (DigiYaan)
Hospitals, plans and seats, usage and AI spend, support, onboarding of a new
hospital in a day, separate production database with backups before the first
real patient (paid Supabase plan, about $25/month: owner's decision).

## Cross-cutting, for every module
Hindi and Marathi screens; printing (letterhead, A4/A5, thermal receipts);
works on a phone and a tablet; offline-tolerant front desk; every action in
the audit log; DPDP: consent, access logs, data export on request.

## Suggested order
1. Doctor consultation (most used, Naad's core) — with the owner's daughter's
   colleagues as reviewers for the surgeon view.
2. Physiotherapy (the reviewer's own field).
3. Pharmacy.
4. Ward and nursing (new nurse role).
5. Lab and imaging (new lab role).
6. Admin and owner.
7. Patient app.
8. Platform, then production readiness.
