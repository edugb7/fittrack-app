// Security-focused E2E tests for the web client.
//
// The backend is mocked per test: these tests verify the *client* security
// behaviour (input validation, credential handling, refresh rules) without
// depending on a live server. Messages are asserted on the themed dialog, not
// on a browser alert, so the app keeps a consistent look.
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

/** Dismisses the themed dialog by tapping its primary action. */
async function dismissDialog(page) {
  await page.getByText('Entendido').click();
}

test.describe('authentication security', () => {
  test('the welcome screen explains the password policy', async ({ page }) => {
    await mockBackend(page);
    await page.goto('/');

    await expect(page.getByText('Crear cuenta gratis')).toBeVisible();
    await expect(page.getByText('Ya tengo cuenta')).toBeVisible();
    await expect(page.getByText(/8 caracteres con letra, número y un símbolo/)).toBeVisible();
  });

  test('the sign-up form shows the live password requirements', async ({ page }) => {
    await mockBackend(page);
    await page.goto('/');

    await page.getByText('Crear cuenta gratis').click();
    await page.getByPlaceholder('Contraseña (mín. 8, letra, número y símbolo)').fill('abc');

    await expect(page.getByText('Al menos 8 caracteres')).toBeVisible();
    await expect(page.getByText('Un carácter especial (!@#$%…)')).toBeVisible();
  });

  test('a weak password is rejected with the app dialog, not a browser popup', async ({ page }) => {
    const calls = await mockBackend(page);
    await page.goto('/');

    await page.getByText('Crear cuenta gratis').click();
    await page.getByPlaceholder('Nombre completo').fill('Athlete');
    await page.getByPlaceholder('Correo electrónico').fill('athlete@fittrack.test');
    await page.getByPlaceholder('Contraseña (mín. 8, letra, número y símbolo)').fill('short');
    await page.getByPlaceholder('Confirmar contraseña').fill('short');

    await page.getByText('Crear mi cuenta').click();

    // Themed modal: title and message are rendered inside the app.
    await expect(page.getByText('Contraseña demasiado corta')).toBeVisible();
    await dismissDialog(page);

    expect(calls.register).toBe(0);
  });

  test('a password without a symbol is rejected before any request', async ({ page }) => {
    const calls = await mockBackend(page);
    await page.goto('/');

    await page.getByText('Crear cuenta gratis').click();
    await page.getByPlaceholder('Nombre completo').fill('Athlete');
    await page.getByPlaceholder('Correo electrónico').fill('athlete@fittrack.test');
    await page.getByPlaceholder('Contraseña (mín. 8, letra, número y símbolo)').fill('onlyletters1');
    await page.getByPlaceholder('Confirmar contraseña').fill('onlyletters1');

    await page.getByText('Crear mi cuenta').click();

    await expect(page.getByText('Falta un carácter especial')).toBeVisible();
    await dismissDialog(page);

    expect(calls.register).toBe(0);
  });

  test('a successful login stores the session and leaves the auth flow', async ({ page }) => {
    const calls = await mockBackend(page);
    await page.goto('/');

    await page.getByText('Ya tengo cuenta').click();
    await page.getByPlaceholder('Correo electrónico').fill('athlete@fittrack.test');
    await page.getByPlaceholder('Contraseña').fill('Str0ngPassw0rd!');
    await page.getByText('Iniciar sesión').last().click();

    await expect(page.getByText('¿Qué harás hoy?')).toBeVisible({ timeout: 20_000 });
    expect(calls.login).toBe(1);

    const storage = await page.evaluate(() => ({
      token: window.localStorage.getItem('token'),
      refresh: window.localStorage.getItem('refreshToken'),
    }));
    expect(storage.token).toBeTruthy();
    expect(storage.refresh).toBeTruthy();
  });

  test('a failed login reports the error in the themed dialog and never refreshes', async ({ page }) => {
    const calls = await mockBackend(page, { loginStatus: 401 });
    await page.goto('/');

    await page.getByText('Ya tengo cuenta').click();
    await page.getByPlaceholder('Correo electrónico').fill('athlete@fittrack.test');
    await page.getByPlaceholder('Contraseña').fill('Wr0ngPassw0rd!');
    await page.getByText('Iniciar sesión').last().click();

    await expect(page.getByText('Error al iniciar sesión')).toBeVisible();
    await expect(page.getByText('Credenciales incorrectas')).toBeVisible();
    await dismissDialog(page);

    expect(calls.refresh).toBe(0);
  });

  test('a malformed email is caught before the login request', async ({ page }) => {
    const calls = await mockBackend(page);
    await page.goto('/');

    await page.getByText('Ya tengo cuenta').click();
    // No TLD: the old form sent this to the server and reported "credenciales
    // incorrectas", which sent people resetting a password that was fine.
    await page.getByPlaceholder('Correo electrónico').fill('athlete@fittrack');
    await page.getByPlaceholder('Contraseña').fill('Str0ngPassw0rd!');
    await page.getByText('Iniciar sesión').last().click();

    await expect(page.getByText('Email no válido')).toBeVisible();
    await dismissDialog(page);

    expect(calls.login).toBe(0);
  });
});
