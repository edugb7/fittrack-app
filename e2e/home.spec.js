// E2E for the Home page: the athlete sees their own activity and their
// community first, the start button lives in the Grabar tab, and the race
// block is not duplicated.
const { test, expect } = require('@playwright/test');

const API = 'https://fitness-backend-ly8m.onrender.com';

const races = [
  {
    key: 'r1',
    name: '10K Retiro',
    sport: 'RUNNING',
    city: 'Madrid',
    eventDate: new Date(Date.now() + 86_400_000 * 10).toISOString(),
    distance: 10000,
    status: 'OPEN',
    registrationUrl: 'https://example.com/inscripcion',
  },
];

const templates = [
  { key: 'hiit-bodyweight', name: 'HIIT sin material', activityType: 'CARDIO', difficulty: 'INTERMEDIATE', exercises: [1, 2, 3] },
];

async function mockBackend(page, { feed = [], mine = [] } = {}) {
  await page.route(`${API}/**`, async (route) => {
    const url = route.request().url();
    if (url.includes('/discovery/races')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(races) });
    }
    if (url.includes('/workouts/templates')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(templates) });
    }
    if (url.includes('/activities/feed')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(feed) });
    }
    if (url.includes('/activities/me')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mine) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
}

async function login(page, options) {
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
        .filter((el) => el.textContent === 'Inscribirme')[0];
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
          user: { id: 'u-2', name: 'Marta Ruiz' }, likesCount: 2, comments: [], date: new Date().toISOString(),
        },
        {
          id: 'a2', activityType: 'CROSSFIT', distance: 0, duration: 1800,
          user: { id: 'u-3', name: 'Diego Sanz' }, likesCount: 0, comments: [], date: new Date().toISOString(),
        },
      ],
    });

    await scrollToBottom(page);

    await expect(page.getByText('Tu comunidad')).toBeVisible();
    await expect(page.getByText('Marta Ruiz')).toBeVisible();
    await expect(page.getByText('Diego Sanz')).toBeVisible();
    // One "Ver todo" per section: recent and community.
    await expect(page.getByText('Ver todo')).toHaveCount(2);
  });

  test('my activity and my community come before the training grid', async ({ page }) => {
    await login(page, {
      mine: [
        {
          id: 'own-1', activityType: 'RUNNING', distance: 5000, duration: 1500,
          user: { id: 'me-1', name: 'Tester' }, date: new Date().toISOString(),
        },
      ],
      feed: [
        {
          id: 'a1', activityType: 'RUNNING', distance: 10000, duration: 3000,
          user: { id: 'u-2', name: 'Marta Ruiz' }, date: new Date().toISOString(),
        },
      ],
    });

    const recent = await page.getByText('Recientes').boundingBox();
    const community = await page.getByText('Tu comunidad').boundingBox();
    const train = await page.getByText('Entrena', { exact: true }).boundingBox();

    expect(recent.y).toBeLessThan(train.y);
    expect(community.y).toBeLessThan(train.y);
  });

  test('Ver todo opens both lists with their own button', async ({ page }) => {
    const mine = Array.from({ length: 7 }, (_, i) => ({
      id: `own-${i}`,
      activityType: 'RUNNING',
      distance: 5000 + i * 1000,
      duration: 1500 + i * 60,
      date: new Date().toISOString(),
      user: { id: 'me-1', name: 'Tester' },
    }));
    const feed = Array.from({ length: 7 }, (_, i) => ({
      id: `feed-${i}`,
      activityType: 'CYCLING',
      distance: 9000 + i * 1000,
      duration: 2000 + i * 60,
      date: new Date().toISOString(),
      user: { id: `u-${i}`, name: i === 6 ? 'Ana Gil' : 'Marta Ruiz' },
    }));

    await login(page, { mine, feed });

    // The home only shows five reels; the seventh only exists behind "Ver todo".
    await page.getByText('Ver todo').first().click();
    await expect(page.getByText('Actividad', { exact: true })).toBeVisible();
    await expect(page.getByText('11.00 km').last()).toBeVisible();
    await expect(page.getByRole('button', { name: /Recientes/ })).toBeVisible();

    await page.getByRole('button', { name: /Tu comunidad/ }).click();
    await expect(page.getByText('Ana Gil')).toBeVisible();
    await expect(page.getByText('15.00 km').last()).toBeVisible();
  });

  test('the start button lives in the Grabar tab, not on Home', async ({ page }) => {
    await login(page);

    await expect(page.getByText(/^Iniciar /)).toHaveCount(0);
    await expect(page.getByRole('tab', { name: /Grabar/i })).toBeVisible();
  });

  test('races and guided classes are listed once', async ({ page }) => {
    await login(page);

    await expect(page.getByText('Descubrir')).toBeVisible();
    await expect(page.getByText('Próximas carreras')).toBeVisible();
    await expect(page.getByText('10K Retiro')).toBeVisible();
    // The community events block duplicated the race block and was removed.
    await expect(page.getByText('Eventos de la comunidad')).toHaveCount(0);

    await page.getByText('Clases', { exact: true }).first().click();
    await expect(page.getByText('Clases dirigidas')).toBeVisible();
    await expect(page.getByText('HIIT sin material')).toBeVisible();
  });

  test('the home points at PaceForge as the plan engine', async ({ page }) => {
    await login(page);

    await expect(page.getByText('Crea tu plan con PaceForge')).toBeVisible();
    await expect(page.getByText(/motor de periodización/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Crear mi plan/ })).toBeVisible();

    // The plan comes back through the importer, not through a dead end.
    await page.getByRole('button', { name: /Importar mi plan/ }).click();
    await expect(page.getByText('Importar entrenamiento')).toBeVisible();
  });

  test('the train grid exposes every entry point', async ({ page }) => {
    await login(page);

    await expect(page.getByText('Entrena', { exact: true })).toBeVisible();
    for (const label of ['Cross', 'Clases guiadas', 'Entrenamientos', 'Mis marcas', 'Historial']) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    }
  });
});
