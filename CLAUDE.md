# CLAUDE.md — Naad

Naad is DigiYaan's ambient-AI healthcare SaaS for doctors. It listens to a
clinic visit and turns it into a structured, clinician-signed note, from front
desk through doctor, pharmacy, ward and discharge.

**Non-negotiable: live microphone ambient voice capture is the core feature.
Never remove it, hide it, or replace it with typing-only.** The typed path is a
fallback (mic denied, noisy room, AI budget reached), not a substitute.

## Working rules (owner's rules — follow every time)

1. **One branch per change.** Never commit to `main` directly.
2. **No merge to `main` without the owner's explicit "go".** Open the PR, report, wait.
3. **Version tags + CHANGELOG.** Every merged change gets a `CHANGELOG.md` entry
   and a semver tag (`vMAJOR.MINOR.PATCH`) on the merge commit; keep
   `package.json` `version` in step.
4. **Verify live before saying "done".** After deploy, open the live site (and
   check the DB/function state) and confirm the change works. If it could not
   be verified, say so plainly — never report it as done.
5. **Database changes only with the owner's OK — per migration.** Write the SQL
   in `supabase/proposed/`, explain it, wait for "go", apply it, verify, then
   move the file into `supabase/migrations/` named by its applied version.
   No ad-hoc DDL, no data edits on the live DB without the same OK.
6. **Budget is $0/month.** Do not create paid resources (Supabase branches,
   paid add-ons, new projects with cost, paid hosting). Flag anything that
   would cost money before doing it.
7. Never commit secrets. Only the public anon/publishable key may live in the
   repo. Vendor keys are Supabase Edge Function secrets.

## Roles (6)

| Product role | DB `staff_role` / account | Route |
|---|---|---|
| Surgeon (Doctor) | `surgeon` | `/doctor`, `/inpatient` |
| Physiotherapist | `physio` | `/doctor`, `/inpatient` |
| Receptionist | `receptionist` | `/reception` |
| Pharmacist | `pharmacist` | `/pharmacy` |
| Hospital Admin | `admin` | `/admin`, `/inpatient` |
| Patient | `patients.auth_user_id` (not staff) | `/patient` (separate login) |
| DigiYaan Super admin | `platform_admins.auth_user_id` (not staff, above all hospitals) | `/platform` (separate login) |

Staff login (`AuthContext`) requires an **active** `practitioners` row whose
`auth_user_id` matches the Supabase auth user, and the role picked at login
must match the DB role (Doctor = `surgeon`, Physiotherapist = `physio`).

Navigation: `src/lib/nav.ts` (`ROLE_NAV`) lists each role's sidebar pages;
`?section=` picks the part of a workspace page to show (`useSection`).

## Architecture

- **Frontend:** React 19 + TypeScript (strict) + Vite + Tailwind v4, React Router 7. PWA (`public/sw.js`, manifest).
- **Theme:** colour tokens in `src/index.css` (light default, `[data-theme='dark']` override; `src/lib/theme.ts`). Never hard-code colours in components; minimum text size 12 px.
- **Backend:** Supabase only — Postgres + RLS, Auth (email/password), Realtime, Storage, Edge Functions. No other server.
- **Data access:** `src/lib/supabaseClient.ts`. `src/context/ClinicContext.tsx` loads all org data and keeps it live with one Realtime channel per table.
- **Ambient capture:** `src/hooks/useRealAmbientCapture.ts` — `getUserMedia` → `MediaRecorder` → POST audio to edge function `transcribe-and-extract` (Deepgram nova-3 diarised STT → Claude structured extraction; logs cost to `ai_usage_log`; refuses with 402 past the hospital's monthly AI budget).
- **Facts engine (ambient-first, Phase A):** edge function `ambient-facts` turns the conversation into facts with evidence (turn + exact quote), checked by `supabase/functions/ambient-facts/facts.ts` (quote must be in the cited turn; exam/orders only from the clinician; never a diagnosis), stored in `ambient_sessions/turns/facts` (migration 0025). Doctor review tray `src/components/doctor/FactsReview.tsx` (hook `useAmbientFacts`, rules `src/lib/factsNote.ts`): accept/edit/reject, add to note, left-out check stops sign-off for allergy/danger sign/medicine/order. Mock mode runs the real handler on `src/mock/demoConversation.ts`. Benchmark: `bench/` (changing `contract.ts` means re-running it).
- **Live listening:** `src/hooks/useLiveListen.ts` shares the recorder's mic (`useRealAmbientCapture` `onStream`), turns it into raw 16 kHz linear16 PCM (`src/lib/pcmStream.ts`; iPhones record MP4, which Deepgram's live stream cannot decode) and streams to Deepgram with a 60-second pass from edge function `live-listen` (`action: pass|whisper|done`), reopening a dropped stream with a new pass up to 5 times. The pass (`/v1/auth/grant`) needs a Deepgram key with the **Member** role, else HTTP 403; the Whisperer's questions (`useWhispererPrompts`, items with "?") are ticked by Claude Haiku 5.5 with the patient's words (`checkQuestions`). UI: `src/components/doctor/LiveListen.tsx` (live transcript, phone strip, Not-asked card with Continue recording). Reception's walk-in screen (`ReceptionView`, stage `reception`) shows the same live transcript, with `live.pause()/resume()` on Pause Intake (KeepAlive holds the stream). Live is provisional; the final note/facts still come from the full recording. Demo mode plays `DEMO_TURNS` and checks with `demoWhisper`.
- **Approve visit:** `src/lib/visitDrafts.ts` turns clinician-spoken, verified facts into prescription, test, follow-up and advice drafts (no AI call; tests `tests/lib/visitDrafts.test.ts`); card `src/components/doctor/VisitDrafts.tsx`; approvals write through the same paths as the manual buttons. Doctor user stories and build order: `docs/specs/doctor-stories.md`.
- **History view:** the note's History renders as a clinical history (`src/components/doctor/HistoryFlow.tsx`, rules `src/lib/historyView.ts`, tests `tests/lib/historyView.test.ts`): warnings, complaint, story tagged in SOCRATES order, denies, medicines, background; built from the saved text, tap a point to edit, "Edit as text" for all of it.
- **Patient memory:** `src/lib/patientHistory.ts` (timeline, medicine course, trends, since-last, brief, `askChart`; pure rules, sources named; tests `tests/lib/patientHistory.test.ts`), shown in the chart's History tab (`src/components/doctor/PatientHistory.tsx`) and as the brief on "Before you start". Demo history for Meera Nair: `src/mock/historySeed.ts`.
- **Documents (0027):** real files in private bucket `patient-documents` at `<org>/<patient>/<doc id>-<name>`; `src/lib/documents.ts` (upload, open via 5-minute signed link, share, file), UI `src/components/Documents.tsx` (`DocumentList`, `SendDocuments`), desk inbox `src/components/reception/DocumentsInbox.tsx`, doctor `src/components/doctor/DocumentModal.tsx` ("Add a result from this document": a reviewed `lab_orders` row with `result_document_id`). Patients send into their own record (`source='patient'`, `status='new'`); staff documents are staff-only until shared (`visible_to_patient`). No AI reads documents (owner's decision). Mock mode keeps files in memory.
- **Clinical Whisperer:** edge function `clinical-whisperer` — case-specific reminders; fails soft to a static checklist.
- **Calendar:** `src/components/calendar/` (`CalendarPage`; spec `docs/specs/calendar.md`), rules in `src/lib/calendar.ts` (grid layout, lanes, week/month, blocks, waiting/running late, repeat courses, no-show risk, waitlist matching, reminders; tests in `tests/lib/calendar.test.ts`). Patient flow: requested → scheduled → checked_in (Waiting) → in_consultation (With doctor; the doctor opening the chart calls `startConsult`) → completed (Done, `checkOut`/`markSeen`). Blocked time in `calendar_blocks`, waitlist in `appointment_waitlist` (`useCalendarBlocks`, `useWaitlist`). Waiting-room token screen: `/reception?section=display`. Patients see their live queue via RPC `my_queue_status()`.
- **Front desk (Reception):** `?section=calendar|patients|walk-in|billing|queue|display`. Patients opens on today's patients (check-in on the row); `?patient=<id>` opens the full record (`src/components/reception/PatientRecord.tsx`, extra data via `usePatientRecord`). Rules in `src/lib/schedule.ts` (slots from `practitioners.working_hours`/`slot_minutes`, clashes, tokens per doctor per day, receipt numbers `R-01001…`, totals), writes in `src/lib/frontDesk.ts`, UI in `src/components/reception/`. Bills in `bills` via `useBills`. Doctor/physio finishing a visit calls `markSeen` so it appears under "Waiting to be billed".
- **Front desk modules (0020):** `?section=follow-ups|enquiries|admissions|tests|packages|insurance|cash` in `src/components/desk/`; rules in `src/lib/desk.ts` (tests `tests/lib/desk.test.ts`), writes in `src/lib/deskActions.ts`, live tables via `src/hooks/useDesk.ts`, types in `src/types/desk.ts`. Bookings started from a follow-up, enquiry or package link back through ReceptionView's `bookFor`.
- **Doctor module:** home = `MyDay` (`src/components/doctor/`), chart adds `PatientSnapshot`, the "Diagnosis & orders" tab (`OrdersPanel`: ICD-10 diagnoses and patient advice saved on the clinical note as `diagnoses` / `patientAdvice`, lab orders, follow-ups, certificates) and `RxTools` on the prescription. Rules: `src/lib/icd10.ts`, `src/lib/rxSafety.ts`, `src/lib/advice.ts`.
- **Hospital admin:** `?section=overview|staff|departments|hours|fees|beds|reports|audit|billing`; components in `src/components/admin/`. Price list in `service_rates` and wards/beds in `beds` (`useRates`, `useBeds` in `src/hooks/useHospitalSetup.ts`, generic live table hook `useOrgTable`). Audit log integrity via RPC `audit_chain_check()` (admin only). CSV export via `src/lib/csv.ts`.
- **Pharmacy and ward:** stock by batch in `stock_batches` (rules in `src/lib/pharmacy.ts`: dose quantity, expiry, earliest-expiry-first picking); `inventory.stock` is kept as the total. Dispensing (`src/components/pharmacy/Dispense.tsx`) bills with `bills.source = 'pharmacy'`. Ward: admission, bed moves and vitals in `src/components/ward/WardPanels.tsx`, writes in `src/lib/wardActions.ts`, vital-sign flags in `src/lib/ward.ts`; one bed-day charge per day per patient in `ward_billing_ledger`.
- **Patient app:** `/patient` (`PatientPortalView` sign-in, `src/components/patient/PatientApp.tsx`, `?tab=home|visits|medicines|bills|reports`), data via `usePatientData` (own rows only). Booking uses RPC `doctor_busy_times()` (times only) through `src/lib/patientBooking.ts`; trigger `appointments_patient_limits` lets a patient only request or cancel.
- **Physiotherapy module:** `/physio` (`PhysioView`): caseload, therapy plans (`physiotherapy_plans`, incl. `home_programme` jsonb), session records (`therapy_sessions`), exercise library (`exercise_library`); data via `usePhysio`. One session screen: the physio records in the chart (plan → "Start session" opens `/doctor?patient=<id>`); `TherapySessionCard` fills pain/ROM/strength/function/tolerance, exercises done and home-programme changes from the facts (`src/lib/therapySession.ts`, tests `tests/lib/therapySession.test.ts`), and signing writes `therapy_sessions` + the plan's `home_programme`. The plan page keeps a typed "Add a session by hand".
- **Platform admin:** edge function `platform-admin` — the only code that creates logins or works across hospitals (service role). Super admins may do everything; a hospital admin only staff/departments of their own hospital. Every action is written to `platform_audit`. New/reset logins get a one-time password and `user_metadata.must_change_password`, enforced by `ProtectedRoute` (`ChangePassword` screen). Demo mode runs the same handler against the mock tables.
- **Mock mode:** `VITE_USE_MOCK=1` uses the in-memory backend in `src/mock/` and scripted ambient (CI, demos). Demo dates shift to today (`VITE_FREEZE_DEMO_DATES=1` in the test builds keeps them fixed); demo recordings fill the note from `src/mock/demoExtraction.ts` (not in `--mode test`). `VITE_FORCE_REAL_AMBIENT=1` drives the real capture path against a stubbed function (Playwright `real-ambient` project).
- **AI guardrails:** the AI never writes the diagnosis or examination; assessment/plan are tentative; a human sign-off gate precedes authorisation.

## Hosting

- **GitHub Pages** — primary per README: `.github/workflows/deploy-pages.yml` builds on every push to `main` → **`https://naad.digiyaan.com/`** (custom domain since 2026-11-28: CNAME `naad` → `mail2hiren.github.io` in GoDaddy DNS for digiyaan.com, repo variable `PAGES_BASE_PATH=/`, HTTPS enforced). The old `https://mail2hiren.github.io/naad-webapp/` redirects there. This is the demo site; real hospitals get their own domain and a separate paid database later.
- **E-brochure:** `public/brochure/index.html` is a standalone static marketing page served at `/brochure/` (not part of the React app).
- **Demo film:** `public/video/naad-demo.mp4` (+ poster), shown in the brochure's `#demo` section and on the share page `public/demo/index.html` (`/demo/`); the sign-in page links to it. Made by `marketing/demo-video/` (README there): re-render after UI changes that show in it.
- **Netlify** — site `naad-care` (`https://naad-care.netlify.app`) also exists, built from `netlify.toml` (`npm run build` → `dist`, SPA redirect).
- Pushes to `main` deploy, which is another reason nothing merges without "go".
- CI: `.github/workflows/ci.yml` — `tsc -b`, `oxlint`, both Playwright projects (incl. axe WCAG 2.1 AA gate) on every push/PR.

## Database

- **Project:** Supabase "Naad", ref **`qerqzzqmpeqeknbnvyec`**, region ap-south-1, Postgres 17, Free plan (pauses after ~7 days idle).
- The app (`.env.production`) points at this project since v0.1.0.
- **Demo data:** org `org1` "Naad Demo Hospital" (fictional). Staff logins `sunita|sagar|jayani|namrata|vikram|raj@digiyaan.demo`, patient logins `ramesh|deepak|kavita@digiyaan.demo`; the shared demo password is held by the owner, never in the repo. Monthly AI budget for org1: $5.
- **Multi-tenant:** every row has `org_id`; RLS scopes to `current_org_id()`. Helper functions: `current_org_id`, `current_staff_role`, `current_patient_id`, `current_practitioner_id`, `current_actor_name` (SECURITY DEFINER).
- **Tables (public):** organizations, practitioners, patients, appointments, encounters, prescriptions, pharmacy_orders, referrals, ward_billing_ledger, inventory, notifications, documents, transcripts, ai_usage_log, audit_events (hash-chained by trigger), lab_orders, physiotherapy_plans, therapy_sessions, exercise_library.
- **Subscriptions/seats:** `organizations.plan / subscription_status / seat_limit`; trigger `enforce_seat_limit` on practitioners; `org_seat_usage()` RPC for the Admin screen. Hospitals cannot change their own plan.
- **Storage:** private bucket `patient-documents`, paths `<org_id>/<patient_id>/...`.
- **Super admins:** rows in `platform_admins` (service-role only). The first one is the owner's login, added 2026-11-27. Auth Site URL = `https://naad.digiyaan.com/`; redirect URLs allow it, the old github.io address, Netlify, `deploy-preview-*--naad-care.netlify.app` and localhost:5173.
- **Edge function secrets:** `DEEPGRAM_API_KEY`, `ANTHROPIC_API_KEY` (optional `ANTHROPIC_MODEL`) — set in Supabase, never in the repo.
- **Migrations:** applied history lives in the DB (`supabase_migrations.schema_migrations`). Proposed-but-unapproved SQL lives in `supabase/proposed/`. Every applied migration (2026-10-28 baseline onward) is in `supabase/migrations/` under its applied version, byte-for-byte as recorded in the DB. `supabase/migrations_legacy/` holds three files from the old project, kept for history only.
- **Edge function source:** `supabase/functions/<name>/` is exactly what is deployed (`index.ts` wires Deno, `handler.ts` is the logic, `contract.ts` pins the model/prompt/tools). `npm run test:functions` runs their tests (also in CI). Deploys are manual for now (`supabase functions deploy <name>`); there is no deploy workflow yet.

## Commands

```bash
npm ci
npm run dev                      # real backend (needs .env.local)
VITE_USE_MOCK=1 npm run dev      # mock backend, no network
npx tsc -b && npm run lint
npm run test:functions          # edge function tests (Node, no network)
npx playwright test --trace off  # chromium + real-ambient projects
npm run build
```

Demo logins in mock mode: `*.digiyaan.demo` / `pass1234`.
