# The doctor's day: user stories, ambient-first

What "complete" means for a doctor using Naad, written as the day actually
runs. Each story says what the doctor needs, how Naad does it **voice first**
(the doctor talks to the patient; Naad listens, drafts and checks; the doctor
approves), and where we stand.

Status: **Built**, **Partly built**, **Missing**. Paid or registration items
are marked **(owner decision)**. Rules that never change: live microphone
capture is the core; the AI never writes the diagnosis or invents an
examination finding; nothing reaches the record until the doctor approves it;
every drafted item links to the words it came from.

Related: `docs/specs/ambient-first.md` (the engine and phases),
`docs/specs/roadmap-final-product.md` (every role).

---

## 1. Before clinic

| # | As a doctor I want… | Ambient-first behaviour | Status |
|---|---|---|---|
| 1.1 | to see today at a glance: who is with me, who waits, who is still to come, whether I am running late | **My day**, live from the front desk's calendar | Built |
| 1.2 | my results to review, my follow-ups due, my ward patients | Tabs in My day | Built |
| 1.3 | a 30-second spoken or written **day brief**: "12 booked, 3 new, 2 results abnormal, Mr Iyer's sugar was high" | Generated from the day's data; read aloud on request | Missing |
| 1.4 | to tell the desk I am late without a phone call | "Running late 20 minutes" by voice or one tap; the desk and waiting patients see it | Partly built (shown, not set by the doctor) |

## 2. Before each patient (the 10 seconds at the door)

| # | As a doctor I want… | Ambient-first behaviour | Status |
|---|---|---|---|
| 2.1 | allergies, problems, medicines, last visit, last vitals, results, what is pending | **Before you start** card on the chart | Built |
| 2.2 | a **pre-visit brief** in two lines: "Knee OA, on metformin, last visit 3 weeks ago, X-ray done, was asked to lose weight" | Drawn only from the patient's own record (patient memory), each line linked to its source | Built (v0.17.0) |
| 2.3 | the patient's **history over time**: every visit, diagnosis, medicine started and stopped, results trend (sugar, BP, weight, pain score) | A timeline and small trend charts; "what changed since last time" | Built (v0.17.0) |
| 2.4 | to **ask the chart**: "When did we start pantoprazole?" "Last HbA1c?" | Spoken or typed question; answer cites the visit or report | Built, typed (v0.17.0); voice to follow |
| 2.5 | the questions this case needs (the Whisperer) | Case-specific prompts when the chart opens | Built |

## 3. During the consultation

| # | As a doctor I want… | Ambient-first behaviour | Status |
|---|---|---|---|
| 3.1 | to just talk to the patient, in Hindi, Marathi, English or a mix | Live listening; words on screen as spoken; screen stays awake | Built (v0.15.0) |
| 3.2 | patient consent to recording, kept with the visit | Spoken consent ("Haan, theek hai") captured as the first turn | Partly built (doctor starts after asking) |
| 3.3 | to be reminded of what I have not asked | Whisperer ticks itself with the patient's words; at Stop, "Not asked yet" with Continue recording | Built (v0.15.0) |
| 3.4 | examination findings I say aloud recorded, never invented | Exam facts only from the doctor's own words | Built |
| 3.5 | to give **voice commands** without touching the screen: "order knee X-ray", "follow-up in two weeks", "add Etoricoxib 90 at night for five days", "pause" | Commands recognised in the conversation and turned into drafts | Partly built (said orders and medicines become drafts; no "pause" or "next patient" yet) |
| 3.6 | specialty templates (knee, back, shoulder, fever, ANC, child) | The note's sections and the Whisperer's questions follow the complaint; specialty packs | Partly built (per specialty, not per complaint) |
| 3.7 | body-part examination checklists | Shown by complaint; ticked when said | Partly built (joint log for orthopaedics) |

## 4. Closing the visit: "Approve visit"

The heart of ambient-first. Everything the doctor said becomes **drafts**,
each with the words it came from, approved in one tap each or all at once.

| # | As a doctor I want… | Ambient-first behaviour | Status |
|---|---|---|---|
| 4.1 | the clinical note drafted | History, examination (only what I said), plan; facts with evidence | Built |
| 4.2 | nothing said left out | Left-out check stops sign-off for allergy, danger sign, medicine, order | Built |
| 4.3 | the **prescription drafted from what I said** ("Etoricoxib 90 ek goli raat ko paanch din") with strength, schedule, duration and food timing, checked for allergy and interactions | Rx draft from prescription facts, matched to the formulary, warnings shown, approve to add | Built (v0.16.0) |
| 4.4 | **tests ordered from what I said** ("Knee ka X-ray karwa lijiye") | Order draft matched to the test list, approve to order | Built (v0.16.0) |
| 4.5 | **follow-up set from what I said** ("Do hafte baad aaiye") | Follow-up draft with the date worked out, approve to send to the desk's follow-up list | Built (v0.16.0) |
| 4.6 | **advice from what I said** ("Ice lagaiye din mein teen baar") in the patient's language | Advice draft added to the patient's advice | Built (v0.16.0) |
| 4.7 | the diagnosis | The doctor chooses (ICD-10 search); the AI never writes it, may suggest codes for the complaint | Built (choose); suggestion Missing |
| 4.8 | certificates (rest, fitness) | Drafted when said ("paanch din aaram"); doctor approves | Partly built (by hand) |
| 4.9 | a referral letter | Drafted from the visit when I say "refer to…" | Partly built (routing, no letter) |
| 4.10 | one signature for everything | Sign and finish: note, prescription to pharmacy, visit to billing | Built |

## 5. After the visit

| # | As a doctor I want… | Ambient-first behaviour | Status |
|---|---|---|---|
| 5.1 | the patient to get a **visit summary in their language**: what I found, medicines with timings, tests, advice, next visit | In the patient app now; WhatsApp later **(owner decision: WhatsApp Business)** | Partly built (advice and medicines in the app) |
| 5.2 | a printed prescription in the NMC format with my registration number | Print sheet | Partly built (certificate print; Rx print to check) |
| 5.3 | the bill to reach the desk without me | Signing marks the visit seen; desk bills it | Built |

## 6. Between visits

| # | As a doctor I want… | Ambient-first behaviour | Status |
|---|---|---|---|
| 6.1 | to review new results, flag abnormal ones, ask the patient to come in | Results to review in My day | Built |
| 6.2 | to message a patient ("your X-ray is fine, continue the medicine") | Spoken reply becomes a message in the patient app | Missing |
| 6.3 | patients who missed follow-up to be chased | Desk follow-up list | Built (desk side) |
| 6.4 | teleconsultation | Video visit with the same listening and drafts **(owner decision: video service)** | Missing |

## 7. Ward and surgery (surgeons)

| # | As a doctor I want… | Ambient-first behaviour | Status |
|---|---|---|---|
| 7.1 | my in-patients | Ward tab in My day | Built |
| 7.2 | a **round note per bed** by talking at the bedside, with orders | Same engine, stage "ward" | Missing |
| 7.3 | discharge summary drafted from the stay | Admission, notes, operation, medicines on discharge, advice, follow-up | Missing |
| 7.4 | OT list, consent, pre-op checklist, operation note spoken and timed (WHO checklist) | Stage "operation" | Missing |

## 8. Over time

| # | As a doctor I want… | Ambient-first behaviour | Status |
|---|---|---|---|
| 8.1 | Naad to learn my style: my usual medicines, order sets, wording | Learned from my edits and approvals | Missing |
| 8.2 | my numbers: patients seen, waiting time, follow-up return rate | My stats | Missing |
| 8.3 | patients' records shared with consent via ABHA | **(owner decision: ABDM registration)** | Missing |

---

## Build order for the doctor (Phase B)

1. **Approve visit drafts** (4.3–4.6): prescription, tests, follow-up and
   advice drafted from what was said, each with its evidence, approved in one
   tap. *Built in v0.16.0.*
2. **Patient history and memory** (2.2–2.4): timeline, trends, "what
   changed since last time", pre-visit brief, Ask the chart. *Built in v0.17.0.*
3. **Voice commands and certificates/referral letters** (3.5, 4.8, 4.9).
4. **Visit summary for the patient** in their language (5.1, 5.2).
5. **Ward round notes and discharge summary** (7.2, 7.3), then surgery (7.4).
6. **Day brief, my stats, learning my style** (1.3, 8.1, 8.2).
