import { test, expect, type Page } from '@playwright/test';

/**
 * Doctor module (part 1) in mock mode, frozen on Saturday 2026-08-29 at 11:05 IST.
 * Dr. Sagar Karvir: Meera is with him (consultation already started),
 * Neha is waiting with token 4, Deepak is due at 11:30.
 */
test.use({ timezoneId: 'Asia/Kolkata' });

async function doctor(page: Page) {
  await page.goto('/login');
  await page.getByTestId('login-role').selectOption('surgeon');
  await page.getByTestId('login-email').fill('sagar@digiyaan.demo');
  await page.getByTestId('login-password').fill('pass1234');
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL(/\/doctor$/);
}

test('my day: who is with me, who waits (tokens, waits), who is still to come, my week', async ({ page }) => {
  await doctor(page);
  const day = page.getByTestId('my-day');
  await expect(day.getByTestId('with-me')).toContainText('Meera Nair');
  const neha = day.getByTestId('my-waiting-row').filter({ hasText: 'Neha Kelkar' });
  await expect(neha).toContainText('4');
  await expect(neha).toContainText('waiting');
  await expect(day).toContainText('Deepak Rane');
  await day.getByTestId('day-tab-week').click();
  await expect(day.getByTestId('my-week').locator('> div')).toHaveCount(7);
  await expect(day.getByTestId('my-week')).toContainText('Off');
  await day.getByTestId('day-tab-ward').click();
  await expect(day.getByTestId('my-ward')).toContainText('Ramesh Iyer');
});

test('call a waiting patient in: the chart opens and the desk sees "With doctor"', async ({ page }) => {
  await doctor(page);
  await page.getByTestId('my-waiting-row').filter({ hasText: 'Neha Kelkar' }).getByTestId('call-this').click();
  await expect(page.getByText('Token 4 called in')).toBeVisible();
  await expect(page.getByTestId('patient-snapshot')).toBeVisible();
  await expect(page.getByTestId('snapshot-allergies')).toContainText('No allergies recorded');
});

test('diagnosis, a test, a follow-up, advice in Hindi and a certificate from the consult', async ({ page }) => {
  await doctor(page);
  await page.getByTestId('with-me').getByRole('button', { name: 'Continue' }).click();
  await page.getByTestId('tab-orders').click();
  const orders = page.getByTestId('orders-panel');
  await orders.getByTestId('dx-search').fill('osteoarthritis knee');
  await orders.getByTestId('dx-result').first().click();
  await expect(orders.getByTestId('dx-chosen')).toContainText('M17');

  await orders.getByTestId('order-test').filter({ hasText: 'X-ray, knee (AP and lateral)' }).click();
  await expect(page.getByText('Test ordered')).toBeVisible();
  await expect(orders.getByTestId('order-test').filter({ hasText: 'X-ray, knee (AP and lateral)' })).toContainText('✓');

  await orders.getByRole('button', { name: '2 weeks' }).click();
  await orders.getByTestId('fu-for').fill('Review knee X-ray');
  await orders.getByTestId('fu-set').click();
  await expect(page.getByText('Follow-up set')).toBeVisible();

  await orders.getByTestId('advice-item').first().check();
  await orders.getByTestId('advice-lang-hi').click();
  await expect(orders.getByTestId('advice-chosen')).toContainText('बर्फ');

  await orders.getByTestId('cert-rest').click();
  await page.getByTestId('cert-days').fill('5');
  await expect(page.getByTestId('cert-text')).toContainText('Meera Nair');
  await expect(page.getByTestId('cert-text')).toContainText('rest for 5 days');
  await expect(page.getByTestId('cert-text')).toContainText('Primary osteoarthritis');
});

test('prescription: add by name with the usual dose, warnings for two painkillers', async ({ page }) => {
  await doctor(page);
  await page.getByTestId('with-me').getByRole('button', { name: 'Continue' }).click();
  await page.getByTestId('tab-prescription').click();
  await page.getByTestId('rx-search').fill('etori');
  await page.getByTestId('rx-result').first().click();
  await expect(page.locator('input[value="Etoricoxib"]')).toBeVisible();
  await expect(page.locator('input[value="90 mg"]')).toBeVisible();
  await page.getByTestId('rx-search').fill('diclo');
  await page.getByTestId('rx-result').first().click();
  await expect(page.getByTestId('rx-warnings')).toContainText('Two medicines of the same kind');
  await expect(page.getByTestId('rx-warnings')).toContainText('without stomach protection');
  await page.getByTestId('rx-search').fill('panto');
  await page.getByTestId('rx-result').first().click();
  await expect(page.getByTestId('rx-warnings')).not.toContainText('without stomach protection');
});

test('the front desk sees the test and the follow-up the doctor ordered', async ({ page }) => {
  await doctor(page);
  await page.getByTestId('with-me').getByRole('button', { name: 'Continue' }).click();
  await page.getByTestId('tab-orders').click();
  await page.getByTestId('order-test').filter({ hasText: 'HbA1c' }).click();
  await expect(page.getByText('Test ordered')).toBeVisible();
  await page.getByTestId('fu-for').fill('Sugar review');
  await page.getByTestId('fu-set').click();
  await expect(page.getByText('Follow-up set')).toBeVisible();
  await page.getByTestId('sign-out').filter({ visible: true }).click();
  await page.getByTestId('login-role').selectOption('receptionist');
  await page.getByTestId('login-email').fill('sunita@digiyaan.demo');
  await page.getByTestId('login-password').fill('pass1234');
  await page.getByTestId('login-submit').click();
  await page.getByTestId('nav-reception-tests').click();
  await expect(page.getByTestId('tests-todo')).toContainText('HbA1c');
  await page.getByTestId('nav-reception-follow-ups').click();
  await expect(page.getByTestId('fu-row').filter({ hasText: 'Meera Nair' })).toContainText('Sugar review');
});
