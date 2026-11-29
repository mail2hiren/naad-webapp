import { useEffect, useState } from 'react';
import { Btn, Card, Field, SectionHead, inputCls } from '../ui';
import { useClinic } from '../../context/ClinicContext';
import { useOrganization } from '../../hooks/useOrganization';
import { supabase } from '../../lib/supabaseClient';
import { isUpiId } from '../../lib/upi';
import { UpiQr } from '../UpiPay';

/** The hospital's UPI ID: patients pay it by QR at the desk or from the patient app. */
export function UpiSetting() {
  const { orgId, pushToast, logAudit } = useClinic();
  const { org, reload } = useOrganization(orgId);
  const [upi, setUpi] = useState('');
  const [payee, setPayee] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { queueMicrotask(() => { setUpi(org?.upi_id ?? ''); setPayee(org?.upi_payee_name ?? org?.name ?? ''); }); }, [org]);
  const valid = upi.trim() === '' || isUpiId(upi);
  async function save() {
    setSaving(true);
    const { error } = await supabase.rpc('set_org_payment_details', { p_upi_id: upi.trim(), p_payee_name: payee.trim() });
    setSaving(false);
    if (error) { pushToast({ tone: 'critical', title: 'Could not save', detail: error.message }); return; }
    await logAudit('admin-upi-id', upi.trim() || 'removed');
    pushToast({ tone: 'ok', title: 'UPI ID saved', detail: upi.trim() || 'UPI payments switched off' });
    await reload();
  }
  return (
    <Card className="mb-6" data-testid="upi-setting">
      <SectionHead title="UPI payments" desc="Patients pay by scanning a QR code at the desk or from the patient app. Money goes straight to this UPI ID: no gateway, no fees." />
      <div className="grid gap-4 md:grid-cols-[1fr_auto]">
        <div>
          <Field label="Hospital UPI ID"><input className={inputCls} value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="e.g. yourhospital@okhdfcbank" data-testid="upi-id" /></Field>
          {!valid && <p className="mt-1 text-[13px] font-semibold text-danger">That does not look like a UPI ID (name@bank).</p>}
          <Field label="Name shown in the patient's UPI app"><input className={inputCls} value={payee} onChange={(e) => setPayee(e.target.value)} data-testid="upi-payee" /></Field>
          <Btn variant="glow" className="mt-3" data-testid="upi-save" disabled={saving || !valid || (upi.trim() !== '' && payee.trim().length < 2)} onClick={save}>Save</Btn>
          <p className="mt-2 text-[12px] text-ink-faint">Use the hospital's business UPI ID (from your bank or a merchant app), so payments arrive with a soundbox or SMS the desk can check.</p>
        </div>
        {org?.upi_id && <UpiQr upiId={org.upi_id} payee={org.upi_payee_name || org.name} amount={1} note="Test payment" size={148} />}
      </div>
    </Card>
  );
}
