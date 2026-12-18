import { test, expect, type Page } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@braintrain.tn';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'braintrain-admin';
const YOUTUBE_ID = 'dQw4w9WgXcQ';

// These tests edit the first course on /admin/courses and put it back the way
// they found it (no video, no link) before they end.

async function loginAsAdmin(page: Page) {
  await page.goto('/admin/login?role=admin');
  await page.getByLabel(/email/i).fill(ADMIN_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /log in/i }).click();
  await page.waitForURL('**/admin', { timeout: 30_000 });
}

// Opens the first course's edit form; returns the form and the course's slug
async function openCourse(page: Page) {
  await page.goto('/admin/courses');
  await page.locator('button:has(span.line-clamp-3)').first().click();
  const form = page.locator('form:has(input[name=existingSlug])').first();
  const slug = await form.locator('input[name=existingSlug]').inputValue();
  return { form, slug };
}

// The admin toast says how the save went (it clears ?saved=1 from the address)
const TOAST = { saved: 'Saved successfully.', error: 'Something went wrong. Please try again.' };

async function saveCourse(page: Page, form: ReturnType<Page['locator']>, outcome: keyof typeof TOAST = 'saved') {
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText(TOAST[outcome])).toBeVisible({ timeout: 30_000 });
}

async function setYouTubeLink(page: Page, url: string) {
  const { form, slug } = await openCourse(page);
  await form.locator('input[name=videoUrl]').fill(url);
  await saveCourse(page, form);
  return slug;
}

test.describe('Course videos', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test('a YouTube link is saved and a non-YouTube link is refused', async ({ page }) => {
    const { form } = await openCourse(page);
    await form.locator('input[name=videoUrl]').fill('https://www.facebook.com/watch?v=1');
    await saveCourse(page, form, 'error');

    await setYouTubeLink(page, `https://youtu.be/${YOUTUBE_ID}`);
    const reopened = await openCourse(page);
    await expect(reopened.form.locator('input[name=videoUrl]')).toHaveValue(`https://youtu.be/${YOUTUBE_ID}`);

    await setYouTubeLink(page, '');
  });
});
