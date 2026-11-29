-- 0024 — Remove the four "ZZ Smoke Test" patients from the demo hospital (data only).
--
-- Why: an earlier automated smoke test left four test patients in org1; they
-- show up in the live demo's patient list. Owner's go, 2026-11-29.
-- Nothing refers to them except two reception voice transcripts from that
-- test, removed with them. Each delete is limited to these exact ids AND the
-- test name, so no real record can be touched.
--
-- Rollback: not needed (test records with no clinical or billing history).

delete from public.transcripts
 where patient_id in (select id from public.patients
                       where org_id = 'org1' and name = 'ZZ Smoke Test'
                         and id in ('p-1793978830441-okoth', 'p-1793990425769-bpdup', 'p-1793991382893-sq6il', 'p-1793991414775-gtfhs'));

delete from public.patients
 where org_id = 'org1' and name = 'ZZ Smoke Test'
   and id in ('p-1793978830441-okoth', 'p-1793990425769-bpdup', 'p-1793991382893-sq6il', 'p-1793991414775-gtfhs');
