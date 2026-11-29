-- 0023 — UPI payments: the hospital's UPI ID for QR / pay links, and the UPI reference on a payment.
--
-- Why: the front desk shows the patient a UPI QR code for the exact amount
-- (any UPI app: GPay, PhonePe, Paytm, BHIM), and the patient app has a
-- "Pay by UPI" button. Money goes straight to the hospital's own UPI ID; no
-- payment gateway, no fees, nothing to pay Naad. The desk confirms the
-- payment on its phone/soundbox and records the UPI reference (UTR) on the bill.
--
-- organizations: upi_id (e.g. aayushnursinghome@okhdfcbank), upi_payee_name
--   (the name the patient's UPI app shows). Readable as before by the
--   hospital's own staff and patients (org_read).
-- bills: payment_ref (UPI transaction reference / UTR, or card slip number).
-- set_org_payment_details(upi_id, payee_name) (new): the hospital admin sets
--   only these two fields. Hospitals still cannot change anything else on
--   their organization row (plan, seats, budget stay with DigiYaan).
--
-- Rollback:
--   drop function public.set_org_payment_details(text, text);
--   alter table public.bills drop column payment_ref;
--   alter table public.organizations drop column upi_id, drop column upi_payee_name;

alter table public.organizations
  add column upi_id text check (upi_id is null or upi_id ~ '^[A-Za-z0-9._-]{2,255}@[A-Za-z][A-Za-z0-9]{1,63}$'),
  add column upi_payee_name text check (upi_payee_name is null or length(upi_payee_name) between 2 and 80);

alter table public.bills add column payment_ref text check (payment_ref is null or length(payment_ref) <= 64);

create or replace function public.set_org_payment_details(p_upi_id text, p_payee_name text)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if public.current_staff_role() is distinct from 'admin' then
    raise exception 'admins_only' using errcode = '42501', hint = 'Only the hospital admin sets the UPI ID.';
  end if;
  update public.organizations
     set upi_id = nullif(trim(p_upi_id), ''), upi_payee_name = nullif(trim(p_payee_name), '')
   where id = public.current_org_id();
end;
$function$;

revoke all on function public.set_org_payment_details(text, text) from public, anon;
grant execute on function public.set_org_payment_details(text, text) to authenticated;
