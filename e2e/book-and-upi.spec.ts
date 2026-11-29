import { test, expect, type Page } from '@playwright/test';

/** Booking from the patient list (doctor's week and day, or the full calendar) and UPI payments. Mock mode, frozen Sat 2026-08-29 11:05 IST. */
test.use({ timezoneId: 'Asia/Kolkata' });

async function login(page: Page, role: string, email: string) {
  await page.goto('/login');
  await page.getByTestId('login-role').selectOption(role);
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill('pass1234');
  await page.getByTestId('login-submit').click();
}

test('book from the patient list, seeing the doctor\'s week and day', async ({ page }) => {
  await login(page, 'receptionist', 'sunita@digiyaan.demo');
  await page.getByTestId('nav-reception-patients').click();
  await page.getByTestId('patients-search').fill('Priya');
  await page.getByTestId('patient-item').filter({ hasText: 'Priya Sharma' }).getByTestId('list-book').click();
  await expect(page.getByTestId('picked-patient')).toContainText('Priya Sharma');
  await page.getByTestId('bk-doctor').selectOption('pr-surgeon');
  // The week strip: Sunday is off; Monday has free times.
  const week = page.getByTestId('bk-week-day');
  await expect(week).toHaveCount(7);
  await expect(week.filter({ hasText: 'Sun' })).toContainText('Off');
  // The doctor's day shows who is booked and what is free.
  await page.getByTestId('bk-show-day').click();
  const dayList = page.getByTestId('bk-day');
  await expect(dayList).toContainText('Booked: Deepak Rane');
  await expect(dayList).toContainText('Gone');
  await page.getByTestId('bk-day-free').first().click();
  await page.getByTestId('bk-save').click();
  await expect(page.getByText('Appointment booked')).toBeVisible();
});

test('or pick the time on the full calendar for that patient', async ({ page }) => {
  await login(page, 'receptionist', 'sunita@digiyaan.demo');
  await page.getByTestId('nav-reception-patients').click();
  await page.getByTestId('patients-search').fill('Neha');
  await page.getByTestId('patient-item').filter({ hasText: 'Neha Kelkar' }).getByTestId('list-book').click();
  await page.getByTestId('bk-on-calendar').click();
  await expect(page.getByTestId('book-for-banner')).toContainText('Booking for Neha Kelkar');
  await page.getByTestId('doctor-column').filter({ hasText: 'Dr. Jayani Bhatt' }).getByTestId('free-slot').first().click();
  await expect(page.getByTestId('picked-patient')).toContainText('Neha Kelkar');
  await page.getByTestId('bk-save').click();
  await expect(page.getByTestId('book-for-banner')).toHaveCount(0);
  await expect(page.getByTestId('doctor-column').filter({ hasText: 'Dr. Jayani Bhatt' }).getByTestId('appt-card').filter({ hasText: 'Neha Kelkar' })).toBeVisible();
});

test('take a payment by UPI QR with its reference; the receipt shows it', async ({ page }) => {
  await login(page, 'receptionist', 'sunita@digiyaan.demo');
  await page.getByTestId('nav-reception-billing').click();
  await page.getByTestId('bills-all').click();
  const row = page.getByTestId('bill-row').filter({ hasText: 'R-01002' });
  await row.getByTestId('take-payment').click();
  await page.getByTestId('pay-upi').check();
  const qr = page.getByTestId('upi-qr');
  await expect(qr).toHaveAttribute('data-link', /^upi:\/\/pay\?pa=naaddemo%40okhdfcbank&pn=Naad%20Demo%20Hospital&am=2400\.00&cu=INR/);
  await expect(qr.locator('svg')).toBeVisible();
  await page.getByTestId('upi-ref').fill('4321 5678 9012');
  await page.getByTestId('pay-save').click();
  await expect(row).toContainText('Paid');
  await row.getByTestId('open-receipt').click();
  await expect(page.getByTestId('receipt')).toContainText('UPI, ref 432156789012');
});

test('the admin sets the hospital UPI ID; a patient pays a bill from the app', async ({ page }) => {
  await login(page, 'admin', 'raj@digiyaan.demo');
  await page.getByTestId('nav-admin-fees').click();
  await expect(page.getByTestId('upi-id')).toHaveValue('naaddemo@okhdfcbank');
  await page.getByTestId('upi-id').fill('not a upi id');
  await expect(page.getByTestId('upi-save')).toBeDisabled();
  await page.getByTestId('upi-id').fill('aayush.nursing@okhdfcbank');
  await page.getByTestId('upi-save').click();
  await expect(page.getByText('UPI ID saved')).toBeVisible();

  await page.getByTestId('sign-out').filter({ visible: true }).click();
  await page.evaluate(() => { history.pushState({}, '', '/patient'); dispatchEvent(new PopStateEvent('popstate')); });
  await page.getByTestId('patient-login-email').fill('kavita@digiyaan.demo');
  await page.getByTestId('patient-login-password').fill('pass1234');
  await page.getByTestId('patient-login-submit').click();
  await page.getByTestId('pt-tab-bills-m').or(page.getByTestId('pt-tab-bills')).first().click();
  await page.getByTestId('pt-bill').filter({ hasText: 'R-01002' }).getByTestId('pt-bill-pay').click();
  await expect(page.getByTestId('pt-pay-app')).toHaveAttribute('href', /^upi:\/\/pay\?pa=aayush\.nursing%40okhdfcbank.*am=2400\.00/);
  await expect(page.getByTestId('pt-pay').getByTestId('upi-qr')).toBeVisible();
});

test('on a day off, the booking window opens on the doctor\'s next working day', async ({ page }) => {
  await login(page, 'receptionist', 'sunita@digiyaan.demo');
  await page.getByTestId('nav-reception-calendar').click();
  await page.getByTestId('cal-next').click(); // Sunday 30 Aug: nobody works
  await page.getByTestId('book-new').click();
  await expect(page.getByTestId('bk-date')).toHaveValue('2026-08-31');
  await expect(page.getByTestId('bk-slot').first()).toBeVisible();
  await page.getByTestId('bk-show-day').click();
  await expect(page.getByTestId('bk-show-day')).toHaveText('Whole day');
});
