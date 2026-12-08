// E2E for the Cross section: the tab exists, the interval clock runs and the
// Tabata protocol is understood (20/10 x 8).
const { test, expect } = require('@playwright/test');

const API = 'https://fitness-backend-ly8m.onrender.com';

async function mockBackend(page) {
  await page.route(`${API}/**`, async (route) => {
    const url = route.request().url();
    if (url.includes('/ai/generate-workout')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          name: 'Tabata 2 bloques',
          description: 'Sesión de Cross generada por IA',
          activityType: 'CROSSFIT',
          difficulty: 'INTERMEDIATE',
          targetMuscle: 'FULL_BODY',
          estimatedDuration: 480,
          wodType: 'TABATA',
          rounds: 8,
          timeCapSeconds: 480,
          repScheme: 'Bloque 1: 8×(20/10) Burpees · Bloque 2: 8×(20/10) Air Squat',
          coachNotes: 'Máxima intensidad',
          equipment: 'Ninguno',
          warnings: [],
          exercises: [
            { name: 'Burpees', sets: 8, durationSeconds: 20, restSeconds: 10, orderIndex: 0 },
            { name: 'Air Squat', sets: 8, durationSeconds: 20, restSeconds: 10, orderIndex: 1 },
          ],
        }),
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
}

async function openCross(page) {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'test-token');
    localStorage.setItem('refreshToken', 'test-refresh');
    localStorage.setItem('user', JSON.stringify({ name: 'Tester' }));
  });
  await mockBackend(page);
  await page.goto('/');
  await expect(page.getByText('¿Qué harás hoy?')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('tab', { name: /Cross/ }).click();
  await expect(page.getByText('Cronómetro', { exact: true })).toBeVisible();
}

test.use({ viewport: { width: 390, height: 844 } });

test.describe('cross section', () => {
  test('Cross is its own tab, separate from the sports tracker', async ({ page }) => {
    await openCross(page);

    await expect(page.getByText('Fuerza, funcional y WODs con coach')).toBeVisible();
    await expect(page.getByText('WOD del coach', { exact: true })).toBeVisible();
    await expect(page.getByText('Grabar sesión de Cross')).toBeVisible();
  });

  test('the Tabata protocol is preselected and explained', async ({ page }) => {
    await openCross(page);

    await expect(page.getByText('20s trabajo · 10s descanso · 8 rondas')).toBeVisible();
    await expect(page.getByText('20 s trabajo / 10 s descanso × 8')).toBeVisible();
  });

  test('the clock counts down and reaches the work phase', async ({ page }) => {
    await openCross(page);

    await page.getByText('Iniciar', { exact: true }).click();

    // Preparation phase first.
    await expect(page.getByText(/Prepárate/)).toBeVisible({ timeout: 5000 });

    // After the 10 s preparation the first interval starts.
    await expect(page.getByText(/Intervalo 1 \/ 8/)).toBeVisible({ timeout: 15_000 });
  });

  test('the coach generates a Tabata WOD for Cross', async ({ page }) => {
    await openCross(page);

    await page.getByText('Tabata', { exact: true }).first().click();
    await page.getByText('Generar WOD').click();

    await expect(page.getByText('Tabata 2 bloques')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Burpees')).toBeVisible();
    await expect(page.getByText('8×').first()).toBeVisible();
  });
});
