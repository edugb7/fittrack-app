// The app asks for location once, with a reason, and never nags again.
const { test, expect } = require('@playwright/test');

const API = 'https://fitness-backend-ly8m.onrender.com';

async function openWithSession(page) {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'test-token');
    localStorage.setItem('refreshToken', 'test-refresh');
    localStorage.setItem('user', JSON.stringify({ id: 'me-1', name: 'Tester' }));
  });
  await page.route(`${API}/**`, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.goto('/');
}

test.use({ viewport: { width: 390, height: 844 } });

test.describe('location permission', () => {
  test('asks once with a reason and does not ask again', async ({ page }) => {
    await openWithSession(page);

    await expect(page.getByText('Tu ubicación', { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/centrar el mapa/)).toBeVisible();

    await page.getByText('Ahora no').click();
    await expect(page.getByText('Tu ubicación', { exact: true })).toHaveCount(0);

    await page.reload();
    await expect(page.getByText('Esta semana')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Tu ubicación', { exact: true })).toHaveCount(0);
  });
});
