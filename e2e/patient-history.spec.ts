import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Patient memory, demo mode (frozen 2026-08-29): Meera Nair has three earlier
 * visits with Dr. Sagar, a medicine switch, vitamin D replaced and BP treated.
 */
test.use({ timezoneId: 'Asia/Kolkata' });

test('history: brief at the door, what changed, medicines over time, trends, Ask the chart', async ({ page }) => {
  await page.goto('/login');
  await page.getByTestId('login-role').selectOption('surgeon');
  await page.getByTestId('login-email').fill('sagar@digiyaan.demo');
  await page.getByTestId('login-password').fill('pass1234');
  await page.getByTestId('login-submit').click();
  await page.getByTestId('with-me').getByRole('button', { name: 'Continue' }).click();

  await expect(page.getByTestId('snapshot-brief')).toContainText('Bilateral primary osteoarthritis of knee, Essential hypertension; on Aceclofenac, Pantoprazole, Amlodipine. Last seen 30 days ago');

  await page.getByTestId('tab-history').click();
  const h = page.getByTestId('patient-history');
  await expect(h.getByTestId('history-since')).toContainText('Stopped last time: Cholecalciferol');
  await expect(h.getByTestId('history-since')).toContainText('New result: Vitamin D 31 ng/mL (normal), B12 normal (before: Vitamin D 14 ng/mL (low)');
  const meds = h.getByTestId('history-medicines');
  await expect(meds.locator('li', { hasText: 'Etoricoxib' })).toContainText('Stopped');
  await expect(meds.locator('li', { hasText: 'Aceclofenac' })).toContainText('Current');
  await expect(h.getByTestId('history-trends')).toContainText('158/96 → 150/94 → 142/90 → 148/92 mmHg');
  await expect(h.getByTestId('history-timeline')).toContainText('Grade 3 osteoarthritis, medial compartment');

  await h.getByTestId('ask-chart-input').fill('When did we start Aceclofenac?');
  await h.getByTestId('ask-chart-go').click();
  await expect(h.getByTestId('ask-chart-answer')).toContainText('Aceclofenac was first prescribed on 15 May 2026 and is on the latest prescription');
  await expect(h.getByTestId('ask-chart-answer')).toContainText('From: prescription 15 May 2026');
  await h.getByTestId('ask-chart-input').fill('MRI spine?');
  await h.getByTestId('ask-chart-go').click();
  await expect(h.getByTestId('ask-chart-answer')).toContainText("That is not in this patient's record.");

  const scan = await new AxeBuilder({ page }).include('[data-testid="patient-history"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(scan.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
});
