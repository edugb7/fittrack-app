// E2E for the athlete profile reached from the search results.
//
// The behaviour this protects: tapping an athlete used to only copy the name
// into another search box, so there was no way to see what that athlete
// publishes. Now the result opens a profile with their public activities and
// their statistics.
const { test, expect } = require('@playwright/test');
const { waitForApp } = require('./helpers');

const API = 'https://fitness-backend-ly8m.onrender.com';

const athlete = {
  id: 'u-2',
  name: 'Marta Ruiz',
  username: 'martaruiz',
  city: 'Madrid',
  bio: 'Corredora de asfalto y trail.',
  followersCount: 128,
  followingCount: 41,
  isFollowing: false,
  createdAt: '2024-03-01T10:00:00',
};

const activities = [
  {
    id: 'a-1',
    activityType: 'RUNNING',
    title: 'Rodaje suave',
    date: new Date(Date.now() - 86_400_000).toISOString(),
    distance: 8200,
    duration: 2640,
    isPublic: true,
  },
  {
    id: 'a-2',
    activityType: 'CYCLING',
    title: 'Salida en bici',
    date: new Date(Date.now() - 172_800_000).toISOString(),
    distance: 41000,
    duration: 5400,
    isPublic: true,
  },
];

const stats = {
  totalActivities: 2,
  totalDistance: 49200,
  totalDuration: 8040,
  totalCalories: 1200,
  followersCount: 128,
  followingCount: 41,
  activitiesByType: { Carrera: 1, Ciclismo: 1 },
};

async function mockBackend(page, { followResult = true } = {}) {
  const calls = { follow: 0 };

  await page.route(`${API}/**`, async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/users/search')) {
      return route.fulfill({
        status: 200, contentType: 'application/json', body: JSON.stringify([athlete]),
      });
    }
    if (url.includes('/activities/user/u-2/stats')) {
      return route.fulfill({
        status: 200, contentType: 'application/json', body: JSON.stringify(stats),
      });
    }
    if (url.includes('/activities/user/u-2')) {
      return route.fulfill({
        status: 200, contentType: 'application/json', body: JSON.stringify(activities),
      });
    }
    if (url.includes('/users/u-2/follow') && method === 'POST') {
      calls.follow += 1;
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ following: followResult }),
      });
    }
    if (url.endsWith('/users/u-2')) {
      return route.fulfill({
        status: 200, contentType: 'application/json', body: JSON.stringify(athlete),
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });

  return calls;
}

async function login(page, options) {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'test-token');
    localStorage.setItem('refreshToken', 'test-refresh');
    localStorage.setItem('user', JSON.stringify({ name: 'Tester' }));
    // The location rationale is a one-off dialog; the suite is not about it.
    localStorage.setItem('location-permission-asked', '1');
  });
  const calls = await mockBackend(page, options);
  await page.goto('/');
  await waitForApp(page);
  return calls;
}

test.use({ viewport: { width: 390, height: 844 } });

test.describe('athlete profile', () => {
  test('a search result opens the athlete profile with activities and stats', async ({ page }) => {
    await login(page);

    // The feed is reached from Home now (the tab was replaced by Entrenar).
    await page.getByText('Descubre atletas').click();
    await page.getByTestId('feed-search-button').click();

    const input = page.getByPlaceholder('Buscar atletas por nombre o usuario');
    await expect(input).toBeVisible({ timeout: 10_000 });
    await input.fill('Marta');

    await expect(page.getByText('Marta Ruiz')).toBeVisible({ timeout: 10_000 });
    await page.getByText('Marta Ruiz').click();

    // Profile header and the public numbers.
    await expect(page.getByText('@martaruiz')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Corredora de asfalto y trail.')).toBeVisible();
    await expect(page.getByText('128')).toBeVisible();
    await expect(page.getByText('Seguidores', { exact: true })).toBeVisible();

    // Public activities and the per-sport split.
    await expect(page.getByText('Rodaje suave')).toBeVisible();
    await expect(page.getByText('Salida en bici')).toBeVisible();
    await expect(page.getByText('Por actividad')).toBeVisible();
  });

  test('following from the profile updates the button without leaving the screen', async ({ page }) => {
    const calls = await login(page);

    // The feed is reached from Home now (the tab was replaced by Entrenar).
    await page.getByText('Descubre atletas').click();
    await page.getByTestId('feed-search-button').click();

    const input = page.getByPlaceholder('Buscar atletas por nombre o usuario');
    await expect(input).toBeVisible({ timeout: 10_000 });
    await input.fill('Marta');
    await page.getByText('Marta Ruiz').click();

    await expect(page.getByText('@martaruiz')).toBeVisible({ timeout: 10_000 });

    const followBtn = page.getByTestId('athlete-follow-button');
    await expect(followBtn).toContainText('Seguir');
    await followBtn.click();

    // "Siguiendo" also labels the following counter, so the assertion is scoped
    // to the button itself.
    await expect(followBtn).toContainText('Siguiendo');
    expect(calls.follow).toBe(1);
  });
});
