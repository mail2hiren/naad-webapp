-- 0025 — Ambient fact store: conversations, their words, the facts drawn from them
-- (each with its evidence), and the drafts made from those facts.
--
-- Why: Phase A of the ambient-first design (docs/specs/ambient-first.md,
-- docs/specs/ambient-blueprint.html). One engine for every role turns what is
-- said into facts that keep who said them, when, and the exact words, and turns
-- facts into drafts a person approves. Nothing reaches the clinical record until
-- a person approves it; these tables hold the evidence and the review trail.
--
-- ambient_sessions: one conversation (stage, patient, visit, consent as spoken,
--   language, which engine and contract version, audio kept until).
-- ambient_turns: the conversation, turn by turn, with speaker and timing; the
--   evidence every fact and draft links back to.
-- ambient_facts: typed facts with evidence (turn, exact quote), whether the
--   quote was verified in that turn, and the clinician's review (accepted,
--   rejected, edited).
-- ai_actions: drafts made from facts (note, prescription, order, follow-up,
--   advice, bill, booking, certificate, message): their status, who approved,
--   what they changed, and where the approved result was saved.
--
-- Access: staff of the hospital read; only the facts engine (service role, after
-- its own hospital, role and budget checks) creates sessions, turns and facts.
-- Clinical staff review facts and approve or reject drafts. Patients do not see
-- raw transcripts or facts; they see only what a clinician approved, through
-- the existing tables. Nothing is deleted by users: facts and drafts are
-- rejected, not removed, so the review trail stays complete.
--
-- Rollback:
--   alter publication supabase_realtime drop table public.ai_actions, public.ambient_facts, public.ambient_sessions;
--   drop table public.ai_actions, public.ambient_facts, public.ambient_turns, public.ambient_sessions;

create table public.ambient_sessions (
  id text primary key,
  org_id text not null references public.organizations (id),
  patient_id text not null references public.patients (id),
  encounter_id text references public.encounters (id),
  plan_id text references public.physiotherapy_plans (id),
  stage text not null check (stage in ('reception', 'consult', 'physio', 'ward', 'nursing', 'pharmacy', 'lab')),
  practitioner_id text references public.practitioners (id),
  consent text not null check (consent in ('given', 'declined', 'not_asked')),
  consent_quote text,
  language text,
  source text not null default 'audio' check (source in ('audio', 'typed')),
  engine text,
  contract_version text,
  status text not null default 'live' check (status in ('live', 'ended', 'discarded')),
  audio_kept_until date,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_by text
);
create index ambient_sessions_patient on public.ambient_sessions (org_id, patient_id, started_at desc);

create table public.ambient_turns (
  session_id text not null references public.ambient_sessions (id),
  idx integer not null check (idx >= 0),
  org_id text not null references public.organizations (id),
  speaker text not null check (speaker in ('clinician', 'patient', 'attendant', 'unknown')),
  text text not null,
  start_ms integer,
  end_ms integer,
  primary key (session_id, idx)
);

create table public.ambient_facts (
  id text primary key,
  org_id text not null references public.organizations (id),
  session_id text not null references public.ambient_sessions (id),
  patient_id text not null references public.patients (id),
  type text not null check (type in ('complaint', 'symptom', 'history', 'medication', 'allergy', 'family_history', 'social_history',
                                     'vital', 'exam_finding', 'order', 'prescription', 'advice', 'follow_up', 'red_flag')),
  label text not null,
  detail text,
  negated boolean not null default false,
  med_status text check (med_status is null or med_status in ('taking', 'stopped', 'started', 'unknown')),
  speaker text not null check (speaker in ('clinician', 'patient', 'attendant', 'unknown')),
  turn_idx integer not null,
  quote text not null,
  certainty text not null default 'stated' check (certainty in ('stated', 'uncertain')),
  supported boolean not null,
  problem text,
  review text not null default 'pending' check (review in ('pending', 'accepted', 'rejected', 'edited')),
  edited_label text,
  edited_detail text,
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index ambient_facts_session on public.ambient_facts (session_id);
create index ambient_facts_patient on public.ambient_facts (org_id, patient_id, created_at desc);

create table public.ai_actions (
  id text primary key,
  org_id text not null references public.organizations (id),
  session_id text not null references public.ambient_sessions (id),
  patient_id text not null references public.patients (id),
  kind text not null check (kind in ('note', 'prescription', 'order', 'follow_up', 'advice', 'certificate', 'referral', 'bill', 'booking', 'message', 'memory')),
  payload jsonb not null,
  fact_ids text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'approved', 'rejected')),
  approved_by text,
  approved_at timestamptz,
  edits jsonb,
  target_table text,
  target_id text,
  created_at timestamptz not null default now()
);
create index ai_actions_session on public.ai_actions (session_id);

alter table public.ambient_sessions enable row level security;
alter table public.ambient_turns enable row level security;
alter table public.ambient_facts enable row level security;
alter table public.ai_actions enable row level security;

-- Staff of the hospital read; patients do not.
create policy ambient_sessions_read on public.ambient_sessions for select to authenticated
  using (org_id = public.current_org_id() and public.current_staff_role() is not null);
create policy ambient_turns_read on public.ambient_turns for select to authenticated
  using (org_id = public.current_org_id() and public.current_staff_role() is not null);
create policy ambient_facts_read on public.ambient_facts for select to authenticated
  using (org_id = public.current_org_id() and public.current_staff_role() is not null);
create policy ai_actions_read on public.ai_actions for select to authenticated
  using (org_id = public.current_org_id() and public.current_staff_role() is not null);

-- Clinical staff review facts and approve or reject drafts (the engine creates them).
create policy ambient_facts_review on public.ambient_facts for update to authenticated
  using (org_id = public.current_org_id() and public.current_staff_role() in ('surgeon', 'physio', 'receptionist', 'admin'))
  with check (org_id = public.current_org_id());
create policy ai_actions_review on public.ai_actions for update to authenticated
  using (org_id = public.current_org_id() and public.current_staff_role() in ('surgeon', 'physio', 'receptionist', 'admin'))
  with check (org_id = public.current_org_id());
-- Ending or discarding a session.
create policy ambient_sessions_close on public.ambient_sessions for update to authenticated
  using (org_id = public.current_org_id() and public.current_staff_role() in ('surgeon', 'physio', 'receptionist', 'admin'))
  with check (org_id = public.current_org_id());

-- A review may change only the review fields, never the evidence.
create or replace function public.ambient_facts_review_only()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
declare
  reviewable constant text[] := array['review', 'edited_label', 'edited_detail', 'reviewed_by', 'reviewed_at'];
begin
  if public.current_staff_role() is not null
     and (to_jsonb(new) - reviewable) is distinct from (to_jsonb(old) - reviewable) then
    raise exception 'facts_evidence_is_fixed'
      using errcode = '42501', hint = 'A reviewer may accept, reject or edit a fact; the quote and its source stay as recorded.';
  end if;
  return new;
end;
$function$;
create trigger ambient_facts_review_only before update on public.ambient_facts
  for each row execute function public.ambient_facts_review_only();

alter publication supabase_realtime add table public.ambient_sessions;
alter publication supabase_realtime add table public.ambient_facts;
alter publication supabase_realtime add table public.ai_actions;
