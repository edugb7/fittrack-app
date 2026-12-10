// E2E for the biometric lock on the web build.
//
// Web has no Face ID / fingerprint API, so the contract these tests protect is
// the fallback: the app must never lock itself out and the option must be
// offered with a reason it cannot be used, instead of a switch that silently
// does nothing.
const { test, expect } = require('@playwright/test');
const { waitForApp } = require('./helpers');

const API = 'https://fitness-backend-ly8m.onrender.com';

async function mockBackend(page) {
  await page.route(`${API}/**`, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
}

async function login(page) {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'test-token');
    localStorage.setItem('refreshToken', 'test-refresh');
    localStorage.setItem('user', JSON.stringify({ name: 'Tester' }));
    // The location rationale is a one-off dialog; the suite is not about it.
    localStorage.setItem('location-permission-asked', '1');
  });
  await mockBackend(page);
  await page.goto('/');
  await waitForApp(page);
}

async function openSettings(page) {
  await page.getByRole('tab', { name: /Perfil/i }).click();
  await page.getByText('Ajustes', { exact: true }).first().click();
  await expect(page.getByText('Desbloqueo biométrico')).toBeVisible({ timeout: 10_000 });
}

test.use({ viewport: { width: 390, height: 844 } });

test.describe('biometric lock', () => {
  test('a stored preference never locks the web build', async ({ page }) => {
    await page.addInitScript(() => {
      // Simulates an athlete who enabled the lock on their phone and then opens
      // the web app: the preference is stored but there is no sensor here.
      localStorage.setItem('biometricLockEnabled', 'true');
    });

    await login(page);

    await waitForApp(page);

    await expect(page.getByText('Desbloquea FitTrack')).toHaveCount(0);
  });

  test('settings explains why the option is unavailable', async ({ page }) => {
    await login(page);
    await openSettings(page);

    await expect(page.getByText(/Este dispositivo no tiene sensor de huellas/i)).toBeVisible();

    // react-native-web renders the testID on a wrapper, so the real control is
    // the checkbox input inside it.
    const toggle = page.getByTestId('biometric-lock-switch').getByRole('switch');
    await expect(toggle).toBeDisabled();
  });

  test('signing out clears the lock so the next start is clean', async ({ page }) => {
    await login(page);

    const stored = await page.evaluate(() => localStorage.getItem('biometricLockEnabled'));
    expect(stored).toBeNull();
  });
});
