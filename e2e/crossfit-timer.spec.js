// The CrossFit clock: one screen for the formats a box actually uses, with the
// numbers set by the athlete instead of fixed presets.
const { test, expect } = require('@playwright/test');

const API = 'https://fitness-backend-ly8m.onrender.com';

test.use({ viewport: { width: 390, height: 844 } });

async function openTimer(page) {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'test-token');
    localStorage.setItem('refreshToken', 'test-refresh');
    localStorage.setItem('user', JSON.stringify({ id: 'me-1', name: 'Tester' }));
    localStorage.setItem('location-permission-asked', '1');
  });
  await page.route(`${API}/**`, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.goto('/');
  await expect(page.getByText('Esta semana')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('tab', { name: /Cross/ }).click();
  await page.getByText('Cronómetro completo').click();
  await expect(page.getByText('Cronómetro CrossFit')).toBeVisible();
}

test.describe('crossfit timer', () => {
  test('offers every format and a custom duration form', async ({ page }) => {
    await openTimer(page);

    for (const mode of ['Cronómetro', 'Cuenta atrás', 'Tabata', 'EMOM', '20/10', 'Por tiempo']) {
      await expect(page.getByRole('button', { name: new RegExp(mode) })).toBeVisible();
    }

    const screen = page.getByTestId('crossfit-timer');

    // Tabata starts on its prepare countdown.
    await expect(screen.getByText('00:10')).toBeVisible();

    // A custom WOD duration drives the clock.
    await screen.getByRole('button', { name: /Cuenta atrás/ }).click();
    await expect(screen.getByText('12:00')).toBeVisible();
    await screen.getByLabel('Minutos').fill('1');
    await screen.getByLabel('Segundos').fill('30');
    await expect(screen.getByText('01:30')).toBeVisible();

    // The time cap has its own field.
    await screen.getByRole('button', { name: /Por tiempo/ }).click();
    await expect(screen.getByText('20:00')).toBeVisible();

    // EMOM asks for minutes instead of rounds.
    await screen.getByRole('button', { name: /EMOM/ }).click();
    await expect(screen.getByLabel('Rondas')).toBeVisible();
  });

  test('start turns into pause without overlapping buttons', async ({ page }) => {
    await openTimer(page);

    const screen = page.getByTestId('crossfit-timer');
    await screen.getByRole('button', { name: /Iniciar/ }).click();
    await expect(screen.getByRole('button', { name: /Pausar/ })).toBeVisible();

    const primary = await screen.getByRole('button', { name: /Pausar/ }).boundingBox();
    const reset = await screen.getByRole('button', { name: /Reiniciar/ }).boundingBox();
    // Separate rows: the reset button starts below the primary one.
    expect(reset.y).toBeGreaterThanOrEqual(primary.y + primary.height - 1);
  });
});
