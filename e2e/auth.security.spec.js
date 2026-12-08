// Security-focused E2E tests for the web client.
//
// The backend is mocked per test: these tests verify the *client* security
// behaviour (input validation, credential handling, refresh rules) without
// depending on a live server.
const { test, expect } = require('@playwright/test');

const API = 'https://fitness-backend-ly8m.onrender.com';

const user = { id: 'u-1', email: 'athlete@fittrack.test', name: 'Athlete' };

/** Routes every backend call so a test never reaches the network. */
async function mockBackend(page, { loginStatus = 200 } = {}) {
  const calls = { login: 0, refresh: 0, register: 0 };

  await page.route(`${API}/**`, async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/auth/login')) {
      calls.login += 1;
      if (loginStatus !== 200) {
        await route.fulfill({
          status: loginStatus,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Credenciales incorrectas' }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ token: 'access-1', refreshToken: 'refresh-1', user }),
      });
      return;
    }

    if (url.includes('/auth/register')) {
      calls.register += 1;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ token: 'access-1', refreshToken: 'refresh-1', user }),
      });
      return;
    }

    if (url.includes('/auth/refresh')) {
      calls.refresh += 1;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ token: 'access-2', refreshToken: 'refresh-2', user }),
      });
      return;
    }

    // Everything else: an empty, valid payload so screens render.
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: method === 'GET' ? '[]' : '{}',
    });
  });

  return calls;
}

/**
 * Clicks an element that opens a browser dialog.
 *
 * The dialog blocks the click, so it must be dismissed from a listener
 * registered *before* the click; otherwise the action never completes.
 */
async function clickExpectingDialog(page, locator) {
  let message = '';
  const handled = new Promise((resolve) => {
    page.once('dialog', async (dialog) => {
      message = dialog.message();
      await dialog.dismiss();
      resolve();
    });
  });

  await locator.click();
  await handled;
  return message;
}

test.describe('authentication security', () => {
  test('the welcome screen offers both entry points', async ({ page }) => {
    await mockBackend(page);
    await page.goto('/');

    await expect(page.getByText('Crear cuenta gratis')).toBeVisible();
    await expect(page.getByText('Ya tengo cuenta')).toBeVisible();
  });

  test('a weak password is rejected before any request is sent', async ({ page }) => {
    const calls = await mockBackend(page);
    await page.goto('/');

    await page.getByText('Crear cuenta gratis').click();
    await page.getByPlaceholder('Nombre completo').fill('Athlete');
    await page.getByPlaceholder('Correo electrónico').fill('athlete@fittrack.test');
    await page.getByPlaceholder('Contraseña (mín. 8, letra y número)').fill('short');
    await page.getByPlaceholder('Confirmar contraseña').fill('short');

    const message = await clickExpectingDialog(page, page.getByText('Crear mi cuenta'));

    expect(message).toContain('al menos 8 caracteres');
    // The client must not call the backend with a password it already rejected.
    expect(calls.register).toBe(0);
  });

  test('a password without a digit is rejected before any request is sent', async ({ page }) => {
    const calls = await mockBackend(page);
    await page.goto('/');

    await page.getByText('Crear cuenta gratis').click();
    await page.getByPlaceholder('Nombre completo').fill('Athlete');
    await page.getByPlaceholder('Correo electrónico').fill('athlete@fittrack.test');
    await page.getByPlaceholder('Contraseña (mín. 8, letra y número)').fill('onlyletters');
    await page.getByPlaceholder('Confirmar contraseña').fill('onlyletters');

    const message = await clickExpectingDialog(page, page.getByText('Crear mi cuenta'));

    expect(message).toContain('letra y un número');
    expect(calls.register).toBe(0);
  });

  test('a successful login stores the session and leaves the auth flow', async ({ page }) => {
    const calls = await mockBackend(page);
    await page.goto('/');

    await page.getByText('Ya tengo cuenta').click();
    await page.getByPlaceholder('Correo electrónico').fill('athlete@fittrack.test');
    await page.getByPlaceholder('Contraseña').fill('Str0ngPassw0rd');
    await page.getByText('Iniciar sesión').last().click();

    await expect(page.getByText('¿Qué harás hoy?')).toBeVisible({ timeout: 20_000 });
    expect(calls.login).toBe(1);

    // Both credentials are persisted (access + refresh token).
    const storage = await page.evaluate(() => ({
      token: window.localStorage.getItem('token'),
      refresh: window.localStorage.getItem('refreshToken'),
    }));
    expect(storage.token).toBeTruthy();
    expect(storage.refresh).toBeTruthy();
  });

  test('a failed login reports the error and never attempts a refresh', async ({ page }) => {
    const calls = await mockBackend(page, { loginStatus: 401 });
    await page.goto('/');

    await page.getByText('Ya tengo cuenta').click();
    await page.getByPlaceholder('Correo electrónico').fill('athlete@fittrack.test');
    await page.getByPlaceholder('Contraseña').fill('Wr0ngPassw0rd');

    const message = await clickExpectingDialog(
      page,
      page.getByText('Iniciar sesión').last(),
    );

    expect(message).toContain('Credenciales incorrectas');
    // Auth endpoints must never trigger the refresh interceptor.
    expect(calls.refresh).toBe(0);
  });
});
