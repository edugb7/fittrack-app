// The WOD of the coach uses the same editor as the class: blocks, machines,
// material, saved WODs, rep schemes and a time per block.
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
}

test.describe('WOD editor', () => {
  test('the WOD has the same editor as the class', async ({ page }) => {
    await openCross(page);

    const wod = page.getByTestId('wod-editor');
    await expect(wod).toBeVisible();
    await expect(wod.getByPlaceholder('Nombre del WOD')).toBeVisible();
    await expect(wod.getByText('Tiempo por bloque (min)')).toBeVisible();
    await expect(wod.getByText('Qué vas a programar')).toBeVisible();
    await expect(wod.getByRole('button', { name: /Máquinas/ })).toBeVisible();
    await expect(wod.getByRole('button', { name: /Material/ }).first()).toBeVisible();
  });

  test('a movement and a ladder are saved with the WOD', async ({ page }) => {
    let saved = null;
    await openCross(page, (body) => { saved = body; });

    const wod = page.getByTestId('wod-editor');
    await wod.getByRole('button', { name: /Material/ }).first().click();
    await wod.getByRole('button', { name: 'Añadir Kettlebell swing' }).click();

    await wod.getByRole('textbox', { name: 'Esquema personalizado' }).fill('21-15-9');
    await wod.getByRole('button', { name: 'Añadir esquema personalizado' }).click();

    await wod.getByRole('button', { name: /Guardar WOD/ }).click();

    await expect(page.getByText('WOD guardado')).toBeVisible();
    expect(saved?.repScheme).toBe('21-15-9');
    expect(saved?.exercises?.[0]?.name).toBe('Kettlebell swing');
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
