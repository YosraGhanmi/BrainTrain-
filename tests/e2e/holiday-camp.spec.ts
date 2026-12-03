import { test, expect } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@braintrain.tn';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'braintrain-admin';

// The holiday camp's request form (only when the admin has the camp on)
test.describe('Holiday camp form', () => {
  test('the child must fit the chosen age group', async ({ page }) => {
    await page.goto('/fr/stage');
    const ageGroup = page.locator('select[name=ageGroup]');
    test.skip((await ageGroup.count()) === 0, 'the camp is switched off');

    // Picking an age group shows its programme and price
    await ageGroup.selectOption('4-5');
    await expect(page.getByText(/DT$/).first()).toBeVisible();
    await page.locator('input[name=week]').first().check();
    await page.getByRole('button', { name: 'Continuer' }).click();

    // An 8-year-old in the 4-5 group is stopped, with a way to the right group
    await page.fill('[name=childFullName]', 'Test Camp');
    await page.fill('[name=childAge]', '8');
    await page.fill('[name=institution]', 'Ecole Test');
    await page.getByRole('button', { name: 'Continuer' }).click();
    const alert = page.locator('form [role=alert]');
    await expect(alert).toContainText('8 ans');
    await alert.getByRole('button', { name: /Passer au groupe 6-9/ }).click();
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page.locator('[name=parentFullName]')).toBeVisible();
  });
});

test.describe('Holiday camps admin', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin/login?role=admin');
    await page.getByLabel(/email/i).fill(ADMIN_EMAIL);
    await page.getByLabel('Password', { exact: true }).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /log in/i }).click();
    await page.waitForURL('**/admin', { timeout: 15_000 });
  });

  test('age groups and weeks can be added and removed', async ({ page }) => {
    await page.goto('/admin/holiday-camp');
    const bundles = page.locator('input[name=bundleRows]');
    const weeks = page.locator('input[name=weekRows]');
    const startBundles = Number(await bundles.inputValue());
    const startWeeks = Number(await weeks.inputValue());

    await page.getByRole('button', { name: 'Add an age group' }).click();
    await expect(bundles).toHaveValue(String(startBundles + 1));
    await page.getByRole('button', { name: 'Remove this age group' }).last().click();
    await expect(bundles).toHaveValue(String(startBundles));

    await page.getByRole('button', { name: 'Add a week' }).click();
    await expect(weeks).toHaveValue(String(startWeeks + 1));
    await page.getByRole('button', { name: 'Remove this week' }).last().click();
    await expect(weeks).toHaveValue(String(startWeeks));
  });

  test('preinscription cards switch the table', async ({ page }) => {
    await page.goto('/admin/preinscriptions');
    await page.locator('button[aria-pressed]', { hasText: 'Holiday camps' }).click();
    await expect(page).toHaveURL(/show=camps/);
    await expect(page.getByRole('button', { name: 'Week', exact: true })).toBeVisible();
  });
});
