// E2E for sign-up email validation: obviously fake addresses are rejected
// before any request is sent, and the hint explains why.
const { test, expect } = require('@playwright/test');

const API = 'https://fitness-backend-ly8m.onrender.com';

async function mockBackend(page) {
  const calls = { register: 0 };
  await page.route(`${API}/**`, async (route) => {
    const url = route.request().url();
    if (url.includes('/auth/register')) {
      calls.register += 1;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          token: 'access-1',
          refreshToken: 'refresh-1',
          user: { id: 'u-1', email: 'athlete@fittrack.test', name: 'Athlete' },
        }),
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  return calls;
}

async function openRegister(page) {
  await page.goto('/');
  await page.getByText('Crear cuenta gratis').click();
  await page.getByPlaceholder('Nombre completo').fill('Athlete');
  await page.getByPlaceholder('Contraseña (mín. 8, letra, número y símbolo)').fill('Str0ngPassw0rd!');
  await page.getByPlaceholder('Confirmar contraseña').fill('Str0ngPassw0rd!');
}

test.use({ viewport: { width: 390, height: 844 } });

test.describe('sign-up email validation', () => {
  test('a malformed email shows a hint and blocks the request', async ({ page }) => {
    const calls = await mockBackend(page);
    await openRegister(page);

    await page.getByPlaceholder('Correo electrónico').fill('esto-no-es-un-email');

    await expect(page.getByText(/Escribe un correo real/)).toBeVisible();

    await page.getByText('Crear mi cuenta').click();
    await expect(page.getByText('Email no válido')).toBeVisible();
    await page.getByText('Entendido').click();

    expect(calls.register).toBe(0);
  });

  test('a domain without a TLD is rejected', async ({ page }) => {
    const calls = await mockBackend(page);
    await openRegister(page);

    await page.getByPlaceholder('Correo electrónico').fill('alguien@localhost');
    await page.getByText('Crear mi cuenta').click();

    await expect(page.getByText('Email no válido')).toBeVisible();
    await page.getByText('Entendido').click();

    expect(calls.register).toBe(0);
  });

  test('a disposable provider is rejected', async ({ page }) => {
    const calls = await mockBackend(page);
    await openRegister(page);

    await page.getByPlaceholder('Correo electrónico').fill('alguien@mailinator.com');
    await page.getByText('Crear mi cuenta').click();

    await expect(page.getByText('Email no válido')).toBeVisible();
    await page.getByText('Entendido').click();

    expect(calls.register).toBe(0);
  });

  test('a real address is accepted and the request is sent', async ({ page }) => {
    const calls = await mockBackend(page);
    await openRegister(page);

    await page.getByPlaceholder('Correo electrónico').fill('athlete@fittrack.test');
    await expect(page.getByText(/Escribe un correo real/)).toBeHidden();

    await page.getByText('Crear mi cuenta').click();

    await expect(page.getByText('¿Qué harás hoy?')).toBeVisible({ timeout: 20_000 });
    expect(calls.register).toBe(1);
  });
});
