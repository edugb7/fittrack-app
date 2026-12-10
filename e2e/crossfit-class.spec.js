// "La clase del día" must be creatable by the AI as well as by hand, with the
// same richness as the coach WOD (blocks, exercises, material, reps).
const { test, expect } = require('@playwright/test');

const API = 'https://fitness-backend-ly8m.onrender.com';

const generatedClass = {
  name: 'Clase del coach',
  description: 'Calentamiento + fuerza + WOD',
  activityType: 'CROSSFIT',
  difficulty: 'INTERMEDIATE',
  estimatedDuration: 2700,
  wodType: 'FOR_TIME',
  rounds: 3,
  repScheme: '21-15-9',
  exercises: [
    { name: 'Remo', sets: 1, reps: 0, durationSeconds: 300, phase: 'WARMUP', muscleGroup: 'Cuerpo completo' },
    { name: 'Snatch', sets: 5, reps: 3, weight: 40, phase: 'STRENGTH', muscleGroup: 'Cuerpo completo' },
    { name: 'Toes-to-bar', sets: 3, reps: 21, phase: 'WOD', muscleGroup: 'Core' },
  ],
};

test.use({ viewport: { width: 390, height: 844 } });

async function openCross(page, onGenerate) {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'test-token');
    localStorage.setItem('refreshToken', 'test-refresh');
    localStorage.setItem('user', JSON.stringify({ id: 'me-1', name: 'Tester' }));
    localStorage.setItem('location-permission-asked', '1');
  });
  await page.route(`${API}/**`, async (route) => {
    const url = route.request().url();
    if (url.includes('/ai/generate-workout')) {
      onGenerate?.(JSON.parse(route.request().postData() || '{}'));
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(generatedClass) });
    }
    if (url.includes('/workouts/me')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{
          id: 'w-saved',
          name: 'Mi WOD guardado',
          repScheme: '21-15-9',
          exercises: [
            { name: 'Snatch', sets: 3, reps: 21, weight: 40, phase: 'STRENGTH' },
            { name: 'Toes-to-bar', sets: 3, reps: 21, phase: 'WOD' },
          ],
        }]),
      });
    }
    if (url.includes('/ai/muscles')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ key: 'FULL_BODY', label: 'Cuerpo completo', icon: 'body-outline' }]) });
    }
    if (url.includes('/ai/equipment')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([{ key: 'BARBELL', label: 'Barra', icon: 'barbell-outline' }]) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.goto('/');
  await expect(page.getByText('Esta semana')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('tab', { name: /Cross/ }).click();
}

test.describe('class of the day', () => {
  test('the AI generates a whole class into the editor', async ({ page }) => {
    let payload = null;
    await openCross(page, (body) => { payload = body; });

    await page.getByRole('button', { name: /Generar clase con IA/ }).click();

    await expect(page.getByLabel('Series de Snatch')).toBeVisible();
    await expect(page.getByLabel('Series de Toes-to-bar')).toBeVisible();
    await expect(page.getByLabel('Peso de Snatch')).toBeVisible();

    expect(payload?.sessionType).toBe('CLASS');
    expect(payload?.activityType).toBe('CROSSFIT');
  });

  test('HYROX exposes its stations, machines and material', async ({ page }) => {
    await openCross(page);

    await page.getByRole('button', { name: 'HYROX', exact: true }).first().click();
    await expect(page.getByRole('button', { name: 'Añadir Ski erg 1000 m' })).toBeVisible();

    await page.getByRole('button', { name: /Máquinas/ }).click();
    await expect(page.getByRole('button', { name: 'Añadir Remo' })).toBeVisible();

    await page.getByRole('button', { name: /Material/ }).first().click();
    await expect(page.getByRole('button', { name: 'Añadir Kettlebell swing' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Añadir Box jump' })).toBeVisible();
  });

  test('a saved WOD can be reused inside a new class', async ({ page }) => {
    await openCross(page);

    await page.getByRole('button', { name: /WODs guardados/ }).click();
    await page.getByRole('button', { name: 'Añadir Mi WOD guardado' }).click();

    await expect(page.getByLabel('Series de Snatch')).toBeVisible();
    await expect(page.getByLabel('Series de Toes-to-bar')).toBeVisible();
  });

  test('a custom rep scheme can be added and remembered', async ({ page }) => {
    await openCross(page);

    const editor = page.getByTestId('class-editor');
    await editor.getByRole('textbox', { name: 'Esquema personalizado' }).fill('8-6-4');
    await editor.getByRole('button', { name: 'Añadir esquema personalizado' }).click();

    const chip = editor.getByRole('button', { name: '8-6-4' });
    await expect(chip).toBeVisible();

    // Remembered for the next session.
    await page.reload();
    await expect(page.getByText('Esta semana')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('tab', { name: /Cross/ }).click();
    await expect(page.getByTestId('class-editor').getByRole('button', { name: '8-6-4' })).toBeVisible();
  });

  test('an exercise missing from the catalogue can be typed in', async ({ page }) => {
    await openCross(page);

    await page.getByLabel('Buscar ejercicio').fill('Zancada con barra');
    await page.getByText(/Añadir «Zancada con barra» como ejercicio libre/).click();

    await expect(page.getByLabel('Series de Zancada con barra')).toBeVisible();
  });
});
