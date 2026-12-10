// E2E for the activity detail: the editor (title, photos, tags) belongs to the
// owner of the activity, even though the same screen shows the community feed.
const { test, expect } = require('@playwright/test');

const API = 'https://fitness-backend-ly8m.onrender.com';

async function mockBackend(page, { feed = [], mine = [] } = {}) {
  await page.route(`${API}/**`, async (route) => {
    const url = route.request().url();
    if (url.includes('/activities/feed')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(feed) });
    }
    if (url.includes('/activities/me')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mine) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
}

async function openHome(page, options) {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'test-token');
    localStorage.setItem('refreshToken', 'test-refresh');
    localStorage.setItem('user', JSON.stringify({ id: 'me-1', name: 'Tester' }));
    // The location rationale is a one-off dialog; the suite is not about it.
    localStorage.setItem('location-permission-asked', '1');
  });
  await mockBackend(page, options);
  await page.goto('/');
  await expect(page.getByText('Esta semana')).toBeVisible({ timeout: 20_000 });
}

const activity = (id, userId, name) => ({
  id,
  title: 'Entreno',
  activityType: 'RUNNING',
  distance: 5000,
  duration: 1500,
  date: new Date().toISOString(),
  likesCount: 0,
  comments: [],
  media: [],
  user: { id: userId, name },
});

test.use({ viewport: { width: 390, height: 844 } });

test.describe('activity ownership', () => {
  test('another athlete activity cannot be edited or given photos', async ({ page }) => {
    await openHome(page, { feed: [activity('other-1', 'u-2', 'Marta Ruiz')] });

    await page.getByText('Marta Ruiz').click();
    await expect(page.getByText('Detalle')).toBeVisible();

    await expect(page.getByText('Editar')).toHaveCount(0);
    await expect(page.getByText('Añadir foto')).toHaveCount(0);
    await expect(page.getByText('Añadir más fotos')).toHaveCount(0);
  });

  test('my own activity keeps the editor', async ({ page }) => {
    await openHome(page, { mine: [activity('own-1', 'me-1', 'Tester')] });

    await page.getByText('Recientes').scrollIntoViewIfNeeded();
    await page.getByText('Correr').first().click();
    await expect(page.getByText('Detalle')).toBeVisible();

    await expect(page.getByText('Editar')).toBeVisible();
    await expect(page.getByText('Añadir foto')).toBeVisible();
  });
});
