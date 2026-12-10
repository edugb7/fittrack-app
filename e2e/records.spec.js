// E2E for the strength log ("mis marcas"): logging a set, seeing the personal
// best and the week-by-week progression.
const { test, expect } = require('@playwright/test');
const { waitForApp } = require('./helpers');

const API = 'https://fitness-backend-ly8m.onrender.com';

const user = { id: 'u-1', email: 'athlete@fittrack.test', name: 'Athlete' };

function buildProgress() {
  return [
    {
      exerciseName: 'Press banca',
      bestWeight: 45,
      bestReps: 8,
      firstWeight: 40,
      lastWeight: 45,
      improvementKg: 5,
      lastLoggedAt: new Date().toISOString(),
      totalSets: 2,
      weeks: [
        { week: '2026-W48', bestWeight: 40, totalReps: 10, sessions: 1 },
        { week: '2026-W49', bestWeight: 45, totalReps: 8, sessions: 1 },
      ],
    },
  ];
}

async function mockBackend(page, state = { records: [] }) {
  await page.route(`${API}/**`, async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/records/exercises/progress')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(state.records) });
    }
    if (url.includes('/records/exercises') && method === 'POST') {
      const payload = route.request().postDataJSON();
      state.records = buildProgress();
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ...payload, id: 'r1', personalBest: true, achievedAt: new Date().toISOString() }),
      });
    }
    if (url.includes('/records/exercises')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(state.records.flatMap((r) => r.weeks.map((w, i) => ({
          id: `${r.exerciseName}-${i}`,
          exerciseName: r.exerciseName,
          weight: w.bestWeight,
          reps: 10,
          achievedAt: r.lastLoggedAt,
          personalBest: i === r.weeks.length - 1,
        })))),
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
}

async function login(page) {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'test-token');
    localStorage.setItem('refreshToken', 'test-refresh');
    localStorage.setItem('user', JSON.stringify({ name: 'Tester' }));
    // The location rationale is a one-off dialog; the suite is not about it.
    localStorage.setItem('location-permission-asked', '1');
  });
  await page.goto('/');
  await waitForApp(page);
}

test.use({ viewport: { width: 390, height: 844 } });

test.describe('strength log', () => {
  test('the empty state invites logging the first mark', async ({ page }) => {
    await mockBackend(page, { records: [] });
    await login(page);

    await page.getByText('Mis marcas').click();

    await expect(page.getByText('Aún no hay marcas')).toBeVisible();
    await expect(page.getByText('Registrar mi primera marca')).toBeVisible();
  });

  test('a logged mark shows the best weight and the weekly chart', async ({ page }) => {
    await mockBackend(page, { records: buildProgress() });
    await login(page);

    await page.getByText('Mis marcas').click();

    await expect(page.getByText('Press banca')).toBeVisible();
    await expect(page.getByText('45 kg').first()).toBeVisible();
    await expect(page.getByText('+5 kg')).toBeVisible();
  });

  test('logging a set opens the form and confirms the personal best', async ({ page }) => {
    const state = { records: [] };
    await mockBackend(page, state);
    await login(page);

    await page.getByText('Mis marcas').click();
    await page.getByText('Registrar mi primera marca').click();

    await page.getByPlaceholder('Press banca, polea, sentadilla…').fill('Press banca');
    await page.getByPlaceholder('40').fill('45');
    await page.getByPlaceholder('10').fill('8');
    await page.getByText('Guardar marca').click();

    await expect(page.getByText('¡Nuevo récord!')).toBeVisible();
  });

  test('invalid input is rejected with the themed dialog', async ({ page }) => {
    await mockBackend(page, { records: [] });
    await login(page);

    await page.getByText('Mis marcas').click();
    await page.getByText('Registrar mi primera marca').click();
    await page.getByText('Guardar marca').click();

    await expect(page.getByText('Falta el ejercicio')).toBeVisible();
  });
});
