// The coach WOD generator must honour the movements and the rep scheme the
// athlete picks, not just the muscles and the material.
const { test, expect } = require('@playwright/test');

const API = 'https://fitness-backend-ly8m.onrender.com';

const generated = {
  name: 'WOD generado',
  description: 'Sesión generada',
  activityType: 'CROSSFIT',
  difficulty: 'INTERMEDIATE',
  estimatedDuration: 1200,
  wodType: 'AMRAP',
  rounds: 5,
  repScheme: null,
  coachNotes: 'Notas',
  equipment: '',
  exercises: [
    { name: 'Burpee', sets: 5, reps: 10, phase: 'WARMUP', muscleGroup: 'Cuerpo completo' },
  ],
};

test.use({ viewport: { width: 390, height: 844 } });

async function openCross(page) {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'test-token');
    localStorage.setItem('refreshToken', 'test-refresh');
    localStorage.setItem('user', JSON.stringify({ id: 'me-1', name: 'Tester' }));
    localStorage.setItem('location-permission-asked', '1');
  });
  await page.route(`${API}/**`, async (route) => {
    const url = route.request().url();
    if (url.includes('/ai/generate-workout')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(generated) });
    }
    if (url.includes('/ai/muscles')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{ key: 'FULL_BODY', label: 'Cuerpo completo', icon: 'body-outline' }]),
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.goto('/');
  await expect(page.getByText('Esta semana')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('tab', { name: /Cross/ }).click();
}

test.describe('coach WOD movements', () => {
  test('the chosen movement and ladder reach the generated WOD', async ({ page }) => {
    await openCross(page);

    await page.getByText('Gimnasia', { exact: true }).last().click();
    await page.getByText('Toes-to-bar', { exact: true }).last().click();
    await page.getByText('21-15-9', { exact: true }).last().click();

    await expect(page.getByText(/1 movimiento en el metcon: Toes-to-bar/)).toBeVisible();

    await page.getByText('Generar WOD').click();

    await expect(page.getByText('WOD generado')).toBeVisible();
    await expect(page.getByText('21-15-9').last()).toBeVisible();
    await expect(page.getByText('Toes-to-bar').last()).toBeVisible();
  });

  test('a movement can be removed before generating', async ({ page }) => {
    await openCross(page);

    await page.getByText('Snatch', { exact: true }).click();
    await expect(page.getByText(/1 movimiento en el metcon/)).toBeVisible();

    await page.getByText('Snatch', { exact: true }).click();
    await expect(page.getByText(/Sin movimientos: el coach elige/)).toBeVisible();
  });

  test('the class of the day is configured inside the Cross tab', async ({ page }) => {
    await openCross(page);

    // The editor is on the screen, not behind a button to another tab.
    await expect(page.getByText('La clase del día')).toBeVisible();
    await expect(page.getByPlaceholder('Nombre de la clase')).toBeVisible();

    await page.getByLabel('Buscar ejercicio').fill('snatch');
    await page.getByRole('button', { name: 'Añadir Snatch', exact: true }).click();

    await expect(page.getByLabel('Series de Snatch')).toBeVisible();
    await expect(page.getByLabel('Reps de Snatch')).toBeVisible();
    await expect(page.getByLabel('Peso de Snatch')).toBeVisible();

    // Saved classes and the AI importer live below the coach WOD.
    await expect(page.getByText('Mis WODs y clases guardadas')).toBeVisible();
    await page.getByRole('button', { name: /Importar con IA/ }).click();
    await expect(page.getByText('Importar entrenamiento')).toBeVisible();
    await page.getByText('Documento', { exact: true }).click();
    await expect(page.getByText('Elegir documento')).toBeVisible();
  });

  test('the clock is the first block on the Cross tab', async ({ page }) => {
    await openCross(page);

    const clock = await page.getByText('Cronómetro', { exact: true }).first().boundingBox();
    const classDay = await page.getByText('La clase del día').boundingBox();

    expect(clock.y).toBeLessThan(classDay.y);
  });

  test('the protocol chips sit above the clock actions', async ({ page }) => {
    await openCross(page);

    const protocol = await page.getByText('Protocolo', { exact: true }).boundingBox();
    const start = await page.getByText('Iniciar', { exact: true }).first().boundingBox();
    const reset = await page.getByText('Reiniciar', { exact: true }).first().boundingBox();

    expect(protocol.y).toBeLessThan(start.y);
    expect(reset.y).toBeGreaterThanOrEqual(start.y + start.height - 1);
  });
});
