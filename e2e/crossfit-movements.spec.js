// One editor for class and WOD: a WOD-only session is just the WOD block, and
// the clock, the blocks and the saved list live in the same tab.
const { test, expect } = require('@playwright/test');

const API = 'https://fitness-backend-ly8m.onrender.com';

test.use({ viewport: { width: 390, height: 844 } });

async function openCross(page, onSave) {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'test-token');
    localStorage.setItem('refreshToken', 'test-refresh');
    localStorage.setItem('user', JSON.stringify({ id: 'me-1', name: 'Tester' }));
    localStorage.setItem('location-permission-asked', '1');
  });
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const url = request.url();
    if (url.includes('/workouts') && request.method() === 'POST') {
      onSave?.(JSON.parse(request.postData() || '{}'));
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'w-1' }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.goto('/');
  await expect(page.getByText('Esta semana')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('tab', { name: /Cross/ }).click();
  return page.getByTestId('class-editor');
}

test.describe('class + WOD editor', () => {
  test('there is no separate WOD section any more', async ({ page }) => {
    await openCross(page);

    await expect(page.getByText('La clase del día + WOD')).toBeVisible();
    await expect(page.getByText('WOD del coach')).toHaveCount(0);
  });

  test('a WOD-only session is saved from the same editor', async ({ page }) => {
    let saved = null;
    const editor = await openCross(page, (body) => { saved = body; });

    // Only the WOD block, one movement and a ladder.
    await editor.getByLabel('Nombre de la clase').fill('WOD de prueba');
    await editor.getByRole('button', { name: /WOD/ }).first().click();
    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('kettlebell swing');
    await editor.getByRole('button', { name: 'Añadir Kettlebell swing' }).first().click();

    await editor.getByRole('textbox', { name: 'Esquema personalizado' }).fill('21-15-9');
    await editor.getByRole('button', { name: 'Añadir esquema personalizado' }).click();

    await editor.getByRole('button', { name: /Guardar clase/ }).click();

    await expect(page.getByText('Clase guardada', { exact: true })).toBeVisible();
    expect(saved?.repScheme).toBe('21-15-9');
    expect(saved?.exercises?.[0]?.name).toBe('Kettlebell swing');
    expect(saved?.exercises?.[0]?.phase).toBe('WOD');
  });

  test('the clock is the first block on the Cross tab', async ({ page }) => {
    await openCross(page);

    const clock = await page.getByText('Cronómetro', { exact: true }).first().boundingBox();
    const classDay = await page.getByText('La clase del día + WOD').boundingBox();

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
