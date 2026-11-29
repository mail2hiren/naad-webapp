import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanRef, isUpiId, upiLink } from '../../src/lib/upi.ts';

test('UPI IDs are checked', () => {
  assert.ok(isUpiId('aayush.nursinghome@okhdfcbank'));
  assert.ok(isUpiId('9876543210@ybl'));
  assert.equal(isUpiId('no at sign'), false);
  assert.equal(isUpiId('x@'), false);
});

test('pay link carries the hospital, exact amount, rupees and a note', () => {
  const l = upiLink({ upiId: 'demohospital@okhdfcbank', payee: 'Naad Demo Hospital', amount: 1200, note: 'Bill R-01004' });
  assert.ok(l.startsWith('upi://pay?'));
  const q = new URLSearchParams(l.slice('upi://pay?'.length));
  assert.equal(q.get('pa'), 'demohospital@okhdfcbank');
  assert.equal(q.get('pn'), 'Naad Demo Hospital');
  assert.equal(q.get('am'), '1200.00');
  assert.equal(q.get('cu'), 'INR');
  assert.equal(q.get('tn'), 'Bill R-01004');
  assert.ok(!l.includes('+'), 'spaces are %20, which every UPI app reads');
});

test('reference numbers lose spaces', () => {
  assert.equal(cleanRef(' 4321 5678 9012 '), '432156789012');
});
