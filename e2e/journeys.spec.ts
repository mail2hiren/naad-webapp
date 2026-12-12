import { test, expect, type Page } from '@playwright/test';

/**
 * Whole-hospital journeys (docs/specs/e2e-scenarios.md, section A), each in
 * ONE browser page so the demo backend's in-memory data carries across role
 * switches, the way real staff on different devices share one database.
 * Signing out never reloads the page.
 */
test.use({ timezoneId: 'Asia/Kolkata' });

async function login(page: Page, role: string, email: string) {
  if (!page.url().endsWith('/login')) await page.goto('/login');
  await page.getByTestId('login-role').selectOption(role);
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill('pass1234');
  await page.getByTestId('login-submit').click();
}
async function signOut(page: Page) {
  await page.getByTestId('sign-out').click();
  await expect(page).toHaveURL(/\/login$/);
}
async function patientLogin(page: Page, email: string) {
  await page.evaluate(() => { history.pushState({}, '', '/patient'); dispatchEvent(new PopStateEvent('popstate')); });
  await page.getByTestId('patient-login-email').fill(email);
  await page.getByTestId('patient-login-password').fill('pass1234');
  await page.getByTestId('patient-login-submit').click();
}

test('J1 OPD visit, start to home: doctor listens and approves the visit, pharmacy dispenses, desk bills by UPI', async ({ page }) => {
  // Doctor: Neha is waiting with token 4. Call her in, record, review, approve, sign.
  await login(page, 'surgeon', 'sagar@digiyaan.demo');
  await page.getByTestId('my-waiting-row').filter({ hasText: 'Neha Kelkar' }).getByTestId('call-this').click();
  await page.getByTestId('start-dictation').click();
  await expect(page.getByTestId('live-transcript')).toContainText('Patient:');
  await page.getByTestId('stop-dictation').click();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByTestId('facts-review')).toContainText('What was said');
  await page.getByTestId('visit-drafts').getByTestId('drafts-approve-all').click();
  await expect(page.getByTestId('visit-drafts')).toHaveCount(0);
  // The allergy was said but is not in the note: sign-off stops; one tap adds it.
  await page.getByTestId('authorize-route').click();
  await expect(page.getByTestId('left-out-dialog')).toContainText('penicillin');
  await page.getByTestId('left-out-add').click();
  await page.getByTestId('authorize-route').click();
  await expect(page.getByText('Authorized & routed')).toBeVisible();
  await signOut(page);

  // Pharmacy: the approved medicines arrive; prepare, ready, dispense.
  await login(page, 'pharmacist', 'vikram@digiyaan.demo');
  const card = () => page.locator('.bg-surface-2', { hasText: 'Neha Kelkar' }).first();
  await expect(card()).toContainText('Etoricoxib');
  await card().getByTestId('start-preparing').click();
  await card().getByTestId('mark-ready').click();
  await card().getByTestId('dispense').click();
  await page.getByTestId('dispense-save').click();
  await expect(page.getByText('Dispensed', { exact: true })).toBeVisible();
  if (await page.getByTestId('receipt').isVisible()) await page.getByTestId('close-receipt').click();
  await signOut(page);

  // Desk: Neha's visit is waiting to be billed; bill it and take UPI.
  await login(page, 'receptionist', 'sunita@digiyaan.demo');
  await page.getByTestId('nav-reception-billing').click();
  await page.getByTestId('to-bill').filter({ hasText: 'Neha Kelkar' }).getByTestId('bill-visit').click();
  await page.getByTestId('pay-upi').check();
  await page.getByTestId('upi-ref').fill('7788 9900 1122');
  await page.getByTestId('bill-save').click();
  await expect(page.getByTestId('receipt')).toContainText('Neha Kelkar');
  await expect(page.getByTestId('receipt')).toContainText('UPI, ref 778899001122');
});

test('J2 physiotherapy course: referral accepted, home programme, a live session with no prescription, patient sees exercises', async ({ page }) => {
  // Physio accepts Dr. Sagar's referral for Meera and starts a plan.
  await login(page, 'physio', 'jayani@digiyaan.demo');
  await page.getByTestId('nav-physio-caseload').click();
  await page.getByTestId('accept-referral').click();
  await page.getByTestId('save-plan').click();
  await expect(page.getByText('Therapy plan started')).toBeVisible();

  // Kavita: add a home exercise to her programme.
  await page.getByTestId('nav-physio-caseload').click();
  await page.getByTestId('plan-card').filter({ hasText: 'Kavita Deshmukh' }).click();
  await page.getByTestId('programme-pick').selectOption({ label: 'Bird dog' });
  await page.getByTestId('programme-add').click();
  await page.getByTestId('programme-save').click();
  await expect(page.getByText('Home programme saved')).toBeVisible();

  // Rohan's session from Today's patients: the chart knows his therapy so far,
  // the demo plays a physio conversation, and there is no prescription.
  await page.getByTestId('nav-doctor').click();
  await page.getByTestId('my-waiting-row').filter({ hasText: 'Rohan Joshi' }).getByRole('button', { name: /Call (next|in)/ }).click();
  await expect(page.getByTestId('patient-snapshot')).toContainText('3 therapy sessions');
  await expect(page.getByTestId('snapshot-brief')).toContainText('therapy sessions so far');
  await expect(page.getByTestId('tab-prescription')).toHaveCount(0);
  await page.getByTestId('start-dictation').click();
  await expect(page.getByTestId('live-transcript')).toContainText('Flexion ab 115 degree');
  await page.getByTestId('stop-dictation').click();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByTestId('facts-review')).toContainText('Knee flexion 115 degrees');
  const drafts = page.getByTestId('visit-drafts');
  await expect(drafts.locator('[data-kind="rx"]')).toHaveCount(0);
  await expect(drafts.locator('[data-kind="followUp"]')).toContainText('In 3 days');
  await drafts.getByTestId('drafts-approve-all').click();
  // The session record filled itself from the conversation; signing saves it to his plan.
  await expect(page.getByTestId('therapy-session').getByTestId('ts-pain')).toHaveValue('4');
  await page.getByTestId('authorize-route').click();
  await expect(page.getByText(/Session 4 saved to the therapy plan/)).toBeVisible();
  await page.getByTestId('nav-physio-caseload').click();
  await expect(page.getByTestId('plan-card').filter({ hasText: 'Rohan Joshi' })).toContainText('4 of 12');
  await signOut(page);

  // No empty order reached the pharmacy for Rohan.
  await login(page, 'pharmacist', 'vikram@digiyaan.demo');
  await expect(page.getByText('Pending Orders')).toBeVisible();
  await expect(page.locator('.bg-surface-2', { hasText: 'Rohan Joshi' })).toHaveCount(0);
  await signOut(page);

  // Kavita sees her new exercise and progress in her app.
  await patientLogin(page, 'kavita@digiyaan.demo');
  await page.locator('[data-testid="pt-tab-exercises"]:visible, [data-testid="pt-tab-exercises-m"]:visible').first().click();
  await expect(page.getByTestId('my-exercises')).toContainText('Bird dog');
  await expect(page.getByTestId('my-progress')).toBeVisible();
});
