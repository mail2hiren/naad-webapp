import { test, expect, type Page } from '@playwright/test';

/**
 * Approve visit, demo mode: the doctor said Etoricoxib, pantoprazole, a knee
 * X-ray, ice and "come back in two weeks". Each becomes a draft with the words
 * it came from; Approve all puts them where they belong.
 */
test.use({ timezoneId: 'Asia/Kolkata' });

async function visit(page: Page) {
  await page.goto('/login');
  await page.getByTestId('login-role').selectOption('surgeon');
  await page.getByTestId('login-email').fill('sagar@digiyaan.demo');
  await page.getByTestId('login-password').fill('pass1234');
  await page.getByTestId('login-submit').click();
  await page.getByTestId('my-waiting-row').filter({ hasText: 'Neha Kelkar' }).getByTestId('call-this').click();
  await page.getByTestId('start-dictation').click();
  await page.getByTestId('stop-dictation').click();
  await page.getByRole('button', { name: 'Close' }).click();
  return page.getByTestId('visit-drafts');
}

test('what the doctor said is drafted with its words, and Approve all puts each in its place', async ({ page }) => {
  const drafts = await visit(page);
  const rx = drafts.locator('[data-kind="rx"]');
  await expect(rx).toHaveCount(2);
  await expect(rx.first()).toContainText('Etoricoxib 90 mg');
  await expect(rx.first()).toContainText('0-0-1 · 5 days · After food');
  await expect(rx.first()).toContainText('You said: Etoricoxib 90 ek goli raat ko khane ke baad paanch din');
  await expect(drafts.locator('[data-kind="test"]')).toContainText('X-ray, knee (AP and lateral)');
  await expect(drafts.locator('[data-kind="followUp"]')).toContainText('In 14 days');
  await expect(drafts.locator('[data-kind="advice"]')).toContainText('Ice application, three times a day');

  await drafts.getByTestId('drafts-approve-all').click();
  await expect(page.getByTestId('visit-drafts')).toHaveCount(0);

  // Both medicines are on the prescription (the second did not replace the first).
  await page.getByTestId('tab-prescription').click();
  await expect(page.locator('input[placeholder="Name"]').nth(0)).toHaveValue('Etoricoxib');
  await expect(page.locator('input[placeholder="Name"]').nth(1)).toHaveValue('Pantoprazole');

  // The test is ordered, the follow-up is with the desk, the advice is in the patient's list.
  await page.getByTestId('tab-orders').click();
  const orders = page.getByTestId('orders-panel');
  await expect(orders.getByTestId('order-test').filter({ hasText: 'X-ray, knee (AP and lateral)' })).toContainText('✓');
  await expect(orders).toContainText('Ice application, three times a day');
});

test('a draft can be left out on purpose; it then no longer stops sign-off', async ({ page }) => {
  const drafts = await visit(page);
  await drafts.locator('[data-kind="test"]').getByTestId('draft-dismiss').click();
  await expect(drafts.locator('[data-kind="test"]')).toHaveCount(0);
  await page.getByTestId('tab-session').click();
  await expect(page.getByTestId('facts-left-out')).not.toContainText('knee x-ray');
});
