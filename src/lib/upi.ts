/**
 * UPI payment links (NPCI "upi://pay" deep links). Any UPI app (GPay,
 * PhonePe, Paytm, BHIM, bank apps) opens them, or scans them as a QR code.
 * Money goes straight to the hospital's own UPI ID: no gateway, no fees.
 * Tests: tests/lib/upi.test.ts.
 */

const UPI_ID = /^[A-Za-z0-9._-]{2,255}@[A-Za-z][A-Za-z0-9]{1,63}$/;

export function isUpiId(v: string): boolean {
  return UPI_ID.test(v.trim());
}

export interface UpiRequest { upiId: string; payee: string; amount: number; note: string }

/** upi://pay?pa=…&pn=…&am=…&cu=INR&tn=… with the amount fixed to two decimals. */
export function upiLink(r: UpiRequest): string {
  const q = new URLSearchParams({
    pa: r.upiId.trim(),
    pn: r.payee.trim().slice(0, 50),
    am: (Math.round(r.amount * 100) / 100).toFixed(2),
    cu: 'INR',
    tn: r.note.trim().slice(0, 50),
  });
  return `upi://pay?${q.toString().replace(/\+/g, '%20')}`;
}

/** A UPI reference (UTR) is 12 digits; other references are kept as typed. */
export function cleanRef(v: string): string {
  return v.replace(/\s+/g, '').slice(0, 64);
}
