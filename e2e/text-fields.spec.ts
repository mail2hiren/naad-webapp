import { test, expect } from '@playwright/test';

// Long text is read in full: text boxes grow with what is in them (no small
// box scrolling inside the page), and bullet points wrap. Enter in a bullet
// starts the next point.
test('the note grows with long text, and Enter starts the next point', async ({ page }) => {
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
  const history = soap.locator('textarea').first();
  await history.fill(Array.from({ length: 12 }, (_, i) => `Line ${i + 1} of a long history the doctor wants to read at a glance.`).join('\n'));
  const fits = async (sel: ReturnType<typeof page.locator>) => sel.evaluate((el: HTMLTextAreaElement) => el.scrollHeight <= el.clientHeight + 2);
  await expect.poll(() => fits(history)).toBe(true);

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
