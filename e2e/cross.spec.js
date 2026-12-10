// E2E for the Cross section: the tab exists, the interval clock runs and the
// Tabata protocol is understood (20/10 x 8).
const { test, expect } = require('@playwright/test');
const { waitForApp } = require('./helpers');

const API = 'https://fitness-backend-ly8m.onrender.com';

async function mockBackend(page) {
  await page.route(`${API}/**`, async (route) => {
    const url = route.request().url();
    if (url.includes('/ai/equipment')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { key: 'BODYWEIGHT', label: 'Peso corporal', icon: 'body-outline' },
          { key: 'DUMBBELLS', label: 'Mancuernas', icon: 'barbell-outline' },
          { key: 'BARBELL', label: 'Barra', icon: 'barbell-outline' },
          { key: 'MACHINE', label: 'Máquinas de gimnasio', icon: 'barbell-outline' },
          { key: 'CABLE_MACHINE', label: 'Poleas', icon: 'git-network-outline' },
          { key: 'BANDS', label: 'Gomas', icon: 'git-branch-outline' },
        ]),
      });
    }
    if (url.includes('/ai/muscles')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { key: 'FULL_BODY', label: 'Todo el cuerpo', icon: 'body-outline' },
          { key: 'BACK', label: 'Espalda', icon: 'arrow-up-circle-outline' },
          { key: 'CHEST', label: 'Pecho', icon: 'fitness-outline' },
          { key: 'BICEPS', label: 'Bíceps', icon: 'barbell-outline' },
          { key: 'TRICEPS', label: 'Tríceps', icon: 'barbell-outline' },
        ]),
      });
    }
    if (url.includes('/crossfit/heroes')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            key: 'hero-murph',
            name: 'Murph',
            dedication: 'Lt. Michael P. Murphy',
            wodType: 'FOR_TIME',
            rounds: null,
            structure: '1,6 km carrera · 100 dominadas · 200 flexiones · 300 sentadillas · 1,6 km carrera',
            description: 'El héroe más conocido.',
            equipment: 'Barra de dominadas, chaleco',
            scale: 'Divide en series de 5-10-15.',
            movements: ['Run', 'Pull-up', 'Push-up', 'Air Squat'],
          },
          {
            key: 'hero-dt',
            name: 'DT',
            dedication: 'Timothy P. Davis',
            wodType: 'FOR_TIME',
            rounds: 5,
            structure: '5 rondas: 12 peso muerto · 9 hang power clean · 6 push jerk',
            description: 'Cinco rondas con barra.',
            equipment: 'Barra',
            scale: 'Escala a 60/40 kg.',
            movements: ['Deadlift', 'Power Clean', 'Push Press'],
          },
        ]),
      });
    }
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
    localStorage.setItem('location-permission-asked', '1');
    // Counts document boots so a test can assert the SPA never reloaded.
    window.__e2eBoots = (window.__e2eBoots || 0) + 1;
  });
  await mockBackend(page);
  await page.goto('/');
  await waitForApp(page);
  await page.getByRole('tab', { name: /Cross/ }).click();
  await expect(page.getByText('Cronómetro', { exact: true })).toBeVisible();
}

test.use({ viewport: { width: 390, height: 844 } });

/** Opens the builder from the Cross tab: the class configuration is inline now. */
async function openBuilder(page) {
  await page.getByRole('button', { name: /Plantillas e IA del editor/ }).click();
  await page.waitForTimeout(300);
  // Nothing is preselected any more: choose the Cross scope and activity.
  await page.getByText('Cross y fuerza').first().click();
  await page.waitForTimeout(300);
  await page.getByText('Cross', { exact: true }).first().click();
  await page.waitForTimeout(300);
}

test.describe('cross section', () => {
  test('Cross is its own tab, separate from the sports tracker', async ({ page }) => {
    await openCross(page);

    await expect(page.getByText('Fuerza, funcional y WODs con coach')).toBeVisible();
    await expect(page.getByText('La clase del día + WOD')).toBeVisible();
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
    // The movement appears both in the scheme line and as its own row.
    await expect(page.getByText('Burpees', { exact: true })).toBeVisible();
    await expect(page.getByText('8×').first()).toBeVisible();
  });

  test('the AI can generate a whole class or only the WOD', async ({ page }) => {
    await openCross(page);

    let payload = null;
    await page.route(`${API}/**`, async (route) => {
      if (route.request().url().includes('/ai/generate-workout')) {
        payload = route.request().postDataJSON();
        return route.fulfill({
          status: 200, contentType: 'application/json',
          body: JSON.stringify({
            name: 'Clase Cross',
            activityType: 'CROSSFIT',
            wodType: 'AMRAP',
            exercises: [
              { name: 'Calentamiento general', durationSeconds: 240, phase: 'WARMUP' },
              { name: 'Burpees', reps: 10, phase: 'WOD' },
            ],
            warnings: [],
          }),
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });

    await openBuilder(page);
    await page.getByTestId('builder-tab-ai').click();

    // Both shapes are offered, and the class is the default.
    await expect(page.getByTestId('gen-session-type-CLASS')).toBeVisible();
    await expect(page.getByTestId('gen-session-type-WOD')).toBeVisible();

    await page.getByTestId('gen-session-type-WOD').click();
    await page.getByText('Generar entrenamiento').last().click();

    await expect(page.getByText('Clase Cross')).toBeVisible({ timeout: 15_000 });
    expect(payload.sessionType).toBe('WOD');
  });

  test('the Heroes section lists the hero WODs', async ({ page }) => {
    await openCross(page);

    await expect(page.getByText('Héroes', { exact: true })).toBeVisible();
    await expect(page.getByText('Murph', { exact: true })).toBeVisible();
    await expect(page.getByText('DT', { exact: true })).toBeVisible();
    await expect(page.getByText(/En memoria de|Lt. Michael P. Murphy/).first()).toBeVisible();
  });

  test('a hero opens its structure and starts a for-time clock', async ({ page }) => {
    await openCross(page);

    await page.getByText('Murph', { exact: true }).click();

    // Detail sheet with the real structure and the coach scaling.
    await expect(page.getByText('Estructura')).toBeVisible();
    await expect(page.getByText(/100 dominadas/).first()).toBeVisible();
    await expect(page.getByText('Escalado del coach')).toBeVisible();

    await page.getByText('Empezar el héroe').click();

    await expect(page.getByText('Héroe en curso')).toBeVisible();
    await expect(page.getByText('Terminar')).toBeVisible();

    // The stopwatch counts up.
    await page.waitForTimeout(2200);
    const times = await page.evaluate(() => Array.from(
      window.document.querySelectorAll('div'),
    )
      .map((el) => el.textContent || '')
      .filter((text) => /^\d{2}:\d{2}$/.test(text.trim()))
      .map((text) => text.trim()));

    expect(times.length).toBeGreaterThan(0);
    expect(times.some((value) => value !== '00:00')).toBe(true);
  });

  test('the builder opens scoped to Cross with its own templates', async ({ page }) => {
    await openCross(page);

    await openBuilder(page);

    await expect(page.getByText('Cross y fuerza').first()).toBeVisible();
    await expect(page.getByText('Plantillas').first()).toBeVisible();
  });

  test('a custom workout can add and remove exercises', async ({ page }) => {
    await openCross(page);
    await openBuilder(page);
    await page.getByText('Crear', { exact: true }).first().click();

    // The catalogue opens on the WOD block, so both of these are one tap away.
    await page.getByPlaceholder('Buscar ejercicio (snatch, toes to bar…)')
      .scrollIntoViewIfNeeded();
    await page.getByText('Burpee', { exact: true }).first().click();
    await page.getByText('Wall ball', { exact: true }).first().click();
    await expect(page.getByText('2 ejercicios en total')).toBeVisible();

    // Removing the first leaves exactly one, and it is still Wall ball:
    // index-based keys used to wipe the row that took its place.
    await page.getByTestId('remove-exercise-0').click();
    await expect(page.getByText('1 ejercicio en total')).toBeVisible();
    await expect(page.getByText('Wall ball', { exact: true }).first()).toBeVisible();
  });

  test('the catalogue has barbell lifts and gymnastics, not just gym machines', async ({ page }) => {
    await openCross(page);
    await openBuilder(page);
    await page.getByText('Crear', { exact: true }).first().click();

    const searchBox = page.getByPlaceholder('Buscar ejercicio (snatch, toes to bar…)');
    await searchBox.scrollIntoViewIfNeeded();

    // Snatch and its variants.
    await searchBox.fill('snatch');
    await expect(page.getByText('Power snatch', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Hang power snatch', { exact: true }).first()).toBeVisible();

    // Clean and jerk family.
    await searchBox.fill('clean and jerk');
    await expect(page.getByText('Clean and jerk', { exact: true }).first()).toBeVisible();

    // The gymnastics movements that were missing entirely.
    await searchBox.fill('toes');
    await expect(page.getByText('Toes-to-bar', { exact: true }).first()).toBeVisible();

    await searchBox.fill('chest');
    await expect(page.getByText('Chest-to-bar pull-up', { exact: true }).first()).toBeVisible();
  });

  test('a full class is split into blocks and only a WOD stays in one', async ({ page }) => {
    await openCross(page);
    await openBuilder(page);
    await page.getByText('Crear', { exact: true }).first().click();

    // Class mode offers the block selector.
    await expect(page.getByTestId('block-WARMUP')).toBeVisible();

    await page.getByTestId('block-WARMUP').click();
    await page.getByPlaceholder('Buscar ejercicio (snatch, toes to bar…)')
      .scrollIntoViewIfNeeded();
    await page.getByText('Carrera suave', { exact: true }).first().click();
    await expect(page.getByText('Calentamiento', { exact: true }).first()).toBeVisible();

    // Switching to WOD-only hides the blocks and keeps a single list.
    await page.getByTestId('session-type-WOD').click();
    await expect(page.getByTestId('block-WARMUP')).toHaveCount(0);
  });

  test('a saved workout can be reopened and edited', async ({ page }) => {
    // The saved list is fetched when the builder mounts, so the route has to be
    // in place before the app starts; registering it afterwards returns [].
    await page.addInitScript(() => {
      localStorage.setItem('token', 'test-token');
      localStorage.setItem('refreshToken', 'test-refresh');
      localStorage.setItem('user', JSON.stringify({ name: 'Tester' }));
      localStorage.setItem('location-permission-asked', '1');
    });
    await page.route(`${API}/**`, async (route) => {
      const url = route.request().url();
      if (url.includes('/workouts') && route.request().method() === 'GET') {
        return route.fulfill({
          status: 200, contentType: 'application/json',
          body: JSON.stringify([{
            id: 'w-9',
            name: 'Fran',
            difficulty: 'INTERMEDIATE',
            activityType: 'CROSSFIT',
            wodType: 'FOR_TIME',
            exercises: [
              { id: 'e1', name: 'Thruster', sets: 3, reps: 15, weight: 43, phase: 'WOD', orderIndex: 0 },
              { id: 'e2', name: 'Pull-up', sets: 3, reps: 15, phase: 'WOD', orderIndex: 1 },
            ],
          }]),
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });

    await page.goto('/');
    await waitForApp(page);
    await page.getByRole('tab', { name: /Cross/i }).click();
    await openBuilder(page);

    await page.getByTestId('builder-tab-saved').click();
    await page.getByTestId('edit-workout-w-9').click();

    // The form is prefilled, including the load that used to be dropped on the
    // floor when the session was saved.
    // Playwright has no getByDisplayValue: read the rendered input values.
    await expect(page.locator('input[value="Fran"]')).toBeVisible();
    await expect(page.locator('input[value="43"]')).toBeVisible();
    await expect(page.getByText('Guardar cambios')).toBeVisible();
  });

  test('the builder header shows both scopes as separate buttons', async ({ page }) => {
    await openCross(page);
    await openBuilder(page);

    const sports = page.getByText('Deportes', { exact: true }).first();
    const cross = page.getByText('Cross y fuerza', { exact: true }).first();
    await expect(sports).toBeVisible();
    await expect(cross).toBeVisible();

    // Undefined styles made the two labels overlap; they must have real boxes.
    const a = await sports.boundingBox();
    const b = await cross.boundingBox();
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(b.x).toBeGreaterThan(a.x + a.width - 2);
  });

  test('the coach offers muscle splits, muscles and equipment', async ({ page }) => {
    await openCross(page);

    // Splits: the combinations a lifter actually programmes.
    await expect(page.getByText('Espalda + bíceps')).toBeVisible();
    await expect(page.getByText('Glúteos + bíceps')).toBeVisible();
    await expect(page.getByText('Pecho + tríceps')).toBeVisible();

    // Individual muscles, including biceps and triceps separately.
    await expect(page.getByText('Bíceps', { exact: true })).toBeVisible();
    await expect(page.getByText('Tríceps', { exact: true })).toBeVisible();

    // Equipment is grouped, machines first.
    await expect(page.getByText('Material', { exact: true })).toBeVisible();
    await expect(page.getByText('Máquinas', { exact: true })).toBeVisible();
    await expect(page.getByText('Sin material')).toBeVisible();
  });

  test('a split plus equipment is sent to the coach', async ({ page }) => {
    await openCross(page);

    let payload = null;
    await page.route(`${API}/**`, async (route) => {
      if (route.request().url().includes('/ai/generate-workout')) {
        payload = route.request().postDataJSON();
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            name: 'Espalda + bíceps',
            description: 'Sesión de Cross',
            activityType: 'CROSSFIT',
            difficulty: 'INTERMEDIATE',
            targetMuscle: 'BACK,BICEPS',
            estimatedDuration: 2400,
            wodType: 'HYPERTROPHY',
            rounds: null,
            timeCapSeconds: null,
            repScheme: '',
            coachNotes: '',
            equipment: 'Mancuernas',
            warnings: [],
            exercises: [],
          }),
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });

    await page.getByText('Espalda + bíceps').click();
    await page.getByText('Peso libre', { exact: true }).click();
    await page.getByText('Mancuernas', { exact: true }).click();
    await page.getByText('Generar WOD').click();

    await expect(page.getByText('Espalda + bíceps').last()).toBeVisible({ timeout: 15_000 });
    expect(payload?.targetMuscles).toEqual(['BACK', 'BICEPS']);
    expect(payload?.equipment).toEqual(['DUMBBELLS']);
  });

  test('splits add up instead of replacing each other', async ({ page }) => {
    await openCross(page);

    let payload = null;
    await page.route(`${API}/**`, async (route) => {
      if (route.request().url().includes('/ai/generate-workout')) {
        payload = route.request().postDataJSON();
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ name: 'WOD', exercises: [], warnings: [] }),
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });

    // Two different focuses, both must survive into the request.
    await page.getByText('Espalda + bíceps').click();
    await page.getByText('Hombros + core').click();
    await page.getByText('Generar WOD').click();

    await expect.poll(() => payload?.targetMuscles ?? []).toEqual(
      expect.arrayContaining(['BACK', 'BICEPS', 'SHOULDERS', 'CORE']),
    );
  });

  test('muscles can be selected and cleared all at once', async ({ page }) => {
    await openCross(page);

    await page.getByText('Todos', { exact: true }).first().click();
    // Every muscle of the catalog is now on, so the hint lists the focus.
    await expect(page.getByText(/Sesión de .*espalda/)).toBeVisible();

    await page.getByText('Ninguno', { exact: true }).click();
    await expect(page.getByText('Sin enfoque: el coach reparte el trabajo por todo el cuerpo.')).toBeVisible();
  });

  test('the result shows the programmed scheme and the coach briefing', async ({ page }) => {
    await openCross(page);

    await page.route(`${API}/**`, async (route) => {
      if (route.request().url().includes('/ai/generate-workout')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            name: 'Escalera 20\'',
            description: 'WOD de CrossFit',
            activityType: 'CROSSFIT',
            difficulty: 'INTERMEDIATE',
            targetMuscle: 'FULL_BODY',
            estimatedDuration: 1200,
            wodType: 'LADDER',
            rounds: null,
            timeCapSeconds: 1200,
            repScheme: '21-15-9 por movimiento',
            coachNotes: 'Ritmo conservador las primeras rondas.',
            equipment: 'Barra',
            usedEquipment: ['BARBELL'],
            warnings: ['Para entrenar bíceps te falta material: Mancuernas.'],
            exercises: [
              { name: 'Thruster', sets: 1, reps: 21, orderIndex: 0, cue: 'Mancuernas más ligeras' },
            ],
          }),
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });

    await page.getByText('Generar WOD').click();

    await expect(page.getByText("Escalera 20'")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('21-15-9 por movimiento')).toBeVisible();
    await expect(page.getByText('Briefing del coach')).toBeVisible();
    await expect(page.getByText('Ritmo conservador las primeras rondas.')).toBeVisible();
    await expect(page.getByText('Escalado: Mancuernas más ligeras')).toBeVisible();
    await expect(page.getByText(/te falta material/)).toBeVisible();
  });

  test('starting a generated WOD saves it and opens the guided class', async ({ page }) => {
    await openCross(page);

    const calls = { saved: 0, guided: 0 };
    const generated = {
      name: 'Espalda + bíceps',
      description: 'Sesión de Cross',
      activityType: 'CROSSFIT',
      difficulty: 'INTERMEDIATE',
      targetMuscle: 'BACK,BICEPS',
      estimatedDuration: 2400,
      wodType: 'HYPERTROPHY',
      rounds: null,
      timeCapSeconds: null,
      repScheme: '4×12',
      coachNotes: 'Notas del coach',
      equipment: 'Poleas',
      warnings: [],
      exercises: [
        { name: 'Jalón al pecho', sets: 4, reps: 12, orderIndex: 0, muscleGroup: 'Espalda' },
        { name: 'Curl de bíceps en polea', sets: 4, reps: 12, orderIndex: 1, muscleGroup: 'Bíceps' },
      ],
    };

    await page.route(`${API}/**`, async (route) => {
      const url = route.request().url();
      if (url.includes('/ai/generate-workout/save')) {
        calls.saved += 1;
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ...generated, id: 'w-1' }),
        });
      }
      if (url.includes('/ai/generate-workout')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(generated),
        });
      }
      if (url.includes('/workouts/w-1/guided')) {
        calls.guided += 1;
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            name: 'Espalda + bíceps',
            activityType: 'CROSSFIT',
            levelLabel: 'Intermedio',
            totalSeconds: 2400,
            steps: [
              { title: 'Jalón al pecho', phase: 'MAIN', estimatedSeconds: 300, sets: 4, reps: 12 },
              { title: 'Curl de bíceps en polea', phase: 'MAIN', estimatedSeconds: 300, sets: 4, reps: 12 },
            ],
          }),
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });

    // The generator form is long, so the chips have to be scrolled into view
    // before they can be clicked.
    const split = page.getByText('Espalda + bíceps').first();
    await split.scrollIntoViewIfNeeded();
    await split.click();
    const generate = page.getByText('Generar WOD').first();
    await generate.scrollIntoViewIfNeeded();
    await generate.click();
    await expect(page.getByText('Espalda + bíceps').last()).toBeVisible({ timeout: 15_000 });

    const start = page.getByText('Empezar', { exact: true }).first();
    await start.scrollIntoViewIfNeeded();
    await start.click();

    // Pressing start must persist the generated session and open it as a
    // guided class, instead of dropping the athlete in the builder to save it
    // by hand.
    await expect(page.getByText('Jalón al pecho').filter({ visible: true }).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Curl de bíceps en polea').filter({ visible: true }).first()).toBeVisible();
    expect(calls.saved).toBe(1);
    expect(calls.guided).toBe(1);

    // And the page did not reload: the SPA is still the same document.
    const boots = await page.evaluate(() => window.__e2eBoots);
    expect(boots).toBe(1);
  });

  test('HYROX and DEKA are selectable and reach the coach as a goal', async ({ page }) => {    await openCross(page);

    let payload = null;
    await page.route(`${API}/**`, async (route) => {
      if (route.request().url().includes('/ai/generate-workout')) {
        payload = route.request().postDataJSON();
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            name: 'HYROX · Estaciones',
            description: 'Sesión HYROX',
            activityType: 'CROSSFIT',
            wodType: 'HYROX',
            exercises: [{ name: 'Ski Erg 1000 m', description: 'Ritmo constante' }],
            warnings: [],
          }),
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });

    // Both races are offered next to the plain Cross option.
    await expect(page.getByText('HYROX', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('DEKA', { exact: true }).first()).toBeVisible();

    await page.getByText('HYROX', { exact: true }).first().click();
    await expect(page.getByText('Cómo entrenarlo')).toBeVisible();

    await page.getByText('Simulación', { exact: true }).click();
    await page.getByText('Generar WOD').click();

    await expect(page.getByText('HYROX · Estaciones')).toBeVisible({ timeout: 15_000 });
    // The race travels as the goal so the backend routes to the hybrid engine,
    // and the shape travels as the format.
    expect(payload?.goal).toContain('hyrox');
    expect(payload?.format).toBe('SIMULATION');
  });

  test('a HYROX session can be built phase by phase and edited', async ({ page }) => {
    await openCross(page);
    await openBuilder(page);
    await page.getByText('Crear', { exact: true }).first().click();

    // The phase editor is only offered in the Cross scope.
    await expect(page.getByText('HYROX / DEKA por fases')).toBeVisible();
    await expect(page.getByText('Añade solo las fases que quieras hacer hoy')).toBeVisible();

    // Add a run phase and a station phase. Scoped to the phase editor: the
    // exercise catalogue below also has a "Carrera" entry, and a plain text
    // match would hit the wrong one.
    await page.getByText('Añadir fase').scrollIntoViewIfNeeded();
    await page.getByTestId('add-phase-RUN').click();
    await expect(page.getByText('1 fases', { exact: false })).toBeVisible();

    await page.getByTestId('add-phase-SKI_ERG').click();
    await expect(page.getByText('2 fases', { exact: false })).toBeVisible();

    // Each phase carries its own unit: km for the run, metres for the ski erg.
    await expect(page.getByText('Km', { exact: true })).toBeVisible();
    await expect(page.getByText('Metros', { exact: true })).toBeVisible();
  });
});
