// The free-tier backend sleeps when idle. A request that arrives while it is
// booting must not surface as "the server did not answer": the app wakes it,
// says so, and retries the request once.
const { test, expect } = require('@playwright/test');

const API = 'https://fitness-backend-ly8m.onrender.com';

test.use({ viewport: { width: 390, height: 844 } });

test.describe('sleeping backend', () => {
  test('the login is retried after the instance wakes', async ({ page }) => {
    let loginAttempts = 0;
    let healthCalls = 0;

    await page.addInitScript(() => {
      localStorage.setItem('location-permission-asked', '1');
    });

    await page.route(`${API}/**`, async (route) => {
      const url = route.request().url();
      if (url.includes('/actuator/health')) {
        healthCalls += 1;
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ status: 'UP' }),
        });
      }
      if (url.includes('/auth/login')) {
        loginAttempts += 1;
        if (loginAttempts === 1) {
          // Render's edge while the instance is still booting.
          return route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'Service starting' }),
          });
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            token: 'test-token',
            refreshToken: 'test-refresh',
            user: { id: 'me-1', name: 'Tester' },
          }),
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });

    await page.goto('/');
    await page.getByText('Ya tengo cuenta').click();
    await page.getByPlaceholder('Correo electrónico').fill('tester@example.com');
    await page.getByPlaceholder('Contraseña').fill('Str0ngPassw0rd!');
    await page.getByText('Iniciar sesión').last().click();

    // The retry lands on the authenticated area instead of an error dialog.
    await expect(page.getByText('Esta semana')).toBeVisible({ timeout: 30_000 });
    expect(loginAttempts).toBe(2);
    expect(healthCalls).toBeGreaterThan(0);
  });

  test('a 503 on a read is retried too', async ({ page }) => {
    let mineAttempts = 0;

    await page.addInitScript(() => {
      localStorage.setItem('token', 'test-token');
      localStorage.setItem('refreshToken', 'test-refresh');
      localStorage.setItem('user', JSON.stringify({ id: 'me-1', name: 'Tester' }));
      localStorage.setItem('location-permission-asked', '1');
    });

    await page.route(`${API}/**`, async (route) => {
      const url = route.request().url();
      if (url.includes('/actuator/health')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ status: 'UP' }),
        });
      }
      if (url.includes('/activities/me')) {
        mineAttempts += 1;
        if (mineAttempts === 1) {
          return route.fulfill({ status: 503, body: 'starting' });
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([{
            id: 'a1',
            activityType: 'RUNNING',
            distance: 5000,
            duration: 1500,
            date: new Date().toISOString(),
            user: { id: 'me-1', name: 'Tester' },
          }]),
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });

    await page.goto('/');
    await expect(page.getByText('Recientes')).toBeVisible({ timeout: 30_000 });
    expect(mineAttempts).toBe(2);
  });
});
