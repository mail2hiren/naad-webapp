import { test, expect } from '@playwright/test';

/** Patients sign in from the same sign-in screen as staff: choosing
 * Patient takes them to the patient app's own sign-in, email carried over. */
test('choosing Patient on the sign-in screen opens the patient sign-in and the patient app', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByTestId('login-role').locator('option', { hasText: 'Patient' })).toHaveCount(1);
  await page.getByTestId('login-email').fill('deepak@digiyaan.demo');
  await page.getByTestId('login-role').selectOption('patient');

  await expect(page).toHaveURL(/\/patient/);
  await expect(page.getByTestId('patient-login-email')).toHaveValue('deepak@digiyaan.demo');
  await page.getByTestId('patient-login-password').fill('pass1234');
  await page.getByTestId('patient-login-submit').click();
  await expect(page.getByRole('button', { name: /Reports/ }).first()).toBeVisible();
});

test('the two sign-in pages link to each other', async ({ page }) => {
  await page.goto('/login');
  await page.getByTestId('to-patient-app').click();
  await expect(page.getByTestId('patient-login-email')).toBeVisible();
  await expect(page.getByTestId('forgot-password')).toBeVisible();
  await page.getByTestId('to-staff-sign-in').click();
  await expect(page.getByTestId('login-form')).toBeVisible();
});
