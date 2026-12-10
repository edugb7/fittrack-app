// A timed session (Tabata, countdown, cap) must end up in "Mis WODs", like a
// hero WOD or a generated class.
const { test, expect } = require('@playwright/test');

const API = 'https://fitness-backend-ly8m.onrender.com';

test.use({ viewport: { width: 390, height: 844 } });

async function openTimer(page, onSave) {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'test-token');
    localStorage.setItem('refreshToken', 'test-refresh');
    localStorage.setItem('user', JSON.stringify({ id: 'me-1', name: 'Tester' }))
    localStorage.setItem('location-permission-asked', '1');
  });
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const url = request.url();
    if (url.includes('/workouts') && request.method() === 'POST') {
      const body = JSON.parse(request.postData() || '{}');
      onSave?.(body);
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ id: 'w-1', ...body }),
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.goto('/');
  await expect(page.getByText('Esta semana')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('tab', { name: /Cross/ }).click();
  await page.getByText('Cronómetro completo').click();
  await expect(page.getByText('Cronómetro CrossFit')).toBeVisible();
}

test.describe('saving a timed session', () => {
  test('a finished countdown is saved as a workout', async ({ page }) => {
    let saved = null;
    await openTimer(page, (body) => { saved = body; });

    const screen = page.getByTestId('crossfit-timer');
    await screen.getByRole('button', { name: /Cuenta atrás/ }).click();
    await screen.getByLabel('Minutos').fill('0');
    await screen.getByLabel('Segundos').fill('1');

    await screen.getByRole('button', { name: /Iniciar/ }).click();

    // One second later the session is done and the save action appears.
    const save = screen.getByRole('button', { name: /Guardar en mis WODs/ });
    await expect(save).toBeVisible({ timeout: 10_000 });
    await save.click();

    await expect(page.getByText('Sesión guardada')).toBeVisible();
    expect(saved).not.toBeNull();
    expect(saved.activityType).toBe('CROSSFIT');
    expect(saved.estimatedDuration).toBe(1);
    expect(saved.name).toMatch(/WOD 00:01/);
  });
});
