import { test, expect } from '@playwright/test';

// Long notes stay compact but easy to use: a short note fits with no scroll;
// a long one scrolls inside a ~12-line box that says how much more there is,
// opens in full in place ("Show all"), or full screen ("Open large").
// Bullet points wrap, and Enter starts the next point.
test('long notes: fits when short, "more lines" and Show all when long, Open large to edit; Enter adds a point', async ({ page }) => {
  await page.goto('/login');
  await page.getByTestId('login-role').selectOption('surgeon');
  await page.getByTestId('login-email').fill('sagar@digiyaan.demo');
  await page.getByTestId('login-password').fill('pass1234');
  await page.getByTestId('login-submit').click();
  await page.getByTestId('my-waiting-row').filter({ hasText: 'Neha Kelkar' }).getByTestId('call-this').click();
  await page.getByTestId('start-dictation').click();
  await page.getByTestId('stop-dictation').click();
  await page.getByRole('button', { name: 'Close' }).click();

  const soap = page.getByTestId('soap-section');
  const history = page.getByTestId('note-history');
  const fits = async (sel: ReturnType<typeof page.locator>) => sel.evaluate((el: HTMLTextAreaElement) => el.scrollHeight <= el.clientHeight + 2);
  await history.fill('Knee pain for two weeks, worse on stairs.');
  await expect.poll(() => fits(history)).toBe(true);
  await expect(soap.getByTestId('note-show-all')).toHaveCount(0);

  await history.fill(Array.from({ length: 30 }, (_, i) => `Line ${i + 1} of a long history the doctor wants to read at a glance.`).join('\n'));
  const more = soap.getByTestId('note-show-all');
  await expect(more).toContainText(/Show all/);
  expect(await fits(history)).toBe(false);
  // From the top, it says how much more there is below.
  await history.evaluate((el: HTMLTextAreaElement) => { el.scrollTop = 0; el.dispatchEvent(new Event('scroll')); });
  await expect(more).toContainText(/↓ \d+ more lines · Show all/);
  await more.click();
  await expect.poll(() => fits(history)).toBe(true);
  await expect(more).toHaveText('Show less');
  await more.click();

  await soap.getByTestId('note-open-large').first().click();
  const large = page.getByTestId('note-large');
  await expect(large.locator('textarea')).toBeFocused();
  await large.locator('textarea').press('End');
  await large.locator('textarea').pressSequentially(' Added in the large editor.');
  await page.getByTestId('note-large-done').click();
  await expect(large).toHaveCount(0);
  await expect(history).toHaveValue(/Added in the large editor\.$/);

  await soap.getByTestId('bullet-add').first().click();
  const first = soap.getByTestId('bullet-input').first();
  await expect(first).toBeFocused();
  const long = 'Tenderness over the medial joint line with mild effusion, McMurray positive on the medial side, no ligament laxity';
  await first.fill(long);
  await expect.poll(() => fits(first)).toBe(true);
  await first.press('Enter');
  await expect(soap.getByTestId('bullet-input')).toHaveCount(2);
  await expect(soap.getByTestId('bullet-input').nth(1)).toBeFocused();
  await expect(first).toHaveValue(long);
});
