# End-to-end user scenarios, every role

How each person in a hospital uses Naad in a day, written as scenarios we can
walk by hand and run as automated tests. Each scenario says where it is
covered: an automated test (`e2e/…`), checked by hand in the demo (walked
2026-12-02), or a **gap**.

Status: **OK** works and is tested · **Hand** works, checked by hand only ·
**Gap** missing or wrong (see the gap list at the end).

Demo logins (mock mode only): staff `sunita|sagar|jayani|namrata|vikram|raj@digiyaan.demo`,
patients `ramesh|deepak|kavita@digiyaan.demo`, password `pass1234`.

---

## A. Whole-hospital journeys (several roles, one patient)

| # | Journey | Steps | Status |
|---|---|---|---|
| J1 | **Walk-in OPD visit, start to home** | Desk registers a walk-in by voice → doctor calls them in → records the visit → reviews facts → **Approve visit** (medicine, test, follow-up, advice) → signs → pharmacy prepares and dispenses → desk bills the visit and takes UPI | OK: `e2e/journeys.spec.ts` (new), `pipeline.spec.ts` |
| J2 | **Physiotherapy course** | Doctor refers to physio → physio accepts the referral and plans 8 sessions with goals → builds the home programme → records a session (pain, range of motion, exercises) → patient sees exercises and progress in the app → desk books the next session on a package | OK: `e2e/journeys.spec.ts` (new), `physio.spec.ts`, `front-desk-modules.spec.ts` |
| J3 | **Patient books from the app** | Patient picks a doctor's real free time → request lands on the desk calendar → desk confirms and checks in → patient sees their token and how many are ahead → doctor calls them in | OK: `patient-app-phase6.spec.ts`, `doctor-day.spec.ts` |
| J4 | **Inpatient stay** | Desk admits with a deposit → ward records vitals (warnings) → doctor rounds → stage moves to discharge → admin settles the bill → bed is freed | OK: `front-desk-modules.spec.ts`, `pharmacy-ward-phase5b.spec.ts`, `ward-discharge.spec.ts` |
| J5 | **Reports both ways** | Patient sends a report photo → desk files it → doctor opens it and records the result → result shows in History and the patient's app → desk shares a discharge summary with the patient | OK: `documents.spec.ts` |
| J6 | **New hospital goes live** | Super admin adds a hospital and its admin → admin adds staff, departments, hours, fees and beds → staff set their own passwords → desk books the first patient | OK: `platform-admin.spec.ts`, `admin-phase5.spec.ts` |

## B. Front desk (receptionist)

| # | Scenario | Status |
|---|---|---|
| R1 | Open the day: today's patients with tokens and waits; check in from the list | OK `reception-calendar`, `book-and-upi` |
| R2 | Book from the patient list seeing the doctor's week; move, cancel, no-show | OK `book-and-upi`, `reception-calendar` |
| R3 | Walk-in registration by voice; reports dropped or photographed | OK `reception-intake`, `documents` |
| R4 | Bill a visit, part-pay, UPI QR, receipt; day-end cash with refunds | OK `book-and-upi`, `front-desk-modules` |
| R5 | Follow-up calls, enquiries, insurance claims, packages, tests desk | OK `front-desk-modules` |
| R6 | "From patients" inbox: file reports patients sent | OK `documents` |
| R7 | Waiting-room token screen | Hand |

## C. Doctor (surgeon)

| # | Scenario | Status |
|---|---|---|
| D1 | My day: with me, waiting (tokens), call next, running late, my week | OK `doctor-day` |
| D2 | Before you start: two-line brief, allergies, last visit, results | OK `patient-history`, `doctor-day` |
| D3 | Live consult: words on screen, Whisperer ticks itself, Not asked yet, Continue recording | OK `live-consult` (demo); live connection Hand (owner to test) |
| D4 | Facts with evidence; invented facts set aside; contradictions with the record | OK `facts-review` |
| D5 | Approve visit: prescription, test, follow-up, advice drafts | OK `approve-visit` |
| D6 | Left-out check stops sign-off | OK `facts-review` |
| D7 | History: since last visit, Ask the chart, medicines over time, trends | OK `patient-history` |
| D8 | Diagnosis (ICD-10), orders, certificates, referral to a colleague | OK `doctor-day`, `doctor-module2` |
| D9 | Ward patients and rounds | Hand; round note by voice is a **gap** (G7) |

## D. Physiotherapist

| # | Scenario | Status |
|---|---|---|
| P1 | Today's patients with tokens, call next | Hand |
| P2 | Caseload: active plans, sessions done, pain trend, review dates, new referrals | OK `physio` |
| P3 | Accept a referral and start a plan with goals | OK `physio` |
| P4 | Record a session: pain, range of motion, strength, exercises, progress note | OK `physio` (in the chart, saved to the plan; typed on the plan) |
| P5 | Home programme from the exercise library; patient sees it in the app | OK `physio` |
| P6 | Chart shows the patient's therapy so far, not "first visit" | **Fixed in this release** (was G1) |
| P7 | No prescription tab: physiotherapists do not prescribe medicines | **Fixed in this release** (was G2) |
| P8 | Demo session plays a physiotherapy conversation, not a doctor's | **Fixed in this release** (was G3) |
| P9 | One place to record a session, ambient-first, saved to the plan | **Fixed in 0.20.0** (was G4): `physio`, `journeys` J2 |
| P10 | Outcome measures (Oswestry, KOOS, neck and shoulder scores) | **Gap** (G5) |

## E. Pharmacist

| # | Scenario | Status |
|---|---|---|
| F1 | Orders: pending → preparing → ready → dispensed, with timers | OK `pharmacy-ward-module34`, `pharmacy-ward-phase5b` |
| F2 | Dispense earliest expiry first; short stock shown; sale billed | OK `pharmacy-ward-phase5b` |
| F3 | Stock: reorder and expiry filters, write off, receive stock | OK `pharmacy-ward-phase5b` |
| F4 | Substitution needing the doctor's clearance is approved by the doctor | **Gap** (G6): today the pharmacist presses "Substitution approved" herself |

## F. Ward (doctors and admin today; no nurse role yet)

| # | Scenario | Status |
|---|---|---|
| W1 | Bed board, admit, move bed | OK `pharmacy-ward-phase5b` |
| W2 | Vitals with warnings and trends | OK `pharmacy-ward-phase5b` |
| W3 | Stage of care and discharge clearance | OK `ward-discharge` |
| W4 | Nurse role: bedside charting by voice, medicines given, handover | **Gap** (G8) |

## G. Hospital admin

| # | Scenario | Status |
|---|---|---|
| A1 | Overview: visits, money, beds, pharmacy, seats | OK `admin-phase5` |
| A2 | Staff, departments, working hours, fees, wards and beds | OK `admin-phase5`, `platform-admin` |
| A3 | Reports with CSV; audit log with chain check | OK `admin-phase5` |
| A4 | Discharge billing settles the balance | OK `ward-discharge` |
| A5 | UPI ID for the hospital | OK `book-and-upi` |
| A6 | A spoken or written daily brief for the owner | **Gap** (G9) |

## H. Patient (app)

| # | Scenario | Status |
|---|---|---|
| T1 | Sign in; home shows what needs attention | OK `patient-app-phase6` |
| T2 | Book, cancel; see token and queue live | OK `patient-app-phase6` |
| T3 | Medicines ready to collect; bills and UPI; receipts | OK `patient-app-phase6`, `book-and-upi` |
| T4 | Results the doctor reviewed; documents shared; send a report | OK `patient-app-phase6`, `documents` |
| T5 | Exercises and progress (physio) | OK `physio` |
| T6 | Visit summary in the patient's language | Partly: advice only (G10) |

## I. DigiYaan super admin

| # | Scenario | Status |
|---|---|---|
| S1 | Add a hospital, its departments and staff; invitations and password set-up | OK `platform-admin` |
| S2 | A hospital admin manages only their own hospital | OK `platform-admin` |

---

## Gaps, by priority

1. ~~**G4 Physio records in two places.**~~ **Fixed in 0.20.0.** The chart had the live engine but saved no therapy session; the plan saved sessions with an older recorder. Now the chart shows the plan's session card, filled from what was said (pain, range of motion, strength, function, exercises, home-programme changes), and signing saves it to the plan. "Start session" on the plan opens the chart.
2. **G6 Substitution clearance.** A substitution that needs the doctor's clearance should go to the doctor (My day) to approve, not be cleared by the pharmacist.
3. **G5 Physio outcome measures.** Oswestry, KOOS, neck and shoulder scores, asked conversationally and scored automatically, with trends.
4. **G7 Ward round note by voice**, per bed, with orders.
5. **G8 Nurse role**: bedside charting by voice, medicines given, handover.
6. **G10 Visit summary for the patient** in their language (medicines, tests, advice, next visit).
7. **G9 Owner's daily brief.**
8. **Signing a visit with no medicines sent an empty order to the pharmacy** and marked the patient "at pharmacy" (any doctor or physio visit without a prescription). **Fixed in this release**: only visits with medicines go to the pharmacy; the patient is marked done.
9. Demo data: a patient shown as both "in consultation" and "waiting" on the physio's day (Kavita) — the appointment and the patient's step disagreed in the demo seed. **Fixed in this release** (her record now says waiting, like her appointment).
