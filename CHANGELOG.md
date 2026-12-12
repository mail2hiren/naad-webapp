# Changelog

All notable changes to Naad. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [SemVer](https://semver.org/) and each release is tagged `vX.Y.Z`.

## [Unreleased]

## [0.28.0] - 2026-12-12

Patients have an Exercises tab with what their care team asked them to do and how they are improving.

### Added
- Patient app: an Exercises tab (between Visits and Medicines). It shows the home exercises from the physiotherapist's plan (the active plan, or the last finished one marked as finished), the exercises the doctor wrote in the latest signed visit, and an improvement graph of pain after each therapy session with one plain sentence ("Your pain has come down from 7 to 3 out of 10 over 5 sessions") and what the physio noted at the latest session (movement range, strength, getting around).
- Home: a short exercises card with the same sentence that opens the Exercises tab. It replaces the home exercises and progress cards, which now live on the Exercises tab.
- Read only: uses data the app already stores. No database change.

## [0.27.0] - 2026-12-12

DigiYaan super admins can set a patient's app password by hand, for patients who can't get the reset email.

### Added
- Super admin console, hospital page: "Patient app logins" lists the patients who have a patient app login, with their email. Set password opens a box where the super admin types a new password (at least 8 characters) and saves it; it works from the patient's next sign-in.
- `platform-admin` actions `list_patient_logins` and `set_patient_password`, for super admins only (hospital admins and other staff get 403). The password is used exactly as typed and is never stored, returned or written to the audit log; the audit log records who set a password for which patient. Needs the `platform-admin` function redeployed.

## [0.26.0] - 2026-12-12

Patients can find their sign-in from the main sign-in screen.

### Added
- The sign-in screen's role list has Patient. Choosing it opens the patient app's sign-in, with the email already typed. The screen also says patients can open the patient app. (The patient app was only at /patient, and nothing on the sign-in screen pointed to it.)
- The patient sign-in has "Forgot password?" (the reset link opens the patient app) and a link back to staff sign-in.

### Changed
- The sign-in screen is titled "Sign in" rather than "Staff sign-in".

## [0.25.0] - 2026-12-12

The real app now runs a visit the way the demo video does: a fresh visit each time, then a step-by-step review on the phone.

### Added
- Phones: after Stop, a bar at the bottom walks the doctor through the review one step at a time: Not asked yet, Check the facts, Approve the drafts, Read the note, Sign and finish. Back and Next scroll to each part. While Naad is still writing up the conversation or finding the facts, the bar says so instead of leaving the screen quiet.
- Medicine drafts say what the doctor did not say aloud ("Not said: dose, when to take it, how many days"), so it can be added in the Prescription tab after approving.

### Fixed
- Starting dictation for a patient whose open visit was from an earlier day reopened that old visit, with its old note (all of today's tests landed in a visit from 27 August). Now an open visit from an earlier day is left as it was, a note says it was never signed, and dictation opens a new visit for today. Ward patients keep their running visit. No database change.

## [0.24.0] - 2026-12-12

The Clinical Whisperer is on the doctor's phone screen while recording, one whole question at a time, and its questions come from the AI again.

### Added
- Phones: while recording, a Whisperer card sits right under "What Naad is hearing". It shows one whole question to ask ("Ask next"), then the checks ("Check next"). Once the question is heard as asked, or the doctor taps Asked, the next one comes up. Later puts one at the back. It shows the last answer heard and "2 of 5 covered", and See all lists every item with the patient's answers. (The full Whisperer card was below every tab on a phone, and the bottom strip cut the question short.)

### Changed
- The Whisperer's items are whole sentences the doctor can use as written: questions to say to the patient ("Does the pain travel down into your leg?") and checks that start with a verb ("Check the joint space and alignment on the X-ray."). This covers the standard lists and the AI's instructions in `clinical-whisperer`.
- The phone strip at the bottom shows the whole next question, counts a question heard as asked, and keeps clear of the iPhone home bar.

### Fixed
- `clinical-whisperer` asked Anthropic for a model name that does not exist (`claude-haiku-5`, HTTP 404), so every visit fell back to the standard list. It now uses `claude-haiku-5-5`, as `live-listen` does, and falls back to it if the optional `ANTHROPIC_MODEL` secret names a model that 404s. Needs the `clinical-whisperer` function redeployed.

### Tests
- `e2e/live-consult.spec.ts`: on a phone, the card shows the next whole question, moves on when it is asked, Later puts it at the back, See all shows the heard answers, and it goes away at Stop.
- `tests/functions/clinical-whisperer.test.ts`: the default model, and the one retry when a configured model 404s.

## [0.23.0] - 2026-12-12

Reception sees the conversation live during a walk-in.

### Added
- The receptionist's walk-in screen shows "What Naad is hearing" while Ambient AI Registration records: the same live stream the doctor sees, on the recorder's microphone, in the iPhone-safe PCM format. The intake is still made from the full recording at stop.
- Pause Intake also pauses live listening: no audio is sent while paused, and the stream is held open with KeepAlive so Resume carries on without a new pass.

### Tests
- `e2e/real-ambient-live.spec.ts`: a reception walk-in gets a reception pass for the new walk-in, shows words with who said them, sends no audio while paused, resumes on the same stream, and closes it on stop.

## [0.22.3] - 2026-12-12

Live listening works on iPhones, and survives a dropped connection.

### Fixed
- **No live words on iPhones.** Live listening sent the speech service short pieces of the iPhone's own recording format (MP4/AAC), which a live stream cannot decode, so nothing ever came back. It now sends raw 16 kHz, 16-bit mono audio (`src/lib/pcmStream.ts`, Web Audio with an AudioWorklet, older browsers fall back to a ScriptProcessor) and names that format in the stream's address. Same on every browser; about 32 kB of audio a second. The full recording for the final note is unchanged.
- **A dropped connection ended live listening for the rest of the visit.** It is now reopened with a fresh pass, up to 5 times per recording, while the recording carries on. The words already shown stay.
- iPhones sometimes start audio paused; the next tap on the page now resumes it.

### Note
- Live listening also needs the speech key in the Supabase secret `DEEPGRAM_API_KEY` to have Deepgram's **Member** role: the short pass the browser uses is refused (HTTP 403) for a key without it. Recorded transcription works with either. This is a setting, not code.

### Tests
- `e2e/real-ambient-live.spec.ts`: fake microphone to a stubbed live service; checks the format in the address, that audio flows, that words reach the screen, a reconnect after a drop, a clean stop, and the message when the pass is refused.
- `tests/lib/pcmStream.test.ts`: rate conversion (48 and 44.1 kHz to 16 kHz), 16-bit conversion, fixed-size chunks, the stream address.

## [0.22.1] - 2026-12-07

The brochure stays still while it is read and scrolled.

### Fixed
- **Brochure jumping on phones** (`/brochure/`, most visible at `#demo`): the hero's live "Listening" caption grew and shrank between one and three lines as it typed, moving the whole page below it every few seconds (iPhones have no scroll anchoring to hide this). The caption now keeps the height of its longest sentence.
- **Patient-journey box** changed height every 1.5 s as its stops rotated; all stops now share one box of fixed height. The tour advances every 5 s, only while on screen, and stops once a stop is tapped.
- Sections fade in on scroll without sliding.

## [0.22.0] - 2026-12-06

A 7-minute demo film, on the website.

### Added
- **Naad demo film** (`public/video/naad-demo.mp4`, 7:10, 1080p, subtitles burned in): one morning in the demo hospital, recorded from the real app.
  - The front desk registers a walk-in in Hindi; the doctor's live Hindi-English consultation, each line voiced as it appears; the Whisperer; facts with their evidence; the invented fever set aside; drafts approved; sign-off stopped for the missed penicillin allergy.
  - Patient memory; pharmacy; UPI billing; a full physiotherapy session; then the patient sees his new home exercises on his phone.
  - Closes with a section for doctors with their own clinic, the safety promises and the founding-partner pilot.
  - American narrator and Hindi conversation voices (Kokoro, open source), music synthesised in code. The end card says the patients are fictional and the voices AI-generated.
- **Where to watch:**
  - a "Demo film" section on the brochure (`/brochure/#demo`), linked from its hero and its menu;
  - a shareable page, `/demo/`, with link previews for WhatsApp and LinkedIn;
  - "Watch the 7-minute demo film" on the staff sign-in page.
- **How it is made** (`marketing/demo-video/`, see its README):
  - `script.json` holds every line;
  - `record.mjs` drives the mock app and records it frame by frame, pacing the demo's conversation to the voices;
  - `build.mjs` assembles the film: camera moves, subtitle band, voice and music mix.
  - Re-render after any app or script change; $0, everything runs locally.
- Demo data: Rohan Joshi has a patient login (`rohan@digiyaan.demo`, mock mode only).

## [0.21.0] - 2026-12-03

History reads like a clinical history, not a paragraph.

### Added
- **The note's History is shown the way clinicians read a history** (`src/components/doctor/HistoryFlow.tsx`, rules in `src/lib/historyView.ts`):
  - **warnings first:** allergies and red flags in red;
  - **the complaint** in one line;
  - **the story** as a connected flow, in the order a pain history is taken, each step tagged: site, onset, character, radiation, associated, timing, worse with, better with, severity;
  - **Denies** on one line;
  - **Medicines**;
  - **Background:** past, family, social, vitals.

  Each point shows the patient's words when it came from the conversation. Tap a point to change it, type a new point to add it, or use "Edit as text" for the whole text. The text is still what is saved, so typed notes, facts added from the conversation and the AI's draft all read this way.
- Past visits on the chart show their history the same way, read-only.

### Changed
- "Add to note" no longer repeats a point the history already says (for example, from the AI's draft). Allergies, red flags, medicines and denials always get their own line. Past illnesses are written as "Past history: …".
- Demo: the knee draft now matches the knee conversation (2 months, no fall). Before, it said 3 weeks after a fall, and Neha's draft followed her front-desk complaint (palpitations).

## [0.20.1] - 2026-12-02

Long notes stay compact but are easy to read and edit.

### Changed
- **Text boxes grow with short text, up to about 12 lines, then scroll inside.** Short notes never scroll. Long ones scroll in a comfortably sized box with a visible, easy-to-grab scrollbar, and scrolling inside never drags the page. Browsers without the CSS for growing get the same from `src/lib/autoGrow.ts`.
- **Long notes show there is more** (`src/components/NoteBox.tsx`: clinical note History and Plan, the physio's progress note and function field, therapy plan goals):
  - a fade at the bottom and "↓ N more lines · Show all", which opens the whole note in place ("Show less" folds it back);
  - **"Open large"**, which edits the note full screen with large text, then Done.
- **Bullet points wrap** instead of cutting long findings off, and **Enter starts the next point**.
- **The chart's note lays out by the space it has, not the screen width.** In a narrow column, History and Examination stack instead of reading three words to a line. Medicine and exercise rows use their table layout only when wide enough.
- The physio session card's range of motion, strength and tolerance fields, and the rehab progression notes, wrap.

## [0.20.0] - 2026-12-02

One place for a physiotherapy session, ambient-first (gap G4 in `docs/specs/e2e-scenarios.md`).

### Added
- **Session record in the physio's chart.** When the patient has an active therapy plan, the chart shows "Session N of M" with:
  - pain, range of motion, strength, function and tolerance, filled from what was said, each with the words it came from;
  - exercises done today, ticked from the ones named during the session;
  - home-programme changes the physio told the patient ("Update: Heel slides 3 × 10, daily", "Add: Single-leg balance"), each one tickable;
  - a short progress note.
  Every field stays editable. Typing everything by hand works on the same card.
- **Signing saves the session to the therapy plan** and applies the ticked home-programme changes, which the patient sees in their app. A session filled from the conversation is marked "drafted by Naad, approved by the physio".
- **"Start session" on a therapy plan** opens that patient's chart, ready to record (`/doctor?patient=<id>`).
- `src/lib/therapySession.ts`: the rules (no AI call), tested in `tests/lib/therapySession.test.ts`.

### Changed
- The plan page no longer has its own older recorder; recording happens in the chart, with the live transcript, the Whisperer and the facts with evidence. "Add a session by hand" stays on the plan for sessions without a recording or from paper.
- A physio visit for a patient with no active therapy plan says so, with a link to start one.

## [0.19.0] - 2026-12-02

End-to-end scenarios for every role, walked by hand and automated, with what they found fixed.

### Added
- `docs/specs/e2e-scenarios.md`: how each person uses Naad in a day, written as scenarios. It covers six whole-hospital journeys plus scenarios for the front desk, doctor, physiotherapist, pharmacist, ward, admin, patient and super admin. Each is marked tested, checked by hand, or a gap, and the gaps are listed by priority.
- `e2e/journeys.spec.ts`, whole-hospital journeys in one page across role switches:
  - **J1:** the doctor calls in, listens, approves the visit (the allergy stop works), signs; the pharmacy prepares and dispenses; the desk bills by UPI with a receipt.
  - **J2:** the physio accepts a referral and plans; a home exercise is added; a live physio session runs with no prescription and a 3-day follow-up; nothing empty reaches the pharmacy; the patient sees the new exercise.

### Fixed
- **Physiotherapists no longer get a Prescription tab or medicine drafts** (physiotherapists do not prescribe), and sign-off no longer mentions the pharmacy for them.
- **A visit with no medicines no longer sends an empty order to the pharmacy**, for doctors and physios alike. The patient is marked done instead of "at pharmacy".
- **A therapy patient is no longer shown as a "first visit".** "Before you start" counts therapy sessions and shows the last session (date, pain, range of motion). The two-line brief summarises the sessions so far and the pain trend.
- Demo: the physiotherapist's recorded session plays a physiotherapy conversation (Rohan's ACL rehab: pain 4/10, flexion 115°, quadriceps 4/5, home exercises, next session in 3 days) instead of the knee doctor's consult. The Whisperer ticks the physio questions from it.
- Demo: Kavita was both "in consultation" and "waiting" on the physio's day; her record now says waiting, matching her checked-in appointment.

## [0.18.1] - 2026-11-30

### Changed
- **E-brochure rebuilt** (`public/brochure/`, https://naad.digiyaan.com/brochure/), more dramatic and ambient-first:
  - a full-height opening ("Talk to your patient. Naad does the rest.") with a live caption typing a Hinglish consultation over the sound wave;
  - the problem in one line;
  - **one consultation in five acts**, each playing as it scrolls into view: live listening, facts with their evidence, the Whisperer ticking itself, the stop before sign-off when an allergy is missing, and Approve visit ending in "Signed";
  - **"Nobody mentioned a fever. So Naad will not write one."**, with the word struck through as you scroll;
  - **patient memory**: the two-line brief, Ask the chart with its source, a BP trend;
  - the doctors/owners switch, the patient's path through the hospital (now with reports sent from the app), safety and the founding-partner pilot.
- **Honesty fix:** "Data kept in India" is now "Records stored in India", with a note that speech and AI processing use specialist providers.
- New test `e2e/brochure.spec.ts`: the page loads and passes WCAG 2.1 AA, with motion and with reduced motion.

## [0.18.0] - 2026-11-30

Documents both ways: real files, sent by patients and by the hospital. No AI reads documents: the doctor reads them and decides what goes in the record.

### Added
- **Patient app, "Send a report to the hospital":** take a photo or choose photos or PDFs (up to 10 MB each), add a note ("MRI from last month"), send. It shows as "With the front desk" until filed. The patient opens documents the hospital shared with them and the ones they sent.
- **Front desk, "From patients" inbox** (top of Patients, live): open the report, check it is the right patient, pick the kind, add a note for the doctor, **File into record**.
- **Front desk, patient record → Tests & documents:** every document opens; **Take a photo** or **Choose photos or PDF** to add one; each hospital document is **Staff only** until someone taps **Show to patient** (and can be hidden again). The walk-in desk's drop zone now uploads the real file (the old "+ X-Ray / + MRI / + Blood Report" placeholders are gone).
- **Doctor's chart:** documents update live, marked "From patient"; tapping one opens the real file. **Add a result from this document** (surgeons): the doctor types the test and the result as written; it is saved as a reviewed result, linked to the document and marked as entered by the doctor, and shows at once in History, trends, Ask the chart and the patient's app.
- Every add, file, share and result-from-document is written to the audit log.

### Changed
- Migration `20261129182410_documents_both_ways` (0027), applied with the owner's go: documents record who sent them (staff or patient), whether they are filed, and whether the patient can see them; a patient can send only into their own record and folder; staff only into their own hospital's; a document's file and whose record it is cannot be changed afterwards; patients open only files shared with them or sent by them; photos and PDFs only, 10 MB each. Replaces proposal 0005.
- Until this release is live, the old desk "attach" could not save (its placeholder paths are refused by the new rules).

## [0.17.0] - 2026-11-29

Doctor complete, part 2: **patient history and memory** (`docs/specs/doctor-stories.md` §2). No database change, no AI cost.

### Added
- **History** tab on the doctor's chart:
  - **In two lines:** problems and current medicines, when last seen, and the two most important changes.
  - **Since the last visit:** results that came back (with the previous value), medicines started or stopped last time, results still awaited, and which way BP and weight moved. Every line names its source.
  - **Ask the chart:** plain questions in English or Hinglish ("When did we start Aceclofenac?", "etoricoxib kab band kiya?", "last vitamin D?", "BP trend", "allergies?"), answered only from this patient's record with the source; anything else searches the record, and if it is not there Naad says so.
  - **Medicines over time:** each medicine with when it started, when it was last given, how often prescribed, and whether it is current or stopped.
  - **Trends:** blood pressure, pulse, weight, pain and any repeated test (e.g. vitamin D 14 → 31), one reading per day.
  - **Every visit and result**, newest first.
- **Before you start** now opens with the same two-line brief.
- Demo: Meera Nair has six months of history (three visits, a medicine switch, vitamin D replaced, BP treated, an X-ray).

### Changed
- Data change `20261129172901_demo_patient_history` (0026), applied with the owner's go: on the live demo hospital, Meera Nair gets three earlier visits (May, Aug, Oct 2026) with the medicine switch, vitamin D and BP history, and Deepak Rane two visits before his knee replacement and a review after it, with his X-ray, HbA1c and blood count (also visible in his patient app). Rows only added; every id contains "h26" so they can be removed.

### Not yet
- Asking the chart by voice: it will use Naad's own speech service (the browser's built-in voice typing sends audio to Google, so it is not used for patient questions).

## [0.16.0] - 2026-11-29

Doctor complete, part 1: **Approve visit** (`docs/specs/doctor-stories.md` §4). No database change, no new function.

### Added
- **Ready to approve:** after a recording, what the doctor *said* becomes drafts, each showing the words it came from ("You said: …"):
  - **prescription lines**: medicine matched to the hospital's list, strength, schedule (1-0-1), days and food timing worked out from English or Hindi ("raat ko", "paanch din", "khali pet"), with allergy and interaction warnings; a medicine not in the list is flagged to check;
  - **tests**: matched to the test list (a shoulder X-ray is never taken for a knee X-ray);
  - **follow-up**: the date worked out ("do hafte baad" → in 14 days), sent to the desk's follow-up list;
  - **advice** for the patient.
  - **Approve** or **Not now** on each, or **Approve all**. Only facts verified against the words and spoken by the clinician are used; rejected facts never become drafts. Every approval and dismissal is written to the audit log.
- `docs/specs/doctor-stories.md`: the doctor's day as user stories (before clinic, at the door, during, closing the visit, after, between visits, ward and surgery, over time), each marked built, partly built or missing, with the build order. The ambient-first design (`docs/specs/ambient-first.md`) records Phase A's status and links to it.

### Changed
- An approved or deliberately dismissed draft no longer counts as "left out" at sign-off.
- The test list lives in `src/lib/tests.ts`, shared by Diagnosis & orders and the drafts.

## [0.15.0] - 2026-11-29

Live consult (ambient-first, Phase A). The `live-listen` function was deployed on 2026-11-29 with the owner's go; if live listening cannot connect, recording works exactly as before and the live view says it is not available.

### Added
- **Live listening:** while recording, the conversation appears on screen as it is spoken ("You" and "Patient"), marked provisional. The phone shares one microphone between the recording and the live stream, and the screen is kept awake while recording. The final note and facts are still made from the full recording when the doctor stops, so a network drop loses nothing.
- **The Whisperer ticks itself:** a planned question is ticked as soon as it is asked and answered, with the patient's answer and exact words under it ("Heard: yes, about 30 minutes · …"). An answer counts only if those words are really in a patient's turn. The doctor can still tick by hand (asked before recording).
- **On phones:** the Whisperer is one quiet line at the bottom while recording ("2 of 3 asked · Next: …"); tap it for the list with the answers heard.
- **Not asked yet:** at Stop, only the questions not yet answered are listed, with **Continue recording** (same visit: the note, the facts and the questions carry on) or **Not needed**.
- Edge function `live-listen`: a 60-second Deepgram pass for the browser (the key never leaves the server), the live question check on Claude Haiku 5.5 (fast, low cost), and the live minutes logged against the hospital's AI budget. Same sign-in, role, hospital and budget gates as the other AI functions.
- The demo visit now includes two Whisperer questions (morning stiffness, locking) and leaves one unasked, so the demo shows ticking and the Not-asked card.

### Changed
- A continued recording adds to the note (history, assessment, plan) instead of replacing it; the facts list grows instead of starting over.

### Cost
- Live listening adds about 1¢ per minute for live speech-to-text with speaker labels (Deepgram streaming list price, promo) and well under 1¢ per check for the question ticks; the full-recording transcription and final facts are unchanged.

## [0.14.1] - 2026-11-29

### Added
- **"A new version of Naad is ready — Refresh"**: a tab left open across a release now says so, instead of quietly running the old screens (found when v0.14.0 did not show up in a tab opened before the release). It checks when the tab comes back into view and every 5 minutes, also catches a screen that fails to open because its old file was replaced, and never reloads by itself, so nobody loses what they are typing. Rules in `src/lib/appVersion.ts`.

## [0.14.0] - 2026-11-29

Ambient-first, Phase A part 1 (`docs/specs/ambient-first.md`). The `ambient-facts` function was deployed on 2026-11-29 with the owner's go (version 1, sign-in required); the tray appears on the live site once this release is merged.

### Added
- **What was said** (review tray) in the doctor's and physiotherapist's consult: after recording, every fact heard (complaint, symptoms, medicines, allergies, history, vitals, the examination the doctor said aloud, orders, prescriptions said, advice, follow-up, danger signs) is listed with its **evidence**: who said it, which turn, and the exact words, highlighted. Accept, edit or reject each; **Add to note** copies only accepted facts into History, Examination and Plan.
- **Nothing invented gets through:** a fact whose quoted words are not in that turn, an exam finding or order that did not come from the clinician, or any diagnosis is shown apart as "not found in the conversation" and cannot be accepted.
- **Left-out check:** what was said but is not yet in the note is listed live, and **sign-off stops** if an allergy, danger sign, medicine or order is missing ("Add them to the note" or "Sign without them", which is written to the audit log).
- **Does not match the record:** for example a new allergy, "no allergies" when the record lists one, or a medicine the patient says they stopped.
- Edge function `ambient-facts` (consent first; same hospital, role and monthly-budget checks as recording; Claude Opus 5.5 with a strict tool and a safety fallback; patient words never logged; nothing returned unless it was saved). Shared rules in `supabase/functions/ambient-facts/facts.ts`.
- **Benchmark** of 12 synthetic consultations (Hinglish, Marathi-English, English; orthopaedics, general practice, paediatrics, obstetrics, physiotherapy, reception) with a scorer (`bench/`): recall, missed critical facts, unsupported facts and rule breaks. A live run needs the Anthropic key (`node --experimental-strip-types bench/run.ts`).
- The demo runs the real `ambient-facts` handler on a recorded Hinglish knee consultation, with one invented fact to show the check working.

### Changed
- Migration `20261129151013_ambient_fact_store` (0025), applied with the owner's go: tables `ambient_sessions`, `ambient_turns`, `ambient_facts` (facts with evidence and the review trail) and `ai_actions` (drafts for approval). Staff of the hospital read; only the facts engine creates rows; a review can change the review fields only, never the quote or its source (trigger `ambient_facts_review_only`); patients see none of it. Live updates on sessions, facts and drafts.

## [0.13.1] - 2026-11-29

### Fixed
- **The doctor's chart went blank on the "Diagnosis & orders" tab** on the live site: two parts of the screen watched the same table on one live-update channel, which the database client refuses. Every live listener now gets its own channel (`src/lib/realtime.ts`). The same fault could also hit the calendar while its booking window was open.
- The demo backend now behaves like the real one here (reusing a subscribed channel throws), so the tests catch this class of fault.

## [0.13.0] - 2026-11-29

Doctor module, part 1 (`docs/specs/roadmap-final-product.md` §1). No database change.

### Added
- **My day** on the doctor's home: who is with you, who is waiting in arrival order (token, minutes waited, long waits in red) with **Call next / Call in** (the patient moves to "With doctor" on the front desk's calendar and the chart opens), who is still to come, whether you are running late, **Ward** (your in-patients), **Results to review** (mark normal, or flag so the patient is asked to come in), **My follow-ups**, and **My week** (booked of available per day).
- **Before you start** on every chart: allergies first, problems, regular medicines, last visit with its diagnosis, last prescription, last vitals, recent results, what is pending.
- **Diagnosis and orders** tab: diagnosis by **ICD-10 search** (the doctor's own; the AI never writes it), **order tests** in one tap (X-ray, MRI, CT, blood, urine, ECG; urgent), **follow-up** in 1 week to 3 months (goes to the front desk's follow-up list), **advice for the patient in English, Hindi or Marathi**, and printable **medical leave** and **fitness** certificates on the hospital's letterhead.
- **Prescription:** add a medicine by typing its name (usual strength, schedule, duration and food instruction filled in), **Repeat last** prescription, and live warnings: allergy (including drug class, e.g. penicillin → amoxicillin), two medicines of the same kind, dangerous combinations (painkiller with a blood thinner, etc.), painkiller without stomach protection.
- Rules in `src/lib/icd10.ts`, `src/lib/rxSafety.ts`, `src/lib/advice.ts` (tests in `tests/lib/rxSafety.test.ts`). Hindi and Marathi advice should be reviewed by a native speaker before a hospital goes live.
- `docs/specs/roadmap-final-product.md`: what "complete" means for every other role (doctor, physiotherapist, pharmacy, ward and nursing, lab, admin and owner, patient app, platform) and the order to build them.

### Changed
- Data change `20261129090658_remove_smoke_test_patients` (0024), applied with the owner's go: the four "ZZ Smoke Test" patients (and their two test transcripts) left in the demo hospital by an earlier smoke test are removed.


## [0.12.1] - 2026-11-29

### Fixed
- The booking window opens on the doctor's first day with a free time (it opened on the past week on a Sunday or a full day); changing the doctor does the same.
- The "Doctor's day" switch is now "Whole day" and no longer wraps in the booking window.

## [0.12.0] - 2026-11-29

### Added
- **Book from the patient list:** every patient row has **Book**. The booking window now shows the chosen doctor's **week** (free times per day, days off) and, on a tap, the **doctor's day** slot by slot (who is booked, blocked time, gone, free); tap a free slot to book. **Pick on the full calendar** opens the calendar with "Booking for <patient>": any free time tapped there books for that patient.
- **UPI payments:** at the desk, choosing UPI shows a **QR code for the exact amount** (any UPI app) and takes the UPI reference (UTR), printed on the receipt. In the patient app, bills with money due have **Pay by UPI** (opens the patient's UPI app on a phone, or a QR to scan). Money goes straight to the hospital's own UPI ID: no gateway, no fees; the desk confirms the payment as before. The admin sets the hospital's UPI ID and payee name in Admin › Fees and price list.
- Migration `20261129052625_upi_payments` (0023), applied to the Naad database with the owner's go: `organizations.upi_id`, `upi_payee_name`, `bills.payment_ref`, and `set_org_payment_details()` so the admin can set only these fields.

## [0.11.0] - 2026-11-28

The whole front desk of a clinic or nursing home, in the receptionist's sidebar. Needs migration 0020.

### Added
- **Follow-ups and calls:** patients due back (overdue, today, this week, later), each with Book (the follow-up links to the booking), Call, Log call (no answer, call later, not coming, wrong number), +1 week and Close; **tomorrow's reminders** to call or message, ticked off as done; **not seen lately** (last visit 2 to 12 months ago, nothing booked) to win patients back; the waitlist; a call log of every call and its outcome. Doctors and physiotherapists can add follow-ups too.
- **Enquiries:** every caller or walk-in who asks about fees, timings, a doctor or a surgery, with a call-back day; log calls; **Book appointment** registers the caller (or finds them by mobile) and books them; how many enquiries became patients this month.
- **Admissions and beds:** the bed board by ward (free, or who and which day), admit from any free bed with the admitting doctor, reason, expected stay, who pays, and a **deposit receipt**; each stay's ward charges against its deposit ("ask for ₹X more"); patients the doctor discharged, waiting for final billing. Settling the discharge closes the stay.
- **Tests and reports:** tests the doctor ordered (urgent first) → sample collected / sent → result entered → handed over, with who was told and when; results the doctor flagged stand out.
- **Insurance:** each pre-authorisation and claim with its stage, the next step, documents still missing, amounts asked, approved and paid, and how long it has sat (chase after 2 days); insured admissions with no pre-authorisation yet; the patient's insurer and policy saved for next time.
- **Packages:** treatment packages (e.g. 8 physio sessions) on offer, selling one with its bill, sessions used, booked and left, expiry, and **Book next session** that counts against the package.
- **Day-end cash:** money in by cash, UPI, card and insurance (yours or everyone's), refunds, an opening float, a **note-by-note cash count**, the difference (a note is required to close with one), a printed closing, and past closings. Nobody can change a closing afterwards. **Refunds** on any paid bill, with a reason.
- Migration `20261128182751_front_desk_modules` (0020), applied to the Naad database with the owner's go: follow_ups, patient_contacts, enquiries, cash_closings, admissions, insurance_claims, treatment_packages, patient_packages; bills refunds; patients insurance details; appointments.patient_package_id; reception may change bed occupancy and add bed-day charges.
- Data load `20261128183029_seed_front_desk_demo` (0021) for the demo hospital (org1), applied with the owner's go: 4 follow-ups, 3 enquiries and 2 calls, stays for the two ward patients, 2 insurance claims, 3 packages on offer and Kavita's 8-session package.

## [0.10.0] - 2026-11-28

### Added
- **Today**, the receptionist's start screen (was "Today's queue"): the day in numbers (booked, yet to arrive, waiting, with doctor, done, no-shows, to bill, collected), **Needs attention** (requests from the patient app, long waits, late arrivals with check-in or no-show, visits to bill, patients here today who owe money), **arriving in the next 90 minutes** with one-tap check-in, **every doctor's day** (hours, booked, waiting, done, free, who is with them, running late, blocked time) and quick jobs (new appointment, walk-in by voice, find a patient, new bill, calendar). The waiting list and ask-the-doctor tools stay below.
- Patients: **Register new patient** now opens the voice (ambient) registration, so there is one way to register; **Quick add** keeps name-and-mobile for phone bookings.
- Proposed migration `supabase/proposed/0020_front_desk_modules.sql` (needs the owner's go) for the next desk modules: follow-ups, contact log, refunds and day-end cash closing, admissions by reception, insurance, enquiries and treatment packages.

## [0.9.1] - 2026-11-28

From the owner's first look at the live calendar.

### Added
- **Full patient record for the front desk** (Patients, or "Open patient record" from any booking): who the patient is, what needs attention (allergies, money owed, missed visits, on the ward, medicines ready, a flagged test), today's visit with one-tap check-in, and tabs for every visit (calendar bookings, walk-ins and ward rounds, with arrival, with-doctor and out times), bills with receipts, medicines and pharmacy status, tests and documents, and therapy courses. The desk can correct contact details and record allergies, conditions and regular medicines. Doctors' notes stay with clinicians.
- **Patient list starts with today's patients**, each with their booking time, doctor, token and step, and a **Check in** button on the row; filters for all patients and those who owe money.

### Changed
- The patient-flow panel (check-in, call in, check-out) now sits beside the calendar on screens from 1280 px wide, in every view, instead of below it. It can still be hidden.

## [0.9.0] - 2026-11-28

The reception calendar rebuilt as a complete product (benchmark: Practo Ray), and beyond it. Spec: `docs/specs/calendar.md`.

### Added
- **Left panel:** a month calendar to jump to any day (days with bookings dotted), every doctor with a colour, tick to show, "Only" for one, today's count, who is waiting and **who is running late**; filters by patient step and visit type that double as the colour legend.
- **Day, week and month views.** Day: a time grid with a column per doctor, working hours light and breaks shaded, blocked time hatched with its reason, a red now-line, how full each doctor is, appointments as tall as their length and coloured by step, overbooked visits side by side. Week: seven days for the ticked doctors. Month: each day's load, blocks and first patients; click a day to open it.
- **Patient flow with times:** Booked → Waiting (check-in, token) → **With doctor** (called in) → **Done** (checked out) → Billed, plus Requested, No-show, Cancelled. Waiting time runs live and turns red after 20 minutes. A flow panel shows who is due, waiting (with the estimated wait from the doctor's own pace today), with the doctor and done-but-not-billed, each one tap from the next step. The doctor opening a chart moves the patient to With doctor; signing the note checks them out.
- **Appointment panel:** the patient (age, sex, mobile, hospital number, allergies, last visit, money owed, no-show history) with **Open patient record** (and back to the calendar), the visit, its timeline with times, the next step as one big button, reschedule to any doctor and free time, cancel with quick reasons, no-show, undo a mis-tap, bill, book a follow-up, copy a reminder message.
- **Booking:** free times as buttons (morning, evening), **next available across doctors** when a day is full, visit type sets the length (editable), **overbooking** on purpose, **repeat courses** (e.g. physio every 2 days × 8, Sundays skipped, busy dates shown before booking), a warning for patients who miss visits.
- **Drag an appointment** to another time or doctor; clashes, blocked time and hours are checked first.
- **Block time:** leave, OT lists, meetings, hospital holidays, for one doctor or everyone; existing bookings inside are flagged.
- **Waitlist:** patients who want an earlier time; when a booking is cancelled the freed time is offered to the right patient in one tap.
- **Find a booking** by name, mobile or hospital number; **day sheet** to print each doctor's list, with tomorrow's reminders ready to copy for SMS/WhatsApp.
- **Waiting-room token screen** (`/reception?section=display`) for a TV: token now being seen and the next ones per doctor, with a chime.
- **Patient app, live queue:** on the day, a patient sees their token, how many are ahead and about how long (RPC `my_queue_status`, counts only).
- **More room for the calendar:** hide the left panel, the patient flow, or both ("Full calendar"); with the left panel hidden, doctors are picked from colour chips above the grid. The calendar now uses the full screen width.
- **App menu shrinks to icons** (every staff page; remembered on the device) to give pages more room.
- Keyboard: T today, ← → move, D/W/M views, N new, / search.
- Migration `20261128171547_calendar_flow` (0019), applied to the Naad database with the owner's go: the with-doctor step and times, overbooked, repeat course id, `calendar_blocks`, `appointment_waitlist`, `my_queue_status()`.

### Changed
- Status names on screen: "Checked in" is now **Waiting**, "Seen" is **Done**.

## [0.8.3] - 2026-11-28

### Added
- **E-brochure** at https://naad.digiyaan.com/brochure/ for hospital owners, CEOs and doctors: a live sound-wave opening, a Hindi-English consultation that turns into a signed note as you scroll, an owners/doctors switch, the patient's path through the hospital (tap any stop), safety promises, and the founding-partner pilot with the demo link and phone number. A static page in `public/brochure/` (served as is; the app is unchanged), with link-preview tags for WhatsApp and email. Respects reduced motion; works from 360 px wide.

## [0.8.2] - 2026-11-28

### Changed
- The demo now lives at **https://naad.digiyaan.com/** (GoDaddy CNAME to GitHub Pages, HTTPS enforced, built for the domain root). The old github.io address redirects there. Supabase sign-in emails and password resets now point to the new address; the old address stays allowed.

## [0.8.1] - 2026-11-28

### Added
- Data load `20261128092837_seed_patient_demo` for the demo hospital (org1): 5 test results (one awaiting its result, one the doctor flagged) and 4 documents for Ramesh, Kavita and Deepak, so the patient app's Reports tab and its Home alert show on the live site. Applied to the Naad database with the owner's go.

### Fixed
- Demo test results now use the database's own test types (xray, mri, blood) and record the ordering doctor by id, as the live table requires; the patient app shows the doctor's name.

## [0.8.0] - 2026-11-28

Phase 6 of the product gap audit: the patient app, built for a phone.

### Added
- **Patient app** (`/patient`) with a tab bar along the bottom on phones and along the top on larger screens: Home, Visits, Medicines, Bills, Reports.
- **Home:** the next appointment (requested, confirmed, or checked in with token), what needs attention (medicines ready to collect, money to pay, a test result the doctor noted), home exercises and pain progress, care journey, and recent visits.
- **Booking:** pick a doctor and a day and choose from that doctor's real free times (only working hours, nothing already taken); the request lands on the reception calendar to confirm. One tap "Request a follow-up" asks for the first free time with the patient's doctor. Patients can cancel their own request or booking.
- **Medicines:** each prescription with how to take it and where it is at the pharmacy (sent, being prepared, ready to collect, collected).
- **Bills:** every bill with what is still to pay, and a receipt to print or save as PDF.
- **Reports:** test results once the doctor has seen them (flagged ones marked), latest vital signs for ward patients, and the documents the hospital holds.
- A signed-in patient stays signed in when the page is reloaded or the app reopened.
- Demo: test results and documents for the patients who can sign in (Ramesh, Kavita, Deepak).
- Migration `20261128091221_patient_app` (`doctor_busy_times()` returning only busy times, and a trigger so a patient can only request or cancel their own appointments), applied to the Naad database with the owner's go.
- Tests: `e2e/patient-app-phase6.spec.ts` (4 flows), every patient tab in the accessibility scan at phone and desktop width.

### Changed
- "Request a follow-up" now asks for a real free time (it used to send a request with no date, which the reception calendar could not show).

## [0.7.1] - 2026-11-28

### Added
- Data load `20261128085409_seed_pharmacy_demo` for the demo hospital (org1): 8 more medicines so every prescribed demo medicine is stocked, 15 batches for all 12 (some expiring soon, one expired), and 9 vital-sign readings for the ward patients. Applied to the Naad database with the owner's go.

## [0.7.0] - 2026-11-28

Phase 5, part 2 of the product gap audit: the pharmacist's and the ward's working day.

### Added
- **Pharmacy stock by batch:** each medicine's batches with expiry date, quantity and selling price; filters for reorder, expiring within 90 days and expired; editable reorder level; receive stock (existing or new medicine, duplicate batches and already-expired stock refused); write off a batch with a reason (it stays on record); reorder list as CSV.
- **Dispense and bill:** dispensing an order works out the quantity from dose and duration, takes the earliest-expiring usable batches first (never expired stock), shows any shortfall, lowers stock and creates the pharmacy bill with a receipt; part payments and discounts as at reception.
- **Pharmacy Sales** page: today's sales and takings, every pharmacy bill with its receipt, and later payments.
- **Ward admission:** admit any patient to a free bed under a doctor; today's bed charge goes on the ward bill; move a patient to another bed; marking for discharge frees the bed, and so does the admin clearing payment.
- **Vital signs:** record BP, pulse, temperature, SpO2, breathing rate and pain with range checks; readings that need attention (high or low BP, fast or slow pulse, fever, low oxygen, fast breathing, severe pain) are flagged on the chart and the ward card; trend charts for pulse, temperature, BP and SpO2; every reading kept.
- Ward summary: free beds per ward and patients whose latest vitals need attention.
- Demo: stock for every prescribed demo medicine in batches (some expiring, one expired), and vitals for the three ward patients (Suresh with a rising fever).
- Migration `20261128084529_pharmacy_ward` (`stock_batches`, `vitals`, bill source and pharmacy order, pharmacist billing, doctors and physios may change only bed occupancy), applied to the Naad database with the owner's go.
- Tests: `e2e/pharmacy-ward-phase5b.spec.ts` (4 flows), pharmacy and ward screens in the accessibility scan at phone and desktop width, unit tests for dosing, expiry, earliest-expiry picking and vital-sign flags.

### Changed
- A rounds note charges that bed's daily rate once a day (it used to add a fixed ₹1,500 every time).
- Line charts can start above zero, so narrow ranges such as body temperature show their trend.
- Generic-equivalent chips on pharmacy orders have stronger contrast.

## [0.6.1] - 2026-11-28

### Added
- Data load `20261128080055_seed_admin_demo` for the demo hospital (org1): the demo build's price list (14 charges, 1 retired) and 17 beds in four wards, with the admitted demo patients in their beds. Applied to the Naad database with the owner's go.

## [0.6.0] - 2026-11-28

Phase 5, part 1 of the product gap audit: the hospital admin's working day.

### Added
- **Overview** with today's numbers: visits booked, seen, collected today, balance due, beds occupied, pharmacy orders waiting.
- **Working hours** per doctor and physio: working days, morning and evening sessions, slot length; checked before saving (times, order, overlaps) and shown as bookable slots a week. The reception calendar uses them straight away; "Use hospital hours" goes back to the default.
- **Price list** (Fees and price list): add charges by kind, reprice, retire and bring back (no deletes), duplicate names refused. Reception's bill now adds charges from this list.
- **Wards and beds:** occupancy totals, each ward's beds with type, daily rate and patient, add a bed (new or existing ward, duplicate labels refused), reprice, close and reopen (an occupied bed cannot be closed).
- **Reports** for today, the last 7 days, this month or chosen dates: visits by doctor (booked, seen, no-show rate, cancelled, billed), money (billed, discounts, collected by method), top charges, who owes money, beds and pharmacy. Visits and bills download as CSV.
- **Audit log:** every recorded action, newest first, searchable by text, role and dates, downloadable as CSV, with a check that the log's hash chain is unbroken.
- Demo: price list of 14 charges, 17 beds in four wards with the admitted demo patients in them, and Dr. Namrata on her own hours (10 am to 2 pm).
- Migration `20261128075340_admin_rates_beds_audit` (`service_rates` and `beds` tables, `audit_chain_check()`), applied to the Naad database with the owner's go.
- Tests: `e2e/admin-phase5.spec.ts` (6 flows), the admin screens in the accessibility scan at phone and desktop width, unit tests for working-hours checks and CSV.

### Changed
- Staff changes (fees, working hours) now reach every open screen live.
- Admin sidebar: Overview, Staff, Departments, Working hours, Fees and price list, Wards and beds, Reports, Audit log, Discharge billing, Ward.

## [0.5.1] - 2026-11-28

### Added
- Data load `20261128072327_seed_reception_demo` for the demo hospital (org1): the demo build's front-desk day (3 demo patients, 14 appointments with tokens and every status, 3 bills incl. a part-paid physio package) and the hospital's address and phone for receipts where empty. Applied to the Naad database with the owner's go.

## [0.5.0] - 2026-11-28

Phase 4 of the product gap audit: the front desk's full working day.

### Added
- **Calendar** (Reception): one column per doctor and physio for any day, built from working hours (default Mon-Sat 09:30-13:30 and 16:00-19:00; 15-min slots, 30 for physios). Free slots are tap-to-book; booked slots show the patient, visit type, token and status. Day totals: booked, checked in, seen, no-shows, free slots left.
- **Booking** with patient search (name, mobile, hospital number) or new-patient registration (next `DGY-` number, duplicate-mobile warning); only free, future slots are offered.
- **Appointment actions:** check in (next token for that doctor's day, patient joins the doctor's queue), reschedule (keeps the original time), cancel with a reason, no-show, book again, and confirm, move or decline a request a patient made in the app.
- **Billing:** visits waiting to be billed (seen first), bills with line items, quick items (registration, X-ray, dressing, physio session, 8-session physio package), discount, full or part payment by cash, UPI, card or insurance, later payments, void with a reason (never delete), and a printable receipt. Day totals: collected today by method, bills today, waiting, balance due.
- **Patients** (Reception): search everyone, register, see upcoming and recent visits, bills and balance due, and book or bill from there.
- Walk-ins get a token and a visit in the doctor's day, so they can be billed too.
- Finishing a consult (doctor) or saving a therapy session (physio) marks the visit "seen" for billing.
- Today's queue shows token numbers, in check-in order.
- Demo: a full Saturday for three doctors (seen, billed, checked in, no-show, cancelled, requested), Monday follow-ups, three more demo patients and three bills including a part-paid physio package.
- Migration `20261128070653_reception_calendar_billing` (working hours and slot length, appointment token/check-in/cancel/visit type/reschedule fields, a `bills` table, and a policy letting a doctor or physio mark their own appointments seen), applied to the Naad database with the owner's go.
- Tests: `tests/lib/schedule.test.ts` (slots, clashes, tokens, receipt numbers, totals), `e2e/reception-calendar.spec.ts` (7 flows), and the reception screens in the accessibility scan at phone and desktop width.

### Changed
- Reception sidebar: Today's queue, Calendar, Patients, Walk-in registration, Billing. The old single "Appointments" form is replaced by the calendar (`?section=appointments` still opens it).
- Notifications now sit above open dialogs.

## [0.4.1] - 2026-11-28

### Added
- Data load `20261128064102_seed_physio_demo` for the demo hospital (org1): 30 library exercises, 5 therapy plans and 15 session records, so the live physio screens show a working caseload. Applied to the Naad database with the owner's go.

## [0.4.0] - 2026-11-28

Phase 3 of the product gap audit: a real physiotherapy module.

### Added
- **Caseload** (`/physio`): every active therapy plan with sessions done, current pain and its trend, and review date (flagged when due). New referrals from doctors appear on top; **Accept and plan** starts a therapy plan.
- **Therapy plan page**:
  - Condition, goals, planned sessions, sessions per week and review date; mark complete or reopen.
  - Pain-over-sessions chart and the latest range of motion and strength.
  - Full session record, newest first.
- **Record a session**: pain (0-10), range of motion, strength, mobility, tolerance, exercises done and a progress note. **Start recording** lets Naad draft the session from the conversation (real recordings now carry the therapy plan); the physio checks it and signs by saving. Drafts are marked "drafted by Naad, approved by the physio".
- **Home exercise programme** per plan, built from the library with sets, reps, days a week and a note.
- **Exercise library**: searchable by name and body region; add and edit exercises with instructions.
- **Patient app**: "Your home exercises" and "Your progress" (pain chart) for patients with an active plan.
- Physio sidebar: Today's patients, Caseload, Exercise library, Ward. A physio's patient chart links to that patient's therapy plan.
- Migration `20261128062138_physio_plan_details` (plan details, home programme, exercise instructions, editable sessions), applied to the Naad database with the owner's go.

### Demo mode
- 30 exercises, 5 therapy plans (4 active, 1 completed) with 15 sessions where pain falls and range of motion improves. Demo recordings draft a session that matches the patient's condition (knee, back, hip) and their own programme.

## [0.3.0] - 2026-11-27

Phase 2 of the product gap audit: the DigiYaan Super admin console and departments.

### Added
- **Super admin console** at `/platform`, with its own sign-in for DigiYaan staff:
  - Hospitals list with seats used, patients and AI spend this month.
  - Add a hospital together with its first admin login.
  - Edit a hospital's profile, plan, user seats, AI budget and status (trial, active, payment overdue, suspended).
  - Departments and staff for any hospital.
  - Activity log of every change.
- **Real staff logins**: add staff (doctor, physiotherapist, receptionist, pharmacist, admin) with a one-time password; reset passwords; deactivate and reactivate. Seat limits are enforced.
- **Choose your password** screen: new or reset logins must pick their own password at first sign-in.
- **Set your password from an email link**: invitations and password-reset emails open a Set password screen wherever they land; expired links say so. **Forgot password?** on the staff and super admin sign-in pages.
- Hospital admins get **Staff** and **Departments** pages for their own hospital (same tools, limited to their hospital).
- `platform-admin` edge function: the only place logins are created or cross-hospital changes happen; checks the caller on every request and writes an audit entry. 11 Node tests.
- Migrations `20261127054343_platform_admins_and_audit` and `20261127054404_departments` (applied to the Naad database with the owner's go). `platform-admin` deployed.

### Fixed
- The hospital Admin "Reset Password" button only displayed a made-up password and changed nothing. It now really resets the login.

### Setup (live)
- Supabase Auth Site URL set to the live app; redirect URLs allow the live site, Netlify, Netlify PR previews and localhost.
- First super admin: the owner's own login (password set by the owner via the reset link), added to `platform_admins` with the owner's OK.

### Demo mode
- Super admin `owner@digiyaan.demo`, a second hospital (Sahyadri Ortho Care, admin `meera@digiyaan.demo`) and three departments for the demo hospital. Demo mode runs the real `platform-admin` code against the in-memory data.

## [0.2.0] - 2026-11-27

Phase 1 of the product gap audit: the foundation every user sees first.

### Added
- Left sidebar navigation for every role, with one page per job: Reception (Today's queue, Appointments, Walk-in registration), Pharmacy (Orders, Stock), Admin (Overview, Staff, Consultation fees, Discharge billing). On phones it becomes a slide-in menu.
- Light theme by default, with a Dark mode switch in the sidebar (remembered per device).
- Physiotherapist is now its own option at sign-in (previously physios had to pick "Doctor").
- Demo mode: stopping a recording fills the note with a realistic AI draft for each specialty, instead of an empty note.
- Demo mode: all demo dates move with the calendar, so the demo always happens today; demo sign-in survives a page refresh.

### Changed
- Readable type everywhere: no text smaller than 12 px, labels in plain sans-serif at higher contrast, 15 px inputs.
- Naad branding: new sound-wave mark on sign-in, sidebar, favicon and app icons (replaces the placeholder lightning bolt). The hospital's name shows in the sidebar.
- Plain clinic wording instead of developer terms (e.g. "Waiting to be seen" instead of "waiting doctor", "Sign and finish" instead of "Authorize & Route", no database field names on screen). The finish button now describes a physio session correctly.

### Fixed
- Pharmacy timers read "2h 35m" or "3 days" instead of six-figure minute counts.
- Medicines missing from the stock list say "Not in stock list" instead of a false "Low stock".
- Demo appointments have real times instead of "Time not set".

## [0.1.2] - 2026-11-21

Repo now holds exactly what is live. No change to the live app, database or functions.

### Added
- Source of both live edge functions, copied exactly from Supabase: `transcribe-and-extract` (with the hospital/role checks and Deepgram data opt-out) and `clinical-whisperer` (doctor-only, budget-checked).
- `npm run test:functions` (and a CI step): 22 tests for access rules, privacy rules and the pinned AI contract.
- The six 2026-10-28 baseline migrations in `supabase/migrations/`, checksum-identical to the database's history.

### Changed
- Three migrations from the old Supabase project moved to `supabase/migrations_legacy/`.
- Replaces old PRs #1–#4 (E01, A01, A02, A03): their fixes were already live; this brings the matching code and tests into the repo.

## [0.1.1] - 2026-11-21

### Added
- `supabase-keepalive` GitHub Actions workflow: pings the Naad database every 3 days so the Free-plan project no longer auto-pauses after 7 idle days (it paused around 2026-11-14 after the last use on 2026-11-07). Free; needs no secrets.

## [0.1.0] - 2026-11-06

First version wired to the Naad Supabase project and live for demos.

### Changed
- App now uses the Naad Supabase project (`qerqzzqmpeqeknbnvyec`) instead of the old one.

### Fixed
- Reception "schedule appointment" saved free text into a date-time column, so real bookings failed; it now uses a date-time picker, stores a real time, and shows an error if saving fails.
- Database: Admin can now mark visits paid (was a silent no-op); Physiotherapists can save visit notes and patient progress (not prescriptions); ward charges update live on other screens; ward billing rows can no longer be deleted from the browser.

### Added
- Demo hospital "Naad Demo Hospital" with staff and patient logins and sample patients (fictional).
- `CLAUDE.md`: architecture, hosting, database and working rules.
- `docs/db-gap-report-2026-11-06.md`: code vs. Naad database comparison.
- `supabase/proposed/`: migrations still awaiting approval (0005 storage upload, 0006 seed template).
