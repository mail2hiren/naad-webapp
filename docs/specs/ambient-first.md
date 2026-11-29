# Naad: an ambient-first hospital

**Goal:** the most capable ambient clinical AI in the world, built for Indian
hospitals. People talk to patients and to each other; Naad does the paperwork,
and every person only reviews and approves.

**Non-negotiables (unchanged):** live-microphone capture is the core; the AI
never writes the diagnosis or the examination; a named clinician signs off
before anything clinical is saved; typing always works as a fallback; every AI
suggestion is auditable.

## 1. What changes

| Today (v0.13) | Ambient-first |
|---|---|
| A record button per screen; record, stop, wait, one form fills | One listening engine for every role; text streams live while people talk |
| Each module extracts its own fields | One shared **fact store**: every fact keeps who said it, when, and the exact words |
| The AI fills form fields | The AI drafts **actions** (note, prescription, orders, bill, booking, message) into a **review tray**; a person approves each with one tap |
| English, one language per visit | Hindi, Marathi, English and code-mixed speech; the patient gets their copy in their own language |
| Knowledge stays inside the visit | **Patient memory**: facts flow into the record (problems, medicines, allergies) after a person confirms them |
| Screens to navigate | **Voice commands** everywhere ("book Ramesh with Dr Karvir Monday morning", "repeat last prescription") |

## 2. The engine (one for all roles)

1. **Capture.** A phone, tablet, laptop or room microphone streams audio. It
   records voice consent at the start ("the patient agreed to recording"),
   detects speech on the device, buffers when the network drops and catches up
   afterwards (offline-tolerant), and runs a delete-audio-after-N-days policy.
2. **Hear.** Streaming speech-to-text with speakers told apart, Indian
   languages and code-mixing. The first thing to build is an **evaluation
   harness**: recorded mock consultations in Hinglish, Marathi-English and
   English, each with the facts it should produce, so every engine (Deepgram,
   Sarvam, AI4Bharat models) and every release is measured on misheard
   words, missed facts and invented facts. Staff voices can be enrolled, so
   Naad knows which speaker is the doctor and which is the patient or relative.
3. **Understand.** While people talk, utterances become typed **facts** with
   provenance: complaint, onset, history item, medicine (taking, stopped),
   allergy and its reaction, vital, intended order, intended prescription,
   advice, follow-up, billable item, task. Each fact stores the speaker,
   timestamp, quoted words and a confidence score. Examination and diagnosis
   are only ever recorded as the clinician's own words, never inferred.
4. **Act.** Facts become **draft actions** in the review tray: the clinical
   note, the prescription (with dose, allergy and interaction checks), test
   orders, follow-up, certificate, referral letter, bill lines, booking,
   discharge summary, the patient's instructions in their language, and draft
   WhatsApp messages. Nothing reaches the record, the pharmacy, the patient
   or the bill until a person approves it.
5. **Check (safety layer).**
   - **Linked evidence:** every sentence and draft line opens the moment it
     was said.
   - **Omission check before sign-off:** "the patient mentioned chest pain on
     stairs; it is not in the note."
   - **Contradiction check:** "the patient said no allergies; the record says
     penicillin."
   - **Live red flags:** for example chest pain with sweating, sudden
     weakness, or suicidal words, raised quietly to the clinician.
   - **A quality score per note,** and a measure of how much each draft was
     edited.
6. **Remember.** After sign-off, confirmed facts update the patient's memory:
   the problem list, the medicine list (with started and stopped dates) and
   allergies with their reactions. Medicine reconciliation is a one-tap review
   of what changed. The **pre-visit brief** and **Ask the chart** draw only on
   this memory and cite their sources.
7. **Learn.** Naad learns each doctor's style from their edits (shorter
   notes, preferred wording, favourite medicines and order sets), and
   specialty packs bring each specialty's own facts, checks and templates.

## 3. Every role, ambient

- **Reception.** The walk-in conversation fills registration. A
  speakerphone call becomes a booking, an enquiry or a call-log entry with its
  outcome. Billing by voice ("add an X-ray, 10% off, paid by UPI"). A voice
  check-in kiosk lets a patient say their name or mobile number and get their
  token.
- **Doctor.** The consultation drafts the note, prescription, orders, advice
  in the patient's language, follow-up and certificate together. Voice
  commands work mid-visit. A silent coach on screen shows questions not yet
  asked. Ward rounds produce a note and orders per bed. Operation notes and
  the WHO surgical safety checklist are spoken and timestamped.
- **Physiotherapist.** The session drafts the session record: spoken range of
  movement and strength values, pain scores, sets and reps. Outcome
  questionnaires (Oswestry, KOOS, neck and shoulder scores) are asked
  conversationally and scored automatically. The home programme is built from
  the exercises taught, then sent in the patient's language. The phone camera
  measures joint angles (camera goniometry) and, later, watches the patient's
  home exercise form.
- **Nurse (new role).** Hands-free bedside charting: "BP 130 by 80, pulse 88,
  gave paracetamol 650" becomes vitals and a medicine-given entry. A spoken
  shift handover becomes a structured handover, and intake and output are
  recorded by voice.
- **Pharmacist.** Spoken counselling is logged. "Dispense Ramesh's
  prescription, substitute brand X" drafts the dispense. A photo or reading of
  the supplier's invoice drafts the stock receipt.
- **Lab.** Results are spoken or photographed and become structured values
  checked against normal ranges.
- **Owner and admin.** Questions in plain words ("how much did we collect
  this week, who ran late"), with a short spoken daily brief.
- **Patient.** Voice in the patient app in their own language: book, ask
  "when do I take this?", report how they feel and whether they did their
  exercises. Understanding WhatsApp voice notes comes with WhatsApp.

## 4. How we lead the world

1. **Language truth:** Hinglish and Marathi-English measured publicly on our
   own benchmark, and better than any vendor's claims.
2. **Trust by design:** linked evidence, omission and contradiction checks,
   red flags and a doctor-signed final record. A ranked list of what the AI
   was unsure about goes to the top of the review.
3. **The whole hospital, not just the doctor's room:** one engine across
   reception, doctor, physio, nurse, pharmacy, lab and owner. No scribe and no
   hospital system covers all of these.
4. **Actions, not just notes:** prescription, orders, bill, booking and
   messages come from the same conversation.
5. **The patient's language out, the doctor's language in.**
6. **Physiotherapy first-class:** voice-filled outcome measures and camera
   goniometry.
7. **Memory that improves:** every visit makes the next visit's brief better.
8. **India-ready:** works on a phone, tolerates a weak network, keeps data in
   India where possible, and keeps the consent and access log the DPDP Act
   needs.

## 5. Architecture notes

- **Streaming:** the browser streams to the speech service over a websocket,
  using a short-lived key issued by an edge function (vendor keys never reach
  the browser). Final transcripts and facts are written through edge
  functions.
- **Models:** a fast, cheap model extracts facts live; a stronger model
  writes the final drafts. Each model's version and prompt are fixed in
  `contract.ts`, as today.
- **New tables (each a migration for the owner's go):** `ambient_sessions`
  (consent, room, people, language), `ambient_facts` (typed fact, speaker,
  quoted words, offsets, confidence, status), `ai_actions` (draft action,
  status, reviewer, edits) and `patient_memory` (problems, medicines,
  allergies, with links back to their facts).
- **Cost:** a cost meter per conversation against each hospital's monthly AI
  budget. The target per consultation is to be measured on the benchmark.
- **Data residency:** Supabase runs in Mumbai. Before real patients, decide
  between an India-hosted speech engine (Sarvam) and a foreign one with
  safeguards.

## 6. Build phases

- **A. Foundation:** benchmark harness; streaming capture with consent and
  offline buffer; fact store; review tray; linked evidence; omission check.
  The doctor's consultation moves onto it first.
  *Status (v0.15.0):* benchmark, fact store, review tray with evidence,
  left-out check, live listening with the full recording kept for the final
  note, and the Whisperer ticking itself are built. Still to do: spoken
  consent as the first turn, offline buffer, the live benchmark run.
- **B. Doctor complete:** prescription, orders, follow-up, advice and
  certificate drafted from the conversation; voice commands; pre-visit brief
  and Ask the chart from patient memory; medicine reconciliation.
  The doctor's stories and their order are in `docs/specs/doctor-stories.md`.
- **C. Languages:** Hindi, Marathi and code-mixed speech, chosen on the
  benchmark; the patient's copy in their language.
- **D. Reception and physio:** call capture, voice billing, conversational
  outcome measures, home programmes.
- **E. Nurse role and ward:** bedside charting, handover, ward rounds,
  discharge summary.
- **F. Pharmacy, lab, owner and patient voice;** then camera goniometry and
  exercise-form feedback.

Paid or registered items are flagged when reached: a streaming speech engine
beyond the free tier, WhatsApp Business, an India-hosted speech engine, ABDM.
