import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Phase A review tray, mock mode. The demo runs the REAL ambient-facts
 * handler (consent, hospital/role checks, evidence check) on a canned
 * Hinglish knee consultation; one canned fact (fever) is invented on purpose.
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
  await page.getByTestId('stop-dictation').click();
  await page.getByRole('button', { name: 'Close' }).click();
  const tray = page.getByTestId('facts-review');
  await expect(tray).toContainText('What was said');
  return tray;
}

test('facts come with evidence; an invented one is set aside; accepted facts go into the note', async ({ page }) => {
  const tray = await startVisit(page);
  await expect(tray).toContainText('Right knee pain (2 months)');
  await expect(tray.getByTestId('facts-unverified')).toContainText('Fever');
  await expect(tray.getByTestId('facts-contradictions')).toContainText('New allergy mentioned: penicillin');
  await expect(tray.getByTestId('facts-left-out')).toContainText('must be in the note before you sign');

  const allergy = tray.getByTestId('fact-row').filter({ hasText: 'Allergy: penicillin' });
  await allergy.getByRole('button', { name: 'Evidence' }).click();
  await expect(allergy).toContainText('Patient said (turn 12)');
  await expect(allergy.locator('mark')).toHaveText('penicillin se pura sharir pe rash aa gaya tha');

  const swelling = tray.getByTestId('fact-row').filter({ hasText: 'Mild swelling' });
  await swelling.getByRole('button', { name: 'Reject' }).click();
  await expect(swelling).toContainText('Rejected');

  await expect(page.getByTestId('fact-row').filter({ hasText: 'Crepitus' })).toBeVisible();
  const scan = await new AxeBuilder({ page }).include('[data-testid="facts-review"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(scan.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ") + " " + n.failureSummary).join(" | ")}`)).toEqual([]);

  await tray.getByTestId('facts-accept-all').click();
  await tray.getByTestId('facts-add-to-note').click();
  await expect(page.getByText(/facts added to the note/)).toBeVisible();
  const soap = page.getByTestId('soap-section');
  await expect(soap.locator('textarea').first()).toHaveValue(/Allergy: penicillin \(rash all over the body\)/);
  await expect(soap.locator('textarea').first()).not.toHaveValue(/swelling/i);
  await expect(soap.getByRole('textbox', { name: 'Examination finding 1', exact: true })).toHaveValue('Crepitus');
  await expect(tray.getByTestId('facts-left-out')).toHaveCount(0);

  // Nothing serious is missing, so sign-off goes straight through.
  await page.getByTestId('authorize-route').click();
  await expect(page.getByText('Authorized & routed')).toBeVisible();
});

test('sign-off stops when an allergy or medicine said aloud is missing; one tap adds them', async ({ page }) => {
  await startVisit(page);
  await page.getByTestId('authorize-route').click();
  const dialog = page.getByTestId('left-out-dialog');
  await expect(dialog).toContainText('Allergy: penicillin');
  await expect(dialog).toContainText('etoricoxib');
  await dialog.getByTestId('left-out-add').click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('soap-section').locator('textarea').first()).toHaveValue(/Allergy: penicillin/);
  await page.getByTestId('authorize-route').click();
  await expect(page.getByText('Authorized & routed')).toBeVisible();
});
