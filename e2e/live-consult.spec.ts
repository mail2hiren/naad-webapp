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
  await expect(card).toContainText('Does the pain travel down into your leg?');
  await expect(card).not.toContainText('stiff in the morning');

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
  await expect(strip).toContainText('Next: Does the pain travel down into your leg?');
  await strip.getByTestId('whisper-strip-toggle').click();
  await expect(strip).toContainText('Heard: yes, about 30 minutes in the morning');
  await strip.getByTestId('whisper-strip-stop').click();
  await expect(page.getByTestId('whisper-strip')).toHaveCount(0);
  await expect(page.getByText('Check the AI draft before you sign')).toBeVisible();
});

test('on a phone, the Whisperer shows one whole question at a time under the live words, and moves on once it is asked', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startVisit(page);
  const card = page.getByTestId('phone-whisperer');
  const next = page.getByTestId('phone-whisperer-next');
  await expect(card).toBeVisible();
  // The two questions the doctor asks in the demo are heard, so the third comes up, whole.
  await expect(page.getByTestId('phone-whisperer-count')).toHaveText('2 of 5 covered');
  await expect(next).toContainText('Ask next');
  await expect(next).toContainText('Does the pain travel down into your leg?');
  await expect(page.getByTestId('phone-whisperer-last')).toContainText('Last answer:');

  // Asked by hand: the next item comes up (a check, once the questions are done).
  await page.getByTestId('phone-whisperer-done').click();
  await expect(page.getByTestId('phone-whisperer-count')).toHaveText('3 of 5 covered');
  await expect(next).toContainText('Check next');
  await expect(next).toContainText('Check the joint space and alignment on the X-ray.');

  // Later puts it at the back.
  await page.getByTestId('phone-whisperer-later').click();
  await expect(next).toContainText('Check for numbness, tingling or weakness below the joint.');

  // See all: what is covered, with the patient's answers.
  await page.getByTestId('phone-whisperer-all').click();
  await expect(card).toContainText('Heard: yes, about 30 minutes in the morning');
  await expect(card.getByTestId('phone-whisperer-item')).toHaveCount(5);

  await page.getByTestId('whisper-strip-stop').click();
  await expect(page.getByTestId('phone-whisperer')).toHaveCount(0);
});

test('on a phone, after Stop, the review goes one step at a time from the bar at the bottom', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startVisit(page);
  await expect(page.getByTestId('phone-whisperer-count')).toHaveText('2 of 5 covered');
  await page.getByTestId('whisper-strip-stop').click();
  await page.getByRole('button', { name: 'Close' }).click();

  const bar = page.getByTestId('review-steps');
  await expect(bar.getByTestId('review-current')).toContainText('Not asked yet');
  await expect(bar.getByTestId('review-next')).toContainText('Check the facts');
  await bar.getByTestId('review-next').click();
  await expect(bar.getByTestId('review-current')).toContainText('Check the facts');
  await expect(page.getByTestId('facts-review')).toBeInViewport();
  await bar.getByTestId('review-back').click();
  await expect(bar.getByTestId('review-current')).toContainText('Not asked yet');

  // Walk to the end: the last step is signing.
  for (let n = 0; n < 6 && await bar.getByTestId('review-next').count(); n++) await bar.getByTestId('review-next').click();
  await expect(bar.getByTestId('review-current')).toContainText('Sign and finish');
  await expect(page.getByTestId('sign-card')).toBeInViewport();
});
