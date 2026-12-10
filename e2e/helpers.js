/**
 * Shared readiness check for the E2E suite.
 *
 * <p>Every spec used to wait for a headline on the home screen. That headline is
 * copy, and copy changes: when it did, the whole suite failed at the first line
 * of every test and it looked like the app was broken.</p>
 *
 * <p>The bottom tab bar only exists once the session is restored and the
 * navigator has mounted, which is exactly what "the app is ready" means, and it
 * is not something a copy tweak can remove.</p>
 */
const { expect } = require('@playwright/test');

async function waitForApp(page, { timeout = 20_000 } = {}) {
  await expect(page.locator('[role="tablist"]')).toBeVisible({ timeout });
}

module.exports = { waitForApp };
