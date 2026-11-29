-- 0027 — Documents both ways: real files, patients can send them, staff file
-- them and choose what the patient sees. Replaces proposal 0005 (staff upload
-- only) and adds the patient's side.
--
-- Why: today no file moves. The desk writes a documents row with no file
-- behind it, the private bucket 'patient-documents' has a read rule but no
-- upload rule, and a patient cannot send anything.
--
-- What changes:
-- 1. documents gets: source (staff | patient), status (new | filed: the desk's
--    "From patients" inbox), visible_to_patient (staff documents are staff-only
--    until someone shares them), note, shared_by, shared_at.
--    The 7 existing demo documents were already shown in the patient app, so
--    they stay visible (one data update).
-- 2. A patient may add a document to their own record only (source patient,
--    status new, file in their own folder). Staff may add documents to their
--    own hospital's records, with the file in that hospital's folder.
-- 3. Staff may file, label, annotate and share a document; the file, the
--    patient, the hospital, who sent it and when stay as recorded (trigger).
-- 4. A patient reads only their own documents that were shared with them or
--    that they sent; the same rule protects the files themselves.
-- 5. Files: staff upload into their hospital's folder, a patient only into
--    their own folder (<org_id>/<patient_id>/<document id>-<file name>).
--    Photos and PDFs only, 10 MB each (the free plan has 1 GB in all).
-- Nobody can delete documents or files through the app.
--
-- Rollback:
--   drop policy if exists patient_documents_upload_patient on storage.objects;
--   drop policy if exists patient_documents_upload_staff on storage.objects;
--   alter policy patient_documents_read on storage.objects using (bucket_id = 'patient-documents' and (storage.foldername(name))[1] = public.current_org_id() and (public.current_staff_role() is not null or (storage.foldername(name))[2] = public.current_patient_id()));
--   update storage.buckets set file_size_limit = null, allowed_mime_types = null where id = 'patient-documents';
--   drop trigger if exists documents_fixed_fields on public.documents; drop function if exists public.documents_fixed_fields();
--   drop policy if exists documents_update_staff on public.documents; drop policy if exists documents_insert_patient on public.documents;
--   alter policy documents_insert_staff on public.documents with check (org_id = public.current_org_id() and public.current_staff_role() is not null);
--   alter policy documents_read_patient on public.documents using (patient_id = public.current_patient_id());
--   alter table public.documents drop column source, drop column status, drop column visible_to_patient, drop column note, drop column shared_by, drop column shared_at;

alter table public.documents
  add column source text not null default 'staff' check (source in ('staff', 'patient')),
  add column status text not null default 'filed' check (status in ('new', 'filed')),
  add column visible_to_patient boolean not null default false,
  add column note text,
  add column shared_by text,
  add column shared_at timestamptz;

-- The existing (demo) documents were already listed in the patient app.
update public.documents set visible_to_patient = true;

-- Patients read their own documents that were shared with them or that they sent.
alter policy documents_read_patient on public.documents
  using (patient_id = public.current_patient_id() and (visible_to_patient or source = 'patient'));

-- Staff add documents to their own hospital's records, file in that hospital's folder.
alter policy documents_insert_staff on public.documents
  with check (
    org_id = public.current_org_id()
    and public.current_staff_role() is not null
    and source = 'staff'
    and storage_path like org_id || '/' || patient_id || '/%'
  );

-- A patient sends a document into their own record only; it waits in the desk's inbox.
create policy documents_insert_patient on public.documents for insert to authenticated
  with check (
    public.current_staff_role() is null
    and patient_id = public.current_patient_id()
    and org_id = public.current_org_id()
    and source = 'patient'
    and status = 'new'
    and storage_path like org_id || '/' || patient_id || '/%'
  );

-- Staff file, label, annotate and share.
create policy documents_update_staff on public.documents for update to authenticated
  using (org_id = public.current_org_id() and public.current_staff_role() is not null)
  with check (org_id = public.current_org_id() and public.current_staff_role() is not null);

-- The file, the patient, the hospital, who sent it and when stay as recorded.
create or replace function public.documents_fixed_fields()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
begin
  if new.storage_path is distinct from old.storage_path
     or new.patient_id is distinct from old.patient_id
     or new.org_id is distinct from old.org_id
     or new.source is distinct from old.source
     or new.uploaded_by is distinct from old.uploaded_by
     or new.uploaded_at is distinct from old.uploaded_at then
    raise exception 'document_origin_is_fixed'
      using errcode = '42501', hint = 'A document can be filed, labelled or shared; its file and whose record it is stay as recorded.';
  end if;
  return new;
end;
$function$;
create trigger documents_fixed_fields before update on public.documents
  for each row execute function public.documents_fixed_fields();

-- Files: staff see their hospital's files; a patient sees a file only if its
-- document is theirs and was shared with them or sent by them.
alter policy patient_documents_read on storage.objects
  using (
    bucket_id = 'patient-documents'
    and (storage.foldername(name))[1] = public.current_org_id()
    and (
      public.current_staff_role() is not null
      or exists (
        select 1 from public.documents d
        where d.storage_path = name
          and d.patient_id = public.current_patient_id()
          and (d.visible_to_patient or d.source = 'patient')
      )
    )
  );

create policy patient_documents_upload_staff on storage.objects for insert to authenticated
  with check (
    bucket_id = 'patient-documents'
    and (storage.foldername(name))[1] = public.current_org_id()
    and public.current_staff_role() is not null
  );

create policy patient_documents_upload_patient on storage.objects for insert to authenticated
  with check (
    bucket_id = 'patient-documents'
    and public.current_staff_role() is null
    and (storage.foldername(name))[1] = public.current_org_id()
    and (storage.foldername(name))[2] = public.current_patient_id()
  );

update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']
 where id = 'patient-documents';
