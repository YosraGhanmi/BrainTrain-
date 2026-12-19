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
  await page.waitForURL(/\/admin\/courses\/[^/?]+$/, { timeout: 30_000 });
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

  test('a course opens as its own page and older pop-up links lead to it', async ({ page }) => {
    const { slug } = await openFirstCourse(page);
    await expect(page.getByRole('link', { name: 'Courses' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Français' })).toBeVisible();
    await expect(page.getByText('Everything is saved')).toBeVisible();

    await page.goto(`/admin/courses?edit=${slug}`);
    await expect(page).toHaveURL(new RegExp(`/admin/courses/${slug}$`));
    await page.goto('/admin/courses?new=summer');
    await expect(page).toHaveURL(/\/admin\/courses\/new\?summer=1$/);
    await expect(page.getByRole('button', { name: 'Add course' })).toBeVisible();
  });

  test('text typed on the page is saved in English and in French', async ({ page }) => {
    const { slug } = await openFirstCourse(page);
    const en = await text(page, /^Description \(English\)/).textContent();
    await page.getByRole('button', { name: 'Français' }).click();
    const fr = await text(page, /^Description \(Français\)/).textContent();
    await page.getByRole('button', { name: 'English' }).click();

    await text(page, /^Description \(English\)/).fill('An English description written in place.');
    await expect(page.getByText('Unsaved changes')).toBeVisible();
    await page.getByRole('button', { name: 'Français' }).click();
    await text(page, /^Description \(Français\)/).fill('Une description française écrite sur place.');
    // Switching back keeps what was typed in English
    await page.getByRole('button', { name: 'English' }).click();
    await expect(text(page, /^Description \(English\)/)).toHaveText('An English description written in place.');
    await save(page);
    await expect(page).toHaveURL(new RegExp(`/admin/courses/${slug}`));
    await expect(page.getByText('Everything is saved')).toBeVisible();

    await page.goto(`/en/course/${slug}`);
    await expect(page.getByText('An English description written in place.')).toBeVisible();
    await page.goto(`/fr/course/${slug}`);
    await expect(page.getByText('Une description française écrite sur place.')).toBeVisible();

    await page.goto(`/admin/courses/${slug}`);
    await text(page, /^Description \(English\)/).fill(en ?? '');
    await page.getByRole('button', { name: 'Français' }).click();
    await text(page, /^Description \(Français\)/).fill(fr ?? '');
    await save(page);
  });

  test('skills are added with Enter and removed, and floating labels change', async ({ page }) => {
    const { slug } = await openFirstCourse(page);
    const label = text(page, /^Floating label 1 \(English\)/);
    const oldLabel = (await label.textContent()) ?? '';

    await page.getByRole('button', { name: 'Add a skill' }).click();
    await page.keyboard.type('Build a paper robot');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Explain it to a friend');
    await label.fill('Learn by playing');
    await save(page);

    await page.goto(`/en/course/${slug}`);
    await expect(page.getByText('Build a paper robot')).toBeVisible();
    await expect(page.getByText('Explain it to a friend')).toBeVisible();
    await expect(page.getByText('Learn by playing')).toBeAttached();

    await page.goto(`/admin/courses/${slug}`);
    await page.getByRole('button', { name: 'Remove Build a paper robot' }).click();
    await page.getByRole('button', { name: 'Remove Explain it to a friend' }).click();
    await text(page, /^Floating label 1 \(English\)/).fill(oldLabel);
    await save(page);
    await page.goto(`/en/course/${slug}`);
    await expect(page.getByText('Build a paper robot')).toHaveCount(0);
  });

  test('saving needs an English title, and leaving with unsaved changes asks first', async ({ page }) => {
    const { slug } = await openFirstCourse(page);
    await text(page, /^Course title \(English\)/).fill('');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Give the course a title in English' })).toBeVisible();

    page.once('dialog', (dialog) => void dialog.dismiss());
    await page.getByRole('link', { name: 'Courses' }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/courses/${slug}$`));

    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByRole('link', { name: 'Courses' }).click();
    await expect(page).toHaveURL(/\/admin\/courses$/);
  });

  test('a session count changed in the settings shows on the page preview at once', async ({ page }) => {
    await openFirstCourse(page);
    // The sessions box on the page opens the settings that hold it
    await page.getByRole('button', { name: /^\d+\s*sessions$/ }).click();
    const sessions = page.getByLabel('Sessions', { exact: true });
    await expect(sessions).toBeVisible();
    await sessions.fill('31');
    await expect(page.getByRole('button', { name: /^31\s*sessions$/ })).toBeVisible();
  });

  test('a new summer course without prices opens the Prices settings instead of saving', async ({ page }) => {
    await page.goto('/admin/courses/new?summer=1');
    await text(page, /^Course title \(English\)/).fill('Summer test course');
    const monthly = page.getByLabel('Monthly (TND)');
    await expect(monthly).toBeHidden();
    await page.getByRole('button', { name: 'Add course' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Fill in the fields marked in the settings' })).toBeVisible();
    await expect(monthly).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/courses\/new\?summer=1$/);
  });
});
