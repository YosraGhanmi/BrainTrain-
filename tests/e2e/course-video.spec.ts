import { test, expect, type Page } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@braintrain.tn';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'braintrain-admin';
async function loginAsAdmin(page: Page) {
  await page.goto('/admin/login?role=admin');
  await page.getByLabel(/email/i).fill(ADMIN_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: /log in/i }).click();
  await page.waitForURL('**/admin', { timeout: 30_000 });
}

async function openStation(page: Page) {
  await page.goto('/admin/courses');
  await page.getByRole('link', { name: /Station 1 page/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return dialog;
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

test('a coach video can be prepared and removed before saving', async ({ page }) => {
  await loginAsAdmin(page);
  const dialog = await openStation(page);
  test.skip(!(await canEncodeH264(page)), 'this Chromium cannot encode H.264');
  const clip = await recordClip(page);
  await dialog.getByLabel('Coach video', { exact: true }).setInputFiles({
    name: 'clip.webm',
    mimeType: 'video/webm',
    buffer: clip,
  });
  await expect(dialog.locator('video')).toBeVisible({ timeout: 60_000 });
  await expect(dialog.locator('input[name=videoFile]')).toHaveValue(/^\/uploads\/courses\/\d+-video\.mp4$/);
  await expect(dialog.locator('input[name=videoPoster]')).toHaveValue(/^\/uploads\/courses\/\d+-poster\.jpg$/);
  await dialog.getByRole('button', { name: 'Remove' }).click();
  await expect(dialog.getByRole('button', { name: 'Choose a video' })).toBeVisible();
  await expect(dialog.locator('input[name=videoFile]')).toHaveValue('');
});
