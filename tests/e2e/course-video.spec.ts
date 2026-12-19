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

// Opens the first course in the course editor, with its Video settings open;
// returns the editor's form and the course's slug
async function openCourse(page: Page) {
  await page.goto('/admin/courses');
  await page.locator('a:has(span.line-clamp-3)').first().click();
  await page.waitForURL(/\/admin\/courses\/[^/?]+$/, { timeout: 30_000 });
  const form = page.locator('form:has(input[name=existingSlug])');
  await form.getByRole('button', { name: /^Video/ }).click();
  const slug = await form.locator('input[name=existingSlug]').inputValue();
  return { form, slug };
}

// The admin toast says how the save went (it clears ?saved=1 from the address)
const TOAST = { saved: 'Saved successfully.', error: 'Something went wrong. Please try again.' };

async function saveCourse(page: Page, form: ReturnType<Page['locator']>, outcome: keyof typeof TOAST = 'saved') {
  await form.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText(TOAST[outcome])).toBeVisible({ timeout: 30_000 });
}

// A 2-second WebM clip recorded from a canvas in the page: the test Chromium
// can't decode H.264 or HEVC, so a phone video can't be used here
async function recordClip(page: Page): Promise<Buffer> {
  const bytes = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext('2d')!;
    const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: 'video/webm' });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => chunks.push(e.data);
    const stopped = new Promise((resolve) => (recorder.onstop = resolve));
    recorder.start();
    const start = performance.now();
    await new Promise<void>((resolve) => {
      const frame = () => {
        const t = performance.now() - start;
        ctx.fillStyle = '#1400F6';
        ctx.fillRect(0, 0, 640, 360);
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect((t / 5) % 560, 140, 80, 80);
        if (t < 2000) requestAnimationFrame(frame);
        else resolve();
      };
      frame();
    });
    recorder.stop();
    await stopped;
    return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()));
  });
  return Buffer.from(bytes);
}

async function canEncodeH264(page: Page): Promise<boolean> {
  return page.evaluate(async () => {
    if (typeof VideoEncoder === 'undefined') return false;
    const { supported } = await VideoEncoder.isConfigSupported({ codec: 'avc1.42001f', width: 640, height: 360 });
    return Boolean(supported);
  });
}

async function setYouTubeLink(page: Page, url: string) {
  const { form, slug } = await openCourse(page);
  await form.locator('input[name=videoUrl]').fill(url);
  await saveCourse(page, form);
  return slug;
}

test.describe('Course videos', () => {
  test.beforeEach(async ({ page, context }) => {
    // Leaving an editor with unsaved changes asks first: always leave
    context.on('page', (p) => p.on('dialog', (d) => void d.accept()));
    page.on('dialog', (d) => void d.accept());
    await loginAsAdmin(page);
  });

  test('a YouTube link is saved and a non-YouTube link is refused', async ({ page }) => {
    const { form } = await openCourse(page);
    await form.locator('input[name=videoUrl]').fill('https://www.facebook.com/watch?v=1');
    await form.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'The YouTube link is not a YouTube video link' })).toBeVisible();

    await setYouTubeLink(page, `https://youtu.be/${YOUTUBE_ID}`);
    const reopened = await openCourse(page);
    await expect(reopened.form.locator('input[name=videoUrl]')).toHaveValue(`https://youtu.be/${YOUTUBE_ID}`);

    await setYouTubeLink(page, '');
  });

  test('the course page shows the YouTube video, then the robot again without a speaker button', async ({ page }) => {
    const slug = await setYouTubeLink(page, `https://www.youtube.com/shorts/${YOUTUBE_ID}`);
    await page.goto(`/en/course/${slug}`);
    const play = page.getByRole('button', { name: 'Play the course video' });
    await expect(play).toBeVisible();
    await expect(page.locator(`img[src*="i.ytimg.com/vi/${YOUTUBE_ID}"]`)).toBeVisible();
    await expect(page.locator('iframe')).toHaveCount(0);
    await play.click();
    await expect(page.locator(`iframe[src^="https://www.youtube-nocookie.com/embed/${YOUTUBE_ID}"]`)).toBeVisible();

    await setYouTubeLink(page, '');
    await page.goto(`/en/course/${slug}`);
    await expect(page.getByRole('button', { name: 'Play the course video' })).toHaveCount(0);
    await expect(page.locator('canvas').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /hear the description|mute/i })).toHaveCount(0);
  });

  test('an uploaded video replaces the robot, and removing it brings the robot back', async ({ page }) => {
    const { form, slug } = await openCourse(page);
    test.skip(!(await canEncodeH264(page)), 'this Chromium cannot encode H.264');
    const clip = await recordClip(page);

    await form.getByLabel('Course video', { exact: true }).setInputFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: clip });
    await expect(form.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
    await expect(form.locator('video')).toBeVisible({ timeout: 60_000 });
    await expect(form.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
    await expect(form.locator('input[name=videoUrl]')).toBeDisabled();
    await expect(form.getByText('Remove the uploaded video to use a YouTube link instead.')).toBeVisible();
    const videoFile = await form.locator('input[name=videoFile]').inputValue();
    expect(videoFile).toMatch(/^\/uploads\/courses\/\d+-video\.mp4$/);
    const videoPoster = await form.locator('input[name=videoPoster]').inputValue();
    expect(videoPoster).toMatch(/^\/uploads\/courses\/\d+-poster\.jpg$/);
    await saveCourse(page, form);

    await page.goto(`/en/course/${slug}`);
    await expect(page.locator('video')).toHaveCount(0);
    await page.getByRole('button', { name: 'Play the course video' }).click();
    await expect(page.locator(`video[src="${videoFile}"]`)).toBeVisible();

    const reopened = await openCourse(page);
    await reopened.form.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(reopened.form.locator('input[name=videoUrl]')).toBeEnabled();
    await saveCourse(page, reopened.form);

    await page.goto(`/en/course/${slug}`);
    await expect(page.getByRole('button', { name: 'Play the course video' })).toHaveCount(0);
    await expect(page.locator('canvas').first()).toBeVisible();
    expect((await page.request.get(videoFile)).status()).toBe(404);
    expect((await page.request.get(videoPoster)).status()).toBe(404);
  });

  test('a YouTube link disables the upload', async ({ page }) => {
    const { form } = await openCourse(page);
    await form.locator('input[name=videoUrl]').fill(`https://youtu.be/${YOUTUBE_ID}`);
    await expect(form.getByLabel('Course video', { exact: true })).toBeDisabled();
    await expect(form.getByText('Clear the YouTube link to upload a video instead.')).toBeVisible();
    await form.locator('input[name=videoUrl]').fill('https://www.facebook.com/watch?v=1');
    await expect(form.getByText("This isn't a YouTube link")).toBeVisible();
    await form.locator('input[name=videoUrl]').fill('');
    await expect(form.getByLabel('Course video', { exact: true })).toBeEnabled();
  });

  test('a form left open in another tab cannot bring back a replaced video', async ({ page, context }) => {
    const first = await openCourse(page);
    test.skip(!(await canEncodeH264(page)), 'this Chromium cannot encode H.264');
    const clip = await recordClip(page);
    const attach = async (form: ReturnType<Page['locator']>) => {
      await form.getByLabel('Course video', { exact: true }).setInputFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer: clip });
      await expect(form.locator('video')).toBeVisible({ timeout: 60_000 });
      return form.locator('input[name=videoFile]').inputValue();
    };
    const v1 = await attach(first.form);
    await saveCourse(page, first.form);

    // Tab B opens the course while it still has v1
    const tabB = await context.newPage();
    const stale = await openCourse(tabB);
    await expect(stale.form.locator('input[name=videoFile]')).toHaveValue(v1);

    // Tab A replaces v1 with v2, which deletes v1
    const second = await openCourse(page);
    const v2 = await attach(second.form);
    await saveCourse(page, second.form);
    expect((await page.request.get(v1)).status()).toBe(404);

    // Tab B saves: refused, and the course keeps v2
    await saveCourse(tabB, stale.form, 'error');
    await page.goto(`/en/course/${first.slug}`);
    await page.getByRole('button', { name: 'Play the course video' }).click();
    await expect(page.locator(`video[src="${v2}"]`)).toBeVisible();
    expect((await page.request.get(v2)).status()).toBe(200);

    const cleanup = await openCourse(page);
    await cleanup.form.getByRole('button', { name: 'Remove', exact: true }).click();
    await saveCourse(page, cleanup.form);
  });
});
