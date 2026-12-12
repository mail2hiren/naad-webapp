import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Live consult in demo mode: the scripted Hinglish knee visit plays at speed,
 * the Whisperer ticks the two questions that get asked (with the patient's
 * words) and, at Stop, lists the one that was not. Continue recording keeps
 * the same visit.
 */
test.use({ timezoneId: 'Asia/Kolkata' });

async function startVisit(page: Page) {
  await page.goto('/login');
  await page.getByTestId('login-role').selectOption('surgeon');
  await page.getByTestId('login-email').fill('sagar@digiyaan.demo');
  await page.getByTestId('login-password').fill('pass1234');
  await page.getByTestId('login-submit').click();
  await page.getByTestId('my-waiting-row').filter({ hasText: 'Neha Kelkar' }).getByTestId('call-this').click();
  await page.getByTestId('start-dictation').click();
}

test('words appear live, questions tick themselves, and the missing one is shown at stop', async ({ page }) => {
  await startVisit(page);
  const live = page.getByTestId('live-transcript');
  await expect(live).toContainText('Patient: Haan, subah aadha ghanta akdan rehti hai');
  await expect(live).toContainText('You: Namaste');

  const heard = page.getByTestId('whisper-heard');
  await expect(heard).toHaveCount(2);
  await expect(heard.filter({ hasText: 'aadha ghanta' })).toHaveCount(1);

  const scan = await new AxeBuilder({ page }).include('[data-testid="live-transcript"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(scan.violations.map((v) => v.id)).toEqual([]);

  await page.getByTestId('stop-dictation').click();
  await page.getByRole('button', { name: 'Close' }).click();
  const card = page.getByTestId('not-asked');
  await expect(card).toContainText('Radiation of pain');
  await expect(card).not.toContainText('Morning stiffness');

  // Continue recording: same visit, the card goes away while listening.
  await card.getByTestId('not-asked-continue').click();
  await expect(page.getByTestId('not-asked')).toHaveCount(0);
  await expect(page.getByTestId('stop-dictation')).toBeVisible();
  await page.getByTestId('stop-dictation').click();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByTestId('facts-review')).toContainText('Right knee pain');
  await page.getByTestId('not-asked').getByTestId('not-asked-skip').click();
  await expect(page.getByTestId('not-asked')).toHaveCount(0);
});

test('on a phone, the Whisperer is one line at the bottom while recording', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await startVisit(page);
  const strip = page.getByTestId('whisper-strip');
  await expect(strip).toContainText('2 of 3 asked');
  await expect(strip).toContainText('Next: Radiation of pain');
  await strip.getByTestId('whisper-strip-toggle').click();
  await expect(strip).toContainText('Heard: yes, about 30 minutes in the morning');
  await strip.getByTestId('whisper-strip-stop').click();
  await expect(page.getByTestId('whisper-strip')).toHaveCount(0);
  await expect(page.getByText('Check the AI draft before you sign')).toBeVisible();
});

test('on a phone, the Whisperer list shows under the live words, with what is covered, and can be ticked', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startVisit(page);
  const list = page.getByTestId('phone-whisperer');
  await expect(list).toBeVisible();
  await expect(list).toContainText('Radiation of pain');
  await expect(list).toContainText('Joint space alignment on imaging');
  await expect(page.getByTestId('phone-whisperer-count')).toHaveText('2 of 5 covered');
  await expect(list).toContainText('Heard: yes, about 30 minutes in the morning');

  // A check the AI can't hear, ticked by hand.
  await list.getByTestId('phone-whisperer-item').filter({ hasText: 'Joint space alignment on imaging' }).click();
  await expect(page.getByTestId('phone-whisperer-count')).toHaveText('3 of 5 covered');

  await page.getByTestId('whisper-strip-stop').click();
  await expect(page.getByTestId('phone-whisperer')).toHaveCount(0);
});
