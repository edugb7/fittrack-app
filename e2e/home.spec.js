// E2E for the Home page: layout scrolls on small screens, the new Cardio
// option is selectable and the sport choice reaches the Track tab.
const { test, expect } = require('@playwright/test');

const API = 'https://fitness-backend-ly8m.onrender.com';

const events = [
  {
    id: 'e1', name: '10K Retiro', type: 'RACE', sport: 'RUNNING', city: 'Madrid',
    eventDate: new Date(Date.now() + 86_400_000 * 10).toISOString(),
    distance: 10000, price: 15, daysLeft: 10,
  },
];

const templates = [
  { key: 'hiit-bodyweight', name: 'HIIT sin material', activityType: 'CARDIO', difficulty: 'INTERMEDIATE', exercises: [1, 2, 3] },
];

async function mockBackend(page, { feed = [] } = {}) {
  await page.route(`${API}/**`, async (route) => {
    const url = route.request().url();
    if (url.includes('/discovery/events')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(events) });
    }
    if (url.includes('/workouts/templates')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(templates) });
    }
    if (url.includes('/activities/feed')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(feed) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
}

async function login(page, options) {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'test-token');
    localStorage.setItem('refreshToken', 'test-refresh');
    localStorage.setItem('user', JSON.stringify({ name: 'Tester' }));
  });
  await mockBackend(page, options);
  await page.goto('/');
  await expect(page.getByText('¿Qué harás hoy?')).toBeVisible({ timeout: 20_000 });
}

test.use({ viewport: { width: 390, height: 844 } });

test.describe('home page', () => {
  /** The navigation scene is also a scroll container, so pick the one that overflows. */
  const scrollTopOf = (page) => page.evaluate(() => {
    const el = [...document.querySelectorAll('[data-ft-scroll="y"]')]
      .find((node) => node.scrollHeight > node.clientHeight);
    return el ? el.scrollTop : null;
  });

  const scrollToBottom = (page) => page.evaluate(() => {
    const el = [...document.querySelectorAll('[data-ft-scroll="y"]')]
      .find((node) => node.scrollHeight > node.clientHeight);
    if (el) el.scrollTop = el.scrollHeight;
    return el ? el.scrollTop : null;
  });

  test('the page can be scrolled with the wheel', async ({ page }) => {
    await login(page);

    const before = await scrollTopOf(page);
    expect(before).not.toBeNull();

    await page.mouse.move(195, 500);
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(500);

    expect(await scrollTopOf(page)).toBeGreaterThan(before);
  });

  test('the last card is not hidden behind the tab bar', async ({ page }) => {
    await login(page);

    await scrollToBottom(page);
    await page.waitForTimeout(300);

    const geometry = await page.evaluate(() => {
      const tab = document.querySelector('[role="tablist"]');
      const body = [...document.querySelectorAll('div')]
        .filter((el) => el.textContent === 'Aquí verás los entrenamientos de tus seguidores y seguidos.')[0];
      if (!tab || !body) return null;
      return {
        tabTop: Math.round(tab.getBoundingClientRect().top),
        lastBottom: Math.round(body.getBoundingClientRect().bottom),
      };
    });

    expect(geometry).not.toBeNull();
    expect(geometry.lastBottom).toBeLessThanOrEqual(geometry.tabTop + 1);
  });

  test('the community feed lists the sessions of the people you follow', async ({ page }) => {
    await login(page, {
      feed: [
        {
          id: 'a1', activityType: 'RUNNING', distance: 10000, duration: 3000,
          user: { name: 'Marta Ruiz' }, likesCount: 2, comments: [], date: new Date().toISOString(),
        },
        {
          id: 'a2', activityType: 'CROSSFIT', distance: 0, duration: 1800,
          user: { name: 'Diego Sanz' }, likesCount: 0, comments: [], date: new Date().toISOString(),
        },
      ],
    });

    await scrollToBottom(page);

    await expect(page.getByText('Tu comunidad')).toBeVisible();
    await expect(page.getByText('Marta Ruiz')).toBeVisible();
    await expect(page.getByText('Diego Sanz')).toBeVisible();
    await expect(page.getByText('Ver el feed')).toBeVisible();
  });

  test('races and guided classes are listed', async ({ page }) => {
    await login(page);

    // Races are the default segment.
    await expect(page.getByText('Descubrir')).toBeVisible();
    await expect(page.getByText('Eventos de la comunidad')).toBeVisible();
    await expect(page.getByText('10K Retiro')).toBeVisible();

    // Classes live behind their own segment now.
    await page.getByText('Clases', { exact: true }).first().click();
    await expect(page.getByText('Clases dirigidas')).toBeVisible();
    await expect(page.getByText('HIIT sin material')).toBeVisible();
  });

  test('the train grid exposes every entry point', async ({ page }) => {
    await login(page);

    await expect(page.getByText('Entrena', { exact: true })).toBeVisible();
    for (const label of ['Cross', 'Clases guiadas', 'Entrenamientos', 'Mis marcas', 'Historial']) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    }
  });

  test('selecting Cardio updates the start button', async ({ page }) => {
    await login(page);

    await page.getByText('Cardio', { exact: true }).first().click();

    await expect(page.getByText('Iniciar Cardio')).toBeVisible();
  });
});
