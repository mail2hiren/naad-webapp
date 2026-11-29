import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Field, inputCls } from './ui';
import { upiLink } from '../lib/upi';

/** A UPI QR code for an exact amount; on a phone the same link opens the patient's UPI app. */
export function UpiQr({ upiId, payee, amount, note, size = 184 }: { upiId: string; payee: string; amount: number; note: string; size?: number }) {
  const link = upiLink({ upiId, payee, amount, note });
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let live = true;
    // Dark modules on a white quiet zone: UPI apps read it in either theme.
    QRCode.toString(link, { type: 'svg', margin: 2, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })
      .then((s) => { if (live) setSvg(s); }).catch(() => { if (live) setSvg(''); });
    return () => { live = false; };
  }, [link]);
  return (
    <div className="flex flex-col items-center" data-testid="upi-qr" data-link={link}>
      <div role="img" aria-label={`UPI QR code to pay ${payee} ₹${amount}`} className="rounded-xl bg-white p-1" style={{ width: size, height: size }}
        dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="mt-1 text-[12px] text-ink-soft text-center">Scan with any UPI app · pays <span className="font-semibold text-ink">{upiId}</span></p>
    </div>
  );
}

/**
 * The desk's UPI box: QR for the amount, then the UPI reference once the
 * patient has paid (seen on the hospital's phone or soundbox). Shown only
 * when UPI is the payment method.
 */
export function UpiCollect({ upiId, payee, amount, note, reference, onReference }: {
  upiId: string | null | undefined; payee: string; amount: number; note: string; reference: string; onReference: (v: string) => void;
}) {
  if (!upiId) {
    return <p className="mt-2 rounded-lg bg-gate-soft px-3 py-2 text-[13px] text-gate" data-testid="upi-missing">The hospital's UPI ID is not set. The admin adds it in Admin › Fees and price list. You can still record a UPI payment.</p>;
  }
  if (!(amount > 0)) return null;
  return (
    <div className="mt-2 rounded-xl border border-line p-3 sm:flex sm:items-start sm:gap-4" data-testid="upi-collect">
      <UpiQr upiId={upiId} payee={payee} amount={amount} note={note} />
      <div className="mt-2 sm:mt-0 flex-1">
        <p className="text-sm text-ink">Ask the patient to scan and pay <span className="font-semibold">₹{amount.toLocaleString('en-IN')}</span>. Save once the money shows on the hospital's phone or soundbox.</p>
        <Field label="UPI reference (UTR), optional">
          <input className={inputCls} inputMode="numeric" value={reference} onChange={(e) => onReference(e.target.value)} placeholder="12-digit number from the payment" data-testid="upi-ref" />
        </Field>
      </div>
    </div>
  );
}
