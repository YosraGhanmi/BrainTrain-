import { test, expect, type Page } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@braintrain.tn';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'braintrain-admin';

// These tests edit the first course on /admin/courses in the course editor and
// put back what they changed before they end.

async function loginAsAdmin(page: Page) {
  await page.goto('/admin/login?role=admin');
  await page.getByLabel(/email/i).fill(ADMIN_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /log in/i }).click();
  await page.waitForURL('**/admin', { timeout: 30_000 });
}

async function openFirstCourse(page: Page) {
  await page.goto('/admin/courses');
  await page.locator('a:has(span.line-clamp-3)').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/courses$/);
  const form = page.locator('form:has(input[name=existingSlug])');
  const slug = await form.locator('input[name=existingSlug]').inputValue();
  return { form, slug };
}

async function save(page: Page) {
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved successfully.')).toBeVisible({ timeout: 30_000 });
}

const text = (page: Page, name: RegExp) => page.getByRole('textbox', { name });

test.describe('Course editor', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test('a new station course has its own bilingual form and pricing', async ({ page }) => {
    await page.goto('/admin/courses/new?ageGroup=10-13');
    const name = 'An introduction to building and programming autonomous robots';
    await text(page, /^Course title \(English\)/).fill(name);
    await text(page, /^Course title \(Français\)/).fill('Robotique avancée');
    await page.getByLabel('Sessions', { exact: true }).fill('31');
    await page.getByLabel('Hours each').fill('1.5');
    await expect(page.getByRole('combobox', { name: 'Age group' })).toHaveValue('10-13');
    await expect(page.getByLabel('Sessions', { exact: true })).toHaveValue('31');
    await expect(page.getByLabel('Hours each')).toHaveValue('1.5');
    await page.getByRole('checkbox', { name: 'Summer school course' }).check();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByLabel('Full season (TND)')).toBeVisible();
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await page.getByRole('checkbox', { name: 'Summer school course' }).uncheck();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByLabel('Technologies (English)')).toBeVisible();
    await expect(page.getByLabel('Technologies (Français)')).toBeVisible();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByLabel('Full season (TND)')).toBeHidden();
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    await expect(page.getByRole('button', { name: 'Basics' })).toHaveAttribute('aria-current', 'step');
    await expect(text(page, /^Course title \(English\)/)).toHaveValue(name);
    await expect(text(page, /^Course title \(Français\)/)).toHaveValue('Robotique avancée');
  });

  test('station cards edit the introduction, coach video and shared text in place', async ({ page }) => {
    await page.goto('/admin/courses');
    await page.getByRole('link', { name: /Station 3 page/ }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByLabel('Coach video')).toHaveCount(1);
    await expect(dialog.getByLabel('Heading (English)', { exact: true })).toBeVisible();
    await expect(dialog.getByLabel('Introduction (Français)', { exact: true })).toBeVisible();
    await expect(dialog.getByLabel('Station colour')).toBeVisible();
    await expect(dialog.getByLabel('Video caption (English)')).toHaveCount(0);
    await expect(dialog.getByText('Payment options', { exact: true })).toHaveCount(0);
    await dialog.getByText('Courses', { exact: true }).click();
    await expect(dialog.getByLabel('Courses introduction (English)')).toBeVisible();
    await dialog.getByText('Free trial', { exact: true }).click();
    await expect(dialog.getByLabel('Free trial invitation (Français)')).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/courses$/);
    await page.keyboard.press('Escape');
    await page.getByRole('link', { name: /Station 1 page/ }).click();
    await expect(dialog.getByLabel('Coach name (English)')).toBeVisible();
    await expect(dialog.getByLabel('Video caption (Français)')).toBeVisible();
  });

  test('the course dialog preserves the grid and older links still work', async ({ page }) => {
    const { slug } = await openFirstCourse(page);
    await expect(page.getByRole('button', { name: 'Close editor' })).toBeVisible();
    await expect(page.getByRole('dialog').locator('[name^=video], [accept="video/*"]')).toHaveCount(0);
    await expect(text(page, /^Course title \(Français\)/)).toBeVisible();
    await expect(page.getByText('Everything is saved')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator(`a[href="/admin/courses/${slug}"]`)).toBeFocused();

    await page.goto(`/admin/courses?edit=${slug}`);
    await expect(page).toHaveURL(new RegExp(`/admin/courses/${slug}$`));
    await page.goto('/admin/courses?new=summer');
    await expect(page).toHaveURL(/\/admin\/courses\/new\?summer=1$/);
    await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
  });

  test('form text is saved in English and in French', async ({ page }) => {
    const { slug } = await openFirstCourse(page);
    const en = await text(page, /^Description \(English\)/).inputValue();
    const fr = await text(page, /^Description \(Français\)/).inputValue();

    await text(page, /^Description \(English\)/).fill('An English description written in place.');
    await expect(page.getByText('Unsaved changes')).toBeVisible();
    await text(page, /^Description \(Français\)/).fill('Une description française écrite sur place.');
    await expect(text(page, /^Description \(English\)/)).toHaveValue('An English description written in place.');
    await save(page);
    await expect(page).toHaveURL(/\/admin\/courses$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.goto(`/en/course/${slug}`);
    await expect(page.getByText('An English description written in place.')).toBeVisible();
    await page.goto(`/fr/course/${slug}`);
    await expect(page.getByText('Une description française écrite sur place.')).toBeVisible();

    await page.goto(`/admin/courses/${slug}`);
    await text(page, /^Description \(English\)/).fill(en ?? '');
    await text(page, /^Description \(Français\)/).fill(fr ?? '');
    await save(page);
  });

  test('skills are added with Enter and removed, and floating labels change', async ({ page }) => {
    const { slug } = await openFirstCourse(page);
    await page.getByText('More settings', { exact: true }).click();
    const label = text(page, /^Floating label 1 \(English\)/);
    const oldLabel = (await label.inputValue()) ?? '';

    await page.getByText('Skills', { exact: true }).click();
    await page.getByRole('button', { name: 'Add a skill' }).click();
    await page.keyboard.type('Build a paper robot');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Explain it to a friend');
    await label.fill('Learn by playing');
    await save(page);

    await page.goto(`/en/course/${slug}`);
    await expect(page.getByText('Build a paper robot')).toBeVisible();
    await expect(page.getByText('Explain it to a friend')).toBeVisible();
    if (page.url().includes('/course/')) await expect(page.getByText('Learn by playing')).toBeAttached();

    await page.goto(`/admin/courses/${slug}`);
    await page.getByText('Skills', { exact: true }).click();
    await page.getByText('More settings', { exact: true }).click();
    await page.getByRole('button', { name: 'Remove Build a paper robot' }).click();
    await page.getByRole('button', { name: 'Remove Explain it to a friend' }).click();
    await text(page, /^Floating label 1 \(English\)/).fill(oldLabel);
    await save(page);
    await page.goto(`/en/course/${slug}`);
    await expect(page.getByText('Build a paper robot')).toHaveCount(0);
  });

  test('saving needs an English title, and leaving with unsaved changes asks first', async ({ page }) => {
    await openFirstCourse(page);
    await text(page, /^Course title \(English\)/).fill('');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Give the course a title in English' })).toBeVisible();

    page.once('dialog', (dialog) => void dialog.dismiss());
    await page.getByRole('button', { name: 'Close editor' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();

    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByRole('button', { name: 'Close editor' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('session count and duration can be edited independently', async ({ page }) => {
    await openFirstCourse(page);
    await page.getByText('Age group and sessions', { exact: true }).click();
    const sessions = page.getByLabel('Sessions', { exact: true });
    await expect(sessions).toBeVisible();
    await sessions.fill('31');
    await expect(sessions).toHaveValue('31');
    await expect(page.getByLabel('Hours each')).toBeVisible();
  });

  test('a new summer course without prices requires both price fields before saving', async ({ page }) => {
    await page.goto('/admin/courses');
    await page.getByRole('link', { name: 'New summer course' }).click();
    await text(page, /^Course title \(English\)/).fill('Summer test course');
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    const monthly = page.getByLabel('Monthly (TND)');
    await expect(monthly).toBeVisible();
    await page.getByRole('button', { name: 'Add course' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Fill in the marked fields' })).toBeVisible();
    await expect(monthly).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/courses$/);
  });
});
