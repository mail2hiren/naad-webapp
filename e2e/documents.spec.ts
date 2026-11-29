import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Documents both ways (migration 0027), demo mode. Real files go into the
 * (in-memory) store; opening gives a link to the file. No AI reads them.
 */
test.use({ timezoneId: 'Asia/Kolkata' });

const pdf = (name: string) => ({ name, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 demo report') });
// A 1x1 PNG: a photo of a report, the usual way a patient sends one from a phone.
const photo = (name: string) => ({ name, mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') });

async function staff(page: Page, role: string, email: string) {
  await page.goto('/login');
  await page.getByTestId('login-role').selectOption(role);
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill('pass1234');
  await page.getByTestId('login-submit').click();
}

test('a patient sends a report from the app; it waits with the desk and opens', async ({ page }) => {
  await page.goto('/patient');
  await page.getByTestId('patient-login-email').fill('deepak@digiyaan.demo');
  await page.getByTestId('patient-login-password').fill('pass1234');
  await page.getByTestId('patient-login-submit').click();
  await page.getByRole('button', { name: /Reports/ }).first().click();

  const send = page.getByTestId('send-docs');
  await send.getByTestId('send-docs-input').setInputFiles(photo('Knee_MRI_Ruby_Hall.png'));
  await expect(send).toContainText('Knee_MRI_Ruby_Hall.png');
  await send.getByRole('textbox', { name: 'Note' }).fill('MRI from last month');
  await send.getByTestId('send-docs-go').click();
  await expect(page.getByTestId('pt-doc-msg')).toContainText('Sent 1 to the hospital');

  const row = page.getByTestId('pt-docs').getByTestId('doc-row').filter({ hasText: 'Knee_MRI_Ruby_Hall.png' });
  await expect(row).toContainText('sent by you');
  await expect(row).toContainText('With the front desk');
  const popup = page.waitForEvent('popup');
  await row.getByTestId('doc-open').click();
  const tab = await popup;
  await tab.waitForURL(/^blob:/);

  // Files that are not photos or PDFs are refused before upload.
  await send.getByTestId('send-docs-input').setInputFiles({ name: 'notes.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from('x') });
  await expect(page.getByTestId('pt-doc-msg')).toContainText('only photos (JPG, PNG, HEIC) and PDFs');
});

test('the desk files a report from the inbox, and adds and shares a hospital document', async ({ page }) => {
  await staff(page, 'receptionist', 'sunita@digiyaan.demo');
  await page.getByTestId('nav-reception-patients').click();
  const inbox = page.getByTestId('docs-inbox');
  await expect(inbox).toContainText('Ramesh Iyer');
  await expect(inbox).toContainText('MRI from Ruby Hall last week');
  const scan = await new AxeBuilder({ page }).include('[data-testid="docs-inbox"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(scan.violations.map((v) => v.id)).toEqual([]);
  await inbox.getByTestId('inbox-row').first().getByLabel(/Kind of document/).selectOption('xray');
  await inbox.getByTestId('inbox-file').first().click();
  await expect(page.getByText(/is in Ramesh Iyer's record/)).toBeVisible();
  await expect(page.getByTestId('docs-inbox')).toHaveCount(0);

  // Ramesh's record: the filed MRI is there; add a discharge summary and share it.
  await page.getByTestId('patients-search').fill('Ramesh');
  await page.getByTestId('patient-row').filter({ hasText: 'Ramesh Iyer' }).first().click();
  await page.getByRole('tab', { name: /Tests & documents/ }).click();
  const docs = page.getByTestId('record-docs');
  await expect(docs).toContainText('Outside_MRI_hip.pdf');
  await page.getByTestId('send-docs').getByTestId('send-docs-input').setInputFiles(pdf('Discharge_summary.pdf'));
  await page.getByTestId('send-docs-go').click();
  const added = docs.getByTestId('doc-row').filter({ hasText: 'Discharge_summary.pdf' });
  await expect(added).toContainText('Staff only');
  await added.getByTestId('doc-share').click();
  await expect(added).toContainText('Patient can see');
});

test('the doctor opens a report the patient sent and records the result from it (no AI reading)', async ({ page }) => {
  await staff(page, 'surgeon', 'sagar@digiyaan.demo');
  await page.getByTestId('with-me').getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /Lab_report_Aug\.pdf/ }).click();
  const modal = page.getByTestId('doc-modal');
  await expect(modal).toContainText('sent by the patient');
  await expect(modal).toContainText('Sugar test from my local lab');
  await modal.getByTestId('doc-add-result').click();
  await modal.getByTestId('doc-result-test').fill('HbA1c');
  await modal.getByTestId('doc-result-value').fill('HbA1c 7.2%');
  await modal.getByTestId('doc-result-save').click();
  await expect(page.getByText('Result added')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();

  await page.getByTestId('tab-history').click();
  await expect(page.getByTestId('history-timeline')).toContainText('HbA1c 7.2%');
  await page.getByTestId('ask-chart-input').fill('last HbA1c?');
  await page.getByTestId('ask-chart-go').click();
  await expect(page.getByTestId('ask-chart-answer')).toContainText('Latest HbA1c: HbA1c 7.2%');
});
