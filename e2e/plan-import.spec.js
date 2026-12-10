// E2E for the PaceForge hand-off: the .json exported by the plan engine is
// imported as a plan, and a PDF is refused with an explanation instead of a
// generic "el fichero no es válido".
const { test, expect } = require('@playwright/test');
const { waitForApp } = require('./helpers');

const API = 'https://fitness-backend-ly8m.onrender.com';

const planFile = {
  format: 'paceforge-plan',
  version: 1,
  generatedAt: '2026-12-10T08:00:00.000Z',
  name: 'Maratón · Valencia',
  startDate: '2026-12-14',
  weeks: 12,
  sessions: [
    { sessionDate: '2026-12-14', activityType: 'RUNNING', duration: 2700, notes: 'Rodaje suave', structure: '[]' },
    { sessionDate: '2026-12-16', activityType: 'RUNNING', duration: 3600, notes: 'Series 6x1000', structure: '[]' },
  ],
};

test.use({ viewport: { width: 390, height: 844 } });

async function openImport(page) {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'test-token');
    localStorage.setItem('refreshToken', 'test-refresh');
    localStorage.setItem('user', JSON.stringify({ name: 'Tester' }));
    localStorage.setItem('location-permission-asked', '1');
  });
  await page.route(`${API}/**`, (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: '[]',
  }));
  await page.goto('/');
  await waitForApp(page);

  await page.getByText('Importar mi plan').first().click();
  await page.getByText('Documento', { exact: true }).first().click();
}

/** Picks a document through the browser file chooser. */
async function pick(page, { name, mimeType, content }) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.getByText('Elegir documento').first().click(),
  ]);
  await chooser.setFiles({ name, mimeType, buffer: Buffer.from(content, 'utf8') });
}

test.describe('plan hand-off from PaceForge', () => {
  test('the exported .json is imported as a plan', async ({ page }) => {
    let posted = null;
    await openImport(page);
    await page.route(`${API}/plans`, async (route) => {
      if (route.request().method() === 'POST') {
        posted = route.request().postDataJSON();
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ...posted, id: 'plan-1', totalCount: posted.sessions.length }),
        });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    });

    await pick(page, {
      name: 'maraton-valencia.paceforge.json',
      mimeType: 'application/json',
      content: JSON.stringify(planFile),
    });

    await expect(page.getByText('Plan importado')).toBeVisible({ timeout: 10_000 });
    expect(posted?.name).toBe('Maratón · Valencia');
    expect(posted?.weeks).toBe(12);
    expect(posted?.sessions).toHaveLength(2);
    expect(posted?.sessions[0]).toMatchObject({
      sessionDate: '2026-12-14',
      activityType: 'RUNNING',
      duration: 2700,
    });
  });

  test('a PDF is refused with the path that does work', async ({ page }) => {
    await openImport(page);

    await pick(page, {
      name: 'plan.pdf',
      mimeType: 'application/pdf',
      content: '%PDF-1.7\n%âãÏÓ\n1 0 obj\n',
    });

    await expect(page.getByText('Los PDF no se pueden importar')).toBeVisible();
    await expect(page.getByText(/Enviar a NoRepForge \(\.json\)/)).toBeVisible();
  });

  test('a plain text routine still goes to the AI', async ({ page }) => {
    await openImport(page);

    await pick(page, {
      name: 'rutina.txt',
      mimeType: 'text/plain',
      content: '- 4x10 sentadillas 80kg',
    });

    await expect(page.getByText('- 4x10 sentadillas 80kg')).toBeVisible();
    await expect(page.getByText('Plan importado')).toHaveCount(0);
  });

  test('the planner is one tap away from Home', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('token', 'test-token');
      localStorage.setItem('refreshToken', 'test-refresh');
      localStorage.setItem('user', JSON.stringify({ name: 'Tester' }));
      localStorage.setItem('location-permission-asked', '1');
    });
    await page.route(`${API}/**`, (route) => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: '[]',
    }));
    await page.goto('/');
    await waitForApp(page);

    // A plan sent from PaceForge lands in the planner, so it needs a door.
    await page.getByText('Ver mi planificador').first().click();
    await expect(page.getByText('Planificador', { exact: true })).toBeVisible();
  });
});
