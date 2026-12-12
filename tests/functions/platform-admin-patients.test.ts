// Patient app passwords in platform-admin: only a super admin may list patient
// logins or set a patient's password; the password is used as typed, checked
// for length, and never written to the audit log or returned.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle, type Deps } from '../../supabase/functions/platform-admin/handler.ts';

type Row = Record<string, unknown>;

function world(caller: 'owner' | 'hospital-admin' | 'doctor') {
  const db: Record<string, Row[]> = {
    platform_admins: [{ auth_user_id: 'u-owner', name: 'Owner' }],
    practitioners: [
      { auth_user_id: 'u-hadmin', name: 'Hospital Admin', role: 'admin', org_id: 'org1', active: true },
      { auth_user_id: 'u-doc', name: 'Dr. Sagar', role: 'surgeon', org_id: 'org1', active: true },
    ],
    patients: [
      { id: 'pt-1', org_id: 'org1', name: 'Deepak Rane', mrn: 'MRN-1', auth_user_id: 'u-pt1' },
      { id: 'pt-2', org_id: 'org1', name: 'Asha No-App', mrn: null, auth_user_id: null },
      { id: 'pt-3', org_id: 'org2', name: 'Other Org', mrn: null, auth_user_id: 'u-pt3' },
    ],
    platform_audit: [],
  };
  const passwords: Record<string, string> = {};
  const emails: Record<string, string> = { 'u-pt1': 'deepak@digiyaan.demo', 'u-pt3': 'other@x.demo' };
  const userId = { owner: 'u-owner', 'hospital-admin': 'u-hadmin', doctor: 'u-doc' }[caller];

  function query(table: string) {
    let rows = [...(db[table] ?? [])];
    const q = {
      select: () => q,
      eq: (k: string, v: unknown) => { rows = rows.filter((r) => r[k] === v); return q; },
      order: () => q,
      maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
      insert: async (r: Row) => { (db[table] ??= []).push(r); return { error: null }; },
      then: (res: (v: { data: Row[]; error: null }) => unknown) => Promise.resolve({ data: rows, error: null }).then(res),
    };
    return q;
  }
  const client = {
    from: query,
    auth: {
      getUser: async () => ({ data: { user: { id: userId } }, error: null }),
      admin: {
        getUserById: async (id: string) => ({ data: { user: emails[id] ? { id, email: emails[id] } : null }, error: null }),
        updateUserById: async (id: string, a: { password?: string }) => { if (a.password) passwords[id] = a.password; return { data: {}, error: null }; },
      },
    },
  };
  const deps: Deps = { env: (k) => ({ SUPABASE_URL: 'http://x', SUPABASE_SERVICE_ROLE_KEY: 'k' } as Record<string, string>)[k], createClient: () => client, randomBytes: (n) => new Uint8Array(n) };
  const call = async (body: Row) => {
    const res = await handle(new Request('http://x/platform-admin', { method: 'POST', headers: { authorization: 'Bearer jwt' }, body: JSON.stringify(body) }), deps);
    return { status: res.status, body: await res.json() as Row };
  };
  return { db, passwords, call };
}

test('a super admin lists the patients who have an app login, with their email', async () => {
  const w = world('owner');
  const r = await w.call({ action: 'list_patient_logins', orgId: 'org1' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.patients, [{ id: 'pt-1', name: 'Deepak Rane', mrn: 'MRN-1', email: 'deepak@digiyaan.demo' }]);
});

test('a super admin sets a patient password exactly as typed; it is audited without the password', async () => {
  const w = world('owner');
  const r = await w.call({ action: 'set_patient_password', patientId: 'pt-1', password: ' Typed by owner 1 ' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true });
  assert.equal(w.passwords['u-pt1'], ' Typed by owner 1 ');
  assert.equal(w.db.platform_audit.length, 1);
  assert.equal(w.db.platform_audit[0].action, 'set_patient_password');
  assert.ok(!JSON.stringify(w.db.platform_audit).includes('Typed by owner'));
});

test('a short password, a patient with no login, or an unknown patient is refused', async () => {
  const w = world('owner');
  assert.equal((await w.call({ action: 'set_patient_password', patientId: 'pt-1', password: 'short' })).status, 400);
  assert.equal((await w.call({ action: 'set_patient_password', patientId: 'pt-2', password: 'long enough' })).status, 409);
  assert.equal((await w.call({ action: 'set_patient_password', patientId: 'nope', password: 'long enough' })).status, 404);
  assert.equal(Object.keys(w.passwords).length, 0);
});

for (const who of ['hospital-admin', 'doctor'] as const) {
  test(`a ${who} cannot list patient logins or set a patient password`, async () => {
    const w = world(who);
    assert.equal((await w.call({ action: 'list_patient_logins', orgId: 'org1' })).status, 403);
    assert.equal((await w.call({ action: 'set_patient_password', patientId: 'pt-1', password: 'long enough' })).status, 403);
    assert.equal(Object.keys(w.passwords).length, 0);
  });
}
