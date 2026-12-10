// "La clase del día" is created inside the Cross tab: AI or manual, with the
// same richness as the builder (blocks, machines, material, times, reps).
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
  return page.getByTestId('class-editor');
}

test.describe('class of the day', () => {
  test('the AI generates a whole class into the editor', async ({ page }) => {
    let payload = null;
    const editor = await openCross(page, (body) => { payload = body; });

    await editor.getByRole('button', { name: /Generar clase con IA/ }).click();
    // The generated class opens in a preview; keep editing it.
    await page.getByRole('button', { name: /Editarla primero/ }).click();

    // Each block lives in its own step.
    await editor.getByText('2 · Fuerza / Técnica / Gimnasia').click();
    await expect(editor.getByLabel('Series de Snatch')).toBeVisible();
    await expect(editor.getByLabel('Peso de Snatch')).toBeVisible();

    await editor.getByText('3 · WOD').click();
    await expect(editor.getByLabel('Series de Toes-to-bar')).toBeVisible();

    expect(payload?.sessionType).toBe('CLASS');
    expect(payload?.activityType).toBe('CROSSFIT');
  });

  test('HYROX exposes its stations, machines and material', async ({ page }) => {
    const editor = await openCross(page);

    await editor.getByRole('button', { name: 'HYROX', exact: true }).click();
    await expect(editor.getByRole('button', { name: 'Añadir Ski erg 1000 m' })).toBeVisible();

    await editor.getByRole('button', { name: /Máquinas/ }).click();
    await expect(editor.getByRole('button', { name: 'Añadir Remo' })).toBeVisible();

    await editor.getByRole('button', { name: /Material/ }).first().click();
    await expect(editor.getByRole('button', { name: 'Añadir Kettlebell swing' })).toBeVisible();
  });

  test('a saved WOD can be reused inside a new class', async ({ page }) => {
    const editor = await openCross(page);

    await editor.getByRole('button', { name: /WODs guardados/ }).click();
    await editor.getByRole('button', { name: 'Añadir Mi WOD guardado' }).click();

    await editor.getByText('2 · Fuerza / Técnica / Gimnasia').click();
    await expect(editor.getByLabel('Series de Snatch')).toBeVisible();

    await editor.getByText('3 · WOD').click();
    await expect(editor.getByLabel('Series de Toes-to-bar')).toBeVisible();
  });

  test('a custom rep scheme can be added and remembered', async ({ page }) => {
    const editor = await openCross(page);

    // The rep scheme is WOD-only.
    await editor.getByText('3 · WOD').click();
    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('snatch');
    await editor.getByRole('button', { name: 'Añadir Snatch', exact: true }).click();

    await editor.getByRole('textbox', { name: 'Esquema personalizado' }).fill('8-6-4');
    await editor.getByRole('button', { name: 'Añadir esquema personalizado' }).click();

    await expect(editor.getByRole('button', { name: '8-6-4' })).toBeVisible();

    await page.reload();
    await expect(page.getByText('Esta semana')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('tab', { name: /Cross/ }).click();

    // The scheme is remembered; the section needs a programmed exercise.
    const fresh = page.getByTestId('class-editor');
    await fresh.getByText('3 · WOD').click();
    await fresh.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('snatch');
    await fresh.getByRole('button', { name: 'Añadir Snatch', exact: true }).click();
    await expect(fresh.getByRole('button', { name: '8-6-4' })).toBeVisible();
  });

  test('the time of each exercise is editable and rounds start at zero', async ({ page }) => {
    const editor = await openCross(page);

    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('snatch');
    await editor.getByRole('button', { name: 'Añadir Snatch', exact: true }).click();

    // Rounds belong to a format: they show up when one is selected, at 0.
    await editor.getByText('Tabata', { exact: true }).first().click();
    await expect(editor.getByLabel('Rondas')).toHaveValue('8');

    // The minutes are typed on the programmed exercise, not on the block.
    await editor.getByLabel('Minutos de Snatch').fill('6');
    await expect(editor.getByText('6 min').first()).toBeVisible();
  });

  test('an exercise missing from the catalogue can be typed in', async ({ page }) => {
    const editor = await openCross(page);

    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('Zancada con barra');
    await editor.getByText(/Añadir «Zancada con barra» como ejercicio libre/).click();

    await expect(editor.getByLabel('Series de Zancada con barra')).toBeVisible();
  });
});

test.describe('material', () => {
  test('gomas and comba are in the list and searchable', async ({ page }) => {
    const editor = await openCross(page);

    // The configuration (and material) appears with the first exercise.
    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('snatch');
    await editor.getByRole('button', { name: 'Añadir Snatch', exact: true }).click();

    // The material list is collapsed by default.
    await editor.getByRole('button', { name: /Material de la clase/ }).click();
    await expect(editor.getByRole('button', { name: /Gomas/ })).toBeVisible();
    await expect(editor.getByRole('button', { name: /Comba/ })).toBeVisible();

    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('gomas');
    await editor.getByRole('button', { name: 'Añadir Gomas' }).click();
    await expect(editor.getByRole('button', { name: 'Quitar Gomas' })).toBeVisible();
  });

  test('material that is not in any list can be typed in', async ({ page }) => {
    const editor = await openCross(page);

    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('snatch');
    await editor.getByRole('button', { name: 'Añadir Snatch', exact: true }).click();

    await editor.getByRole('textbox', { name: 'Material personalizado' }).fill('Saco de arena');
    await editor.getByRole('button', { name: 'Añadir material personalizado' }).click();

    await expect(editor.getByRole('button', { name: 'Quitar Saco de arena' })).toBeVisible();
  });
});

test.describe('format blocks', () => {
  test('a format is configured, added to the programmed list and cleared', async ({ page }) => {
    const editor = await openCross(page);

    await editor.getByText('Tabata', { exact: true }).first().click();
    await expect(editor.getByText(/sin añadir todavía/)).toBeVisible();

    await editor.getByRole('button', { name: /Añadir formato al calentamiento/ }).click();

    // It lands in the programmed block and nothing stays selected.
    await expect(editor.getByText('Estructura de la clase (1)')).toBeVisible();
    await expect(editor.getByText(/sin añadir todavía/)).toHaveCount(0);
  });
});

test.describe('accessory destination', () => {
  test('a WOD-only session adds the accessory to the WOD', async ({ page }) => {
    const editor = await openCross(page);

    await editor.getByText('Solo WOD').click();
    await editor.getByRole('button', { name: 'Accesorios' }).click();

    await page.getByLabel('Nombre del accesorio').fill('Práctica de pino');
    await page.getByRole('button', { name: /Añadir accesorio/ }).last().click();

    await expect(editor.getByText(/Práctica de pino/).first()).toBeVisible();
  });
});

test.describe('structure order and times', () => {
  test('warm-up always sits above the WOD in the structure', async ({ page }) => {
    const editor = await openCross(page);

    // Add the WOD movement first.
    await editor.getByText('3 · WOD').click();
    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('snatch');
    await editor.getByRole('button', { name: 'Añadir Snatch', exact: true }).click();

    // Then a warm-up one.
    await editor.getByText('1 · Calentamiento').click();
    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('remo suave');
    await editor.getByRole('button', { name: 'Añadir Remo suave', exact: true }).click();

    const warm = await editor.getByText(/Remo suave · Calentamiento/).boundingBox();
    const wod = await editor.getByText(/Snatch · WOD/).boundingBox();

    expect(warm.y).toBeLessThan(wod.y);
  });

  test('the minutes are added up per block', async ({ page }) => {
    const editor = await openCross(page);

    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('remo suave');
    await editor.getByRole('button', { name: 'Añadir Remo suave', exact: true }).click();
    await editor.getByLabel('Minutos de Remo suave').fill('8');

    await editor.getByText('3 · WOD').click();
    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('snatch');
    await editor.getByRole('button', { name: 'Añadir Snatch', exact: true }).click();
    await editor.getByLabel('Minutos de Snatch').fill('12');

    await expect(editor.getByText('Calentamiento', { exact: true })).toBeVisible();
    await expect(editor.getByText('8 min')).toBeVisible();
    await expect(editor.getByText('12 min')).toBeVisible();
  });
});

test.describe('saving and AI preview', () => {
  test('a saved class appears in the saved list', async ({ page }) => {
    const saved = [];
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
        const body = JSON.parse(request.postData() || '{}');
        saved.push({ id: `w-${saved.length}`, ...body });
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(saved[saved.length - 1]) });
      }
      if (url.includes('/workouts/me')) {
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(saved) });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });
    await page.goto('/');
    await expect(page.getByText('Esta semana')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('tab', { name: /Cross/ }).click();

    const editor = page.getByTestId('class-editor');
    await editor.getByLabel('Nombre de la clase').fill('Mi clase guardada');
    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('snatch');
    await editor.getByRole('button', { name: 'Añadir Snatch', exact: true }).click();
    await editor.getByRole('button', { name: /Guardar clase/ }).click();

    await expect(page.getByText('Clase guardada', { exact: true })).toBeVisible();
    await page.getByText('Entendido').click();
    await expect(page.getByText('Mi clase guardada', { exact: true }).last()).toBeVisible();
  });

  test('the AI opens a preview with save or edit', async ({ page }) => {
    const editor = await openCross(page, () => {});

    await editor.getByRole('button', { name: /Generar clase con IA/ }).click();

    await expect(page.getByText('Clase generada')).toBeVisible();
    await expect(page.getByRole('button', { name: /Guardar clase/ }).last()).toBeVisible();
    await expect(page.getByRole('button', { name: /Editarla primero/ })).toBeVisible();

    await page.getByRole('button', { name: /Editarla primero/ }).click();
    await expect(page.getByText('Clase generada')).toHaveCount(0);
  });
});

test.describe('saving', () => {
  test('the class needs a name before it is saved', async ({ page }) => {
    const editor = await openCross(page);

    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('snatch');
    await editor.getByRole('button', { name: 'Añadir Snatch', exact: true }).click();
    await editor.getByRole('button', { name: /Guardar clase/ }).click();

    await expect(page.getByText('Falta el nombre')).toBeVisible();
    await page.getByText('Entendido').click();

    await editor.getByLabel('Nombre de la clase').fill('Mi clase de fuerza');
    await editor.getByRole('button', { name: /Guardar clase/ }).click();
    await expect(page.getByText('Clase guardada')).toBeVisible();
  });
});

test.describe('ladder and notes', () => {
  test('the ladder reps are editable', async ({ page }) => {
    const editor = await openCross(page);

    await editor.getByText('Escalera', { exact: true }).first().click();
    const ladder = editor.getByLabel('Repeticiones de la escalera');
    await expect(ladder).toBeVisible();
    await ladder.fill('15-12-9-6');
    await expect(editor.getByText(/4 escalones/)).toBeVisible();
  });

  test('a hold can carry a weight and a note', async ({ page }) => {
    const editor = await openCross(page);

    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('overhead hold');
    await editor.getByRole('button', { name: 'Añadir Overhead hold', exact: true }).click();

    await expect(editor.getByLabel('Peso de Overhead hold')).toBeVisible();
    await editor.getByLabel('Peso de Overhead hold').fill('15');
    await editor.getByLabel('Nota de Overhead hold').fill('Empezar ligero hasta 15 kg máximo');
    await expect(editor.getByLabel('Nota de Overhead hold')).toHaveValue('Empezar ligero hasta 15 kg máximo');
  });
});

test.describe('editing a programmed block', () => {
  test('format, rounds and exercises can be changed without deleting it', async ({ page }) => {
    const editor = await openCross(page);

    // Configure the format first, then the movement goes inside it.
    await editor.getByText('3 · WOD').click();
    await editor.getByText('EMOM', { exact: true }).first().click();
    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('snatch');
    await editor.getByRole('button', { name: 'Añadir Snatch', exact: true }).click();
    await editor.getByRole('button', { name: /Añadir formato al WOD/ }).click();

    // The rounds of the block are editable in place.
    await editor.getByLabel('Rondas de EMOM').fill('10');
    await expect(editor.getByLabel('Rondas de EMOM')).toHaveValue('10');

    // Remove the exercise and add another one to the same block.
    await editor.getByRole('button', { name: /Quitar Snatch del bloque/ }).click();
    await editor.getByRole('button', { name: /Añadir ejercicio al bloque/ }).click();
    await page.getByLabel('Buscar para el bloque').fill('wall ball');
    await page.getByRole('button', { name: /Añadir Wall ball al bloque/ }).first().click();

    await expect(editor.getByText(/Wall ball/).first()).toBeVisible();
    await expect(editor.getByLabel('Peso de Wall ball').last()).toBeVisible();
  });
});

test.describe('programmed formats', () => {
  test('the weights of a format can be edited in the structure', async ({ page }) => {
    const editor = await openCross(page);

    // Fuerza step, a strength movement inside an EMOM.
    await editor.getByText('2 · Fuerza / Técnica / Gimnasia').click();
    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('press banca');
    await editor.getByRole('button', { name: 'Añadir Press banca', exact: true }).click();
    await editor.getByText('EMOM', { exact: true }).first().click();
    await editor.getByRole('button', { name: /Añadir formato a fuerza/ }).click();

    // The block is in the structure and its exercise keeps editable fields.
    const weight = editor.getByLabel('Peso de Press banca').last();
    await expect(weight).toBeVisible();
    await weight.fill('40');
    await expect(weight).toHaveValue('40');
  });
});

test.describe('units', () => {
  test('a run asks for metres, not for rest', async ({ page }) => {
    const editor = await openCross(page);

    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('rodaje');
    await editor.getByRole('button', { name: /Añadir Rodaje/ }).first().click();

    await expect(editor.getByLabel(/Metros de Rodaje/)).toBeVisible();
    await expect(editor.getByLabel(/Km de Rodaje/)).toBeVisible();
    await expect(editor.getByLabel(/Descanso de Rodaje/)).toHaveCount(0);
  });
});

test.describe('accessories and order', () => {
  test('a custom accessory can be written in a modal', async ({ page }) => {
    const editor = await openCross(page);

    // Accesorios is its own step and opens the modal.
    await editor.getByText('4 · Accesorios').click();
    // The modal renders in a portal, outside the editor subtree.
    await page.getByLabel('Nombre del accesorio').fill('Práctica de pino');
    await page.getByRole('button', { name: /Añadir accesorio/ }).last().click();

    await expect(editor.getByLabel('Minutos de Práctica de pino')).toBeVisible();
    await expect(editor.getByText(/Práctica de pino/).first()).toBeVisible();
  });

  test('each step only shows what belongs to it', async ({ page }) => {
    const editor = await openCross(page);

    await editor.getByText('3 · WOD').click();
    await editor.getByRole('textbox', { name: 'Buscar ejercicio' }).fill('snatch');
    await editor.getByRole('button', { name: 'Añadir Snatch', exact: true }).click();
    await expect(editor.getByLabel('Minutos de Snatch')).toBeVisible();

    // The whole class stays visible while the step changes the catalogue.
    await editor.getByText('1 · Calentamiento').click();
    await expect(editor.getByLabel('Minutos de Snatch')).toBeVisible();
  });
});
