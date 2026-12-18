# Course Videos Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each course can show a short video (uploaded and compressed in the admin's browser, or a YouTube link) in place of the bubble robot on its course page.

**Architecture:** The admin's browser converts the raw file to a 720p H.264 MP4 under 9 MiB with Mediabunny (WebCodecs), makes a JPEG poster, and uploads both through a Server Action that fits the existing 10 MB limit. The course stores `videoFile`, `videoPoster`, `videoPortrait` and the existing `videoUrl` (now YouTube only) in the site content JSON. The course page shows the video or YouTube player when present, otherwise the bubble robot.

**Tech Stack:** Next.js 16 (App Router, Server Actions), React 19, TypeScript, next-intl, Mediabunny (new), Playwright for e2e, Node's built-in test runner through `tsx --test` for unit tests (new script).

**Spec:** `docs/superpowers/specs/2026-12-18-course-video-design.md`

## Global Constraints

- Server setup does not change: do not touch `bodySizeLimit: '10mb'` in `next.config.js`, `client_max_body_size 12m` in `scripts/vps/setup.sh`, or anything on the VPS.
- No em dashes (U+2014) in any text: code comments, UI copy, translations, commit messages.
- Admin UI copy is English. Public copy goes in `messages/en.json` and `messages/fr.json`.
- One video per course, shared by both languages.
- A course has an uploaded video or a YouTube link, never both. If both reach the server, the uploaded video wins and `videoUrl` is cleared.
- Target browsers: current Chrome, Edge, Opera, Brave, Safari. Firefox may show the "can't read" message for HEVC files.
- Do not delete `components/course/CourseSpriteShowcase.tsx` or `components/course/MarbleSprite.tsx`.
- Before running anything locally, read memory `project_local_dev_env.md`: start Docker and `docker start braintrain-dev-db`; pin `locale: 'en-US'`; Edge is missing on this machine, so run e2e through a throwaway config outside the repo whose `launchOptions.executablePath` is `%LOCALAPPDATA%/ms-playwright/chromium-1234/chrome-win64/chrome.exe`.
- Commit only on a feature branch (`git switch -c course-videos` before Task 1). Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never stage `tsconfig.tsbuildinfo`, `public/hero_video.mov`, the audit files or `palmares-hero-style-E-v2/`.

## Review Focus

1. **An old Facebook link saved in `videoUrl`:** the course page must show the bubble robot (not a broken player), and the admin field must show "This isn't a YouTube link". Pinned in Task 1 (`parseYouTubeUrl` returns null) and Task 4 (page falls back to the robot).
2. **A crafted `videoFile` value pointing outside `/uploads/courses/`** (another folder, `..`, or a full URL): the save must be refused and no file outside `uploads/courses` deleted. Pinned in Task 2 (`resolveCourseVideoFields` and `deleteUpload` tests).
3. **The admin presses Save while a video is still converting or uploading:** Save is disabled, so the course can't point at a file that doesn't exist yet. Pinned in Task 5 e2e.
4. **A video longer than 3 minutes:** stops before converting with the exact message, nothing uploaded. Pinned in Task 1 (`videoBitrateFor` returns null) and Task 5 (field shows the message).
5. **Replacing a video, then removing it:** each old MP4 and poster is deleted from disk, and the robot comes back. Pinned in Task 3 e2e (old file URL answers 404) and Task 5 e2e.

---

## File Structure

| File | Status | Responsibility |
|---|---|---|
| `lib/youtube.ts` | create | Parse a YouTube link into `{ id, short }`, build embed and thumbnail URLs |
| `lib/course-video.ts` | create | Shared constants, `videoBitrateFor()`, and `resolveCourseVideoFields()` (server-side validation of the form values) |
| `lib/compress-video.ts` | create | Browser-only: convert a `File` with Mediabunny, make the poster, report progress, support cancel |
| `lib/uploads.ts` | modify | Add `deleteUpload(url)` |
| `lib/content/types.ts`, `lib/coursesData.ts`, `lib/content/store.ts` | modify | New course fields and their normalization |
| `lib/admin/actions.ts` | modify | New `uploadCourseVideo`; `upsertCourse` and `deleteCourse` save, validate and clean up |
| `components/admin/CourseVideoField.tsx` | create | Admin field: upload with progress, preview, Replace/Remove, YouTube input, mutual exclusion, busy state |
| `components/admin/CoursesManager.tsx` | modify | Use `CourseVideoField` instead of the "Video link" input; disable Save while busy |
| `components/course/CourseVideo.tsx` | create | Public player: poster + play button, file mode and YouTube mode |
| `components/course/CourseSpriteShowcase.tsx` | modify | Remove the speaker button, speech code and its props |
| `app/[locale]/course/[slug]/page.tsx` | modify | Right column: video, YouTube, or robot with labels |
| `messages/en.json`, `messages/fr.json` | modify | `coursePage.playVideo` |
| `tests/unit/*.test.ts` | create | Unit tests run by `npm run test:unit` |
| `tests/e2e/course-video.spec.ts` | create | Admin to public page flows |
| `package.json` | modify | `mediabunny` dependency, `test:unit` script |

---

### Task 1: YouTube parser and bitrate math, with a unit test runner

**Files:**
- Create: `lib/youtube.ts`, `lib/course-video.ts`
- Modify: `package.json` (scripts)
- Test: `tests/unit/youtube.test.ts`, `tests/unit/course-video.test.ts`

**Interfaces:**
- Produces, in `lib/youtube.ts`:
  - `parseYouTubeUrl(url: string): { id: string; short: boolean } | null`
  - `youTubeEmbedUrl(id: string): string` returns `https://www.youtube-nocookie.com/embed/<id>?autoplay=1&rel=0&playsinline=1`
  - `youTubeThumbnailUrl(id: string): string` returns `https://i.ytimg.com/vi/<id>/hqdefault.jpg`
- Produces, in `lib/course-video.ts`:
  - `MIB = 1024 * 1024`
  - `TARGET_VIDEO_BYTES = 9 * MIB`, `MAX_VIDEO_BYTES = 9.5 * MIB` (client: retry or fail above this), `MAX_UPLOAD_BYTES = 9.9 * MIB` (client: video + poster), `SERVER_MAX_VIDEO_BYTES = 10 * MIB`, `SERVER_MAX_POSTER_BYTES = 1 * MIB`
  - `MAX_DURATION_SECONDS = 180`, `AUDIO_BITRATE = 96_000`, `MAX_VIDEO_BITRATE = 2_500_000`, `MAX_SHORT_SIDE = 720`, `POSTER_AT_SECONDS = 1`, `POSTER_QUALITY = 0.8`, `RETRY_BITRATE_FACTOR = 0.75`
  - `videoBitrateFor(durationSeconds: number): number | null`: `null` when `durationSeconds > 180`; otherwise `min(2_500_000, floor(TARGET_VIDEO_BYTES * 8 * 0.95 / durationSeconds) - 96_000)`; a duration of 0 or less (unknown) returns `2_500_000`.

- [ ] **Step 1: Add the unit test script**

In `package.json` scripts: `"test:unit": "tsx --test tests/unit/*.test.ts"`. (`tsx` is already a devDependency.)

- [ ] **Step 2: Write the failing tests**

`tests/unit/youtube.test.ts` (use `node:test` and `node:assert/strict`):

```ts
const ID = 'dQw4w9WgXcQ';
test('watch links', () => {
  assert.deepEqual(parseYouTubeUrl(`https://www.youtube.com/watch?v=${ID}`), { id: ID, short: false });
  assert.deepEqual(parseYouTubeUrl(`https://m.youtube.com/watch?v=${ID}&t=10`), { id: ID, short: false });
  assert.deepEqual(parseYouTubeUrl(`  https://youtube.com/watch?v=${ID}  `), { id: ID, short: false });
});
test('short links, shorts and embeds', () => {
  assert.deepEqual(parseYouTubeUrl(`https://youtu.be/${ID}?si=abc`), { id: ID, short: false });
  assert.deepEqual(parseYouTubeUrl(`https://www.youtube.com/shorts/${ID}`), { id: ID, short: true });
  assert.deepEqual(parseYouTubeUrl(`https://www.youtube.com/embed/${ID}`), { id: ID, short: false });
});
test('anything else is refused', () => {
  for (const url of ['', 'not a url', 'https://www.facebook.com/watch?v=123', 'https://www.youtube.com/watch?v=tooShort', `https://evil.com/watch?v=${ID}`, `javascript:alert(1)//youtu.be/${ID}`]) {
    assert.equal(parseYouTubeUrl(url), null, url);
  }
});
test('urls', () => {
  assert.equal(youTubeEmbedUrl(ID), `https://www.youtube-nocookie.com/embed/${ID}?autoplay=1&rel=0&playsinline=1`);
  assert.equal(youTubeThumbnailUrl(ID), `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);
});
```

`tests/unit/course-video.test.ts`:

```ts
test('one minute gets about 1.1 Mbps of video', () => {
  assert.equal(videoBitrateFor(60), Math.floor(9 * 1024 * 1024 * 8 * 0.95 / 60) - 96_000); // 1_099_376
});
test('short clips are capped', () => assert.equal(videoBitrateFor(5), 2_500_000));
test('unknown duration uses the cap', () => assert.equal(videoBitrateFor(0), 2_500_000));
test('three minutes is the limit', () => {
  assert.ok((videoBitrateFor(180) ?? 0) > 0);
  assert.equal(videoBitrateFor(180.5), null);
});
```

- [ ] **Step 3: Run to verify they fail**

Run: `npm run test:unit`
Expected: FAIL, modules `lib/youtube` and `lib/course-video` not found.

- [ ] **Step 4: Implement `lib/youtube.ts` and the constants plus `videoBitrateFor` in `lib/course-video.ts`**

Parse with `new URL()` inside try/catch; accept only `https:` or `http:` with hostname `youtube.com`, `www.youtube.com`, `m.youtube.com` or `youtu.be`; the id must match `/^[A-Za-z0-9_-]{11}$/`. `lib/course-video.ts` must not import anything Node-only, because the browser code in Task 5 imports it.

- [ ] **Step 5: Run to verify they pass**

Run: `npm run test:unit`
Expected: all tests PASS.

- [ ] **Step 6: Commit**

```bash
git add package.json lib/youtube.ts lib/course-video.ts tests/unit
git commit -m "Course videos: YouTube link parser and bitrate math, with unit tests"
```

---

### Task 2: Course fields, save validation and file cleanup helper

**Files:**
- Modify: `lib/course-video.ts`, `lib/uploads.ts`, `lib/content/types.ts:60-95` (`CourseEntry`), `lib/coursesData.ts:14-37` (`Course`) and the function that maps `CourseEntry` to `Course` in the same file, `lib/content/store.ts:1532` (course normalization)
- Test: `tests/unit/course-video.test.ts`, `tests/unit/uploads.test.ts`

**Interfaces:**
- Consumes: `parseYouTubeUrl` (Task 1).
- Produces:
  - On `CourseEntry` and `Course`: `videoFile?: string; videoPoster?: string; videoPortrait?: boolean;` (`videoUrl?: string` stays, now YouTube only). `Course` carries them unchanged (no localization).
  - In `lib/course-video.ts`:
    ```ts
    type CourseVideoInput = { videoFile: string; videoPoster: string; videoPortrait: string; videoUrl: string };
    type CourseVideoFields = { videoFile?: string; videoPoster?: string; videoPortrait?: boolean; videoUrl?: string };
    function resolveCourseVideoFields(input: CourseVideoInput): { ok: true; value: CourseVideoFields } | { ok: false; error: 'video-path' | 'youtube' };
    function isCourseUploadUrl(url: string): boolean; // /^\/uploads\/courses\/[A-Za-z0-9._-]+$/ and no ".."
    ```
  - In `lib/uploads.ts`: `deleteUpload(url: string): void`: does nothing unless `url` starts with `/uploads/` and `resolveUpload()` accepts its segments; ignores a missing file; never throws.

- [ ] **Step 1: Write the failing tests**

Add to `tests/unit/course-video.test.ts`:

```ts
const F = '/uploads/courses/1734530000000-video.mp4';
const P = '/uploads/courses/1734530000000-poster.jpg';
const YT = 'https://youtu.be/dQw4w9WgXcQ';
const empty = { videoFile: '', videoPoster: '', videoPortrait: '', videoUrl: '' };
test('uploaded video wins over a link', () => {
  assert.deepEqual(resolveCourseVideoFields({ videoFile: F, videoPoster: P, videoPortrait: 'true', videoUrl: YT }),
    { ok: true, value: { videoFile: F, videoPoster: P, videoPortrait: true, videoUrl: undefined } });
});
test('link alone is kept, trimmed', () => {
  assert.deepEqual(resolveCourseVideoFields({ ...empty, videoUrl: ` ${YT} ` }),
    { ok: true, value: { videoFile: undefined, videoPoster: undefined, videoPortrait: undefined, videoUrl: YT } });
});
test('nothing set means no video', () => {
  assert.deepEqual(resolveCourseVideoFields(empty),
    { ok: true, value: { videoFile: undefined, videoPoster: undefined, videoPortrait: undefined, videoUrl: undefined } });
});
test('a poster without a video is dropped', () => {
  assert.deepEqual(resolveCourseVideoFields({ ...empty, videoPoster: P }),
    { ok: true, value: { videoFile: undefined, videoPoster: undefined, videoPortrait: undefined, videoUrl: undefined } });
});
test('paths outside uploads/courses are refused', () => {
  for (const videoFile of ['/uploads/hero/x.mp4', '/uploads/courses/../hero/x.mp4', 'https://evil.com/x.mp4', '/uploads/courses/a/b.mp4']) {
    assert.deepEqual(resolveCourseVideoFields({ ...empty, videoFile, videoPoster: P }), { ok: false, error: 'video-path' }, videoFile);
  }
  assert.deepEqual(resolveCourseVideoFields({ ...empty, videoFile: F, videoPoster: '/uploads/hero/p.jpg' }), { ok: false, error: 'video-path' });
});
test('a link that is not YouTube is refused', () => {
  assert.deepEqual(resolveCourseVideoFields({ ...empty, videoUrl: 'https://www.facebook.com/watch?v=1' }), { ok: false, error: 'youtube' });
});
```

`tests/unit/uploads.test.ts`: set `process.env.UPLOADS_DIR` to a fresh `fs.mkdtempSync(path.join(os.tmpdir(), 'bt-uploads-'))` **before** `await import('../../lib/uploads')`, then:

```ts
test('deletes a file in an upload folder', () => {
  fs.mkdirSync(path.join(dir, 'courses'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'courses', 'a.mp4'), 'x');
  deleteUpload('/uploads/courses/a.mp4');
  assert.equal(fs.existsSync(path.join(dir, 'courses', 'a.mp4')), false);
});
test('ignores missing files and paths that leave the folder', () => {
  fs.writeFileSync(path.join(dir, 'secret.txt'), 'x');
  assert.doesNotThrow(() => deleteUpload('/uploads/courses/missing.mp4'));
  deleteUpload('/uploads/courses/../secret.txt');
  deleteUpload('/uploads/nope/secret.txt');
  deleteUpload('https://example.com/uploads/courses/a.mp4');
  deleteUpload('');
  assert.equal(fs.existsSync(path.join(dir, 'secret.txt')), true);
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npm run test:unit`
Expected: FAIL, `resolveCourseVideoFields` and `deleteUpload` not exported.

- [ ] **Step 3: Implement `resolveCourseVideoFields`, `isCourseUploadUrl` and `deleteUpload`**

`resolveCourseVideoFields` rules, in order: trim everything; if `videoFile` is non-empty, both `videoFile` and `videoPoster` must pass `isCourseUploadUrl` (poster may be empty) or return `video-path`, and `videoUrl` becomes `undefined`; if `videoFile` is empty, poster and portrait become `undefined`, and a non-empty `videoUrl` must pass `parseYouTubeUrl` or return `youtube`. `videoPortrait` is `true` only for the string `'true'`.

- [ ] **Step 4: Add the fields to `CourseEntry` and `Course`, and normalize them**

In `lib/content/store.ts` course normalization: `videoFile` and `videoPoster` as non-empty strings or `undefined`; `videoPortrait: c.videoPortrait === true ? true : undefined`. In `lib/coursesData.ts`, pass the three fields through wherever `videoUrl` is passed today.

- [ ] **Step 5: Run unit tests and the type check**

Run: `npm run test:unit` then `npx tsc --noEmit`
Expected: tests PASS; no type errors.

- [ ] **Step 6: Commit**

```bash
git add lib/course-video.ts lib/uploads.ts lib/content/types.ts lib/coursesData.ts lib/content/store.ts tests/unit
git commit -m "Course videos: course fields, save validation and upload cleanup helper"
```

---

### Task 3: Server actions: upload, save, delete

**Files:**
- Modify: `lib/admin/actions.ts` (new `uploadCourseVideo` near `upsertCourse`; `upsertCourse` at about line 812; `deleteCourse` at about line 953)
- Test: `tests/e2e/course-video.spec.ts` (created here, extended in Tasks 4 and 5)

**Interfaces:**
- Consumes: `resolveCourseVideoFields`, `SERVER_MAX_VIDEO_BYTES`, `SERVER_MAX_POSTER_BYTES` (Task 2), `deleteUpload` (Task 2), `saveUpload` (existing).
- Produces:
  ```ts
  export async function uploadCourseVideo(formData: FormData): Promise<{ ok: true; videoFile: string; videoPoster: string } | { ok: false; error: string }>;
  ```
  Form fields: `video` (File, `video/mp4`, 1 byte to 10 MiB) and `poster` (File, `image/jpeg`, 1 byte to 1 MiB). Saved as `uploads/courses/<Date.now()>-video.mp4` and `<same timestamp>-poster.jpg`. Returns `{ ok: false, error: 'Upload failed: <reason>' }` instead of throwing or redirecting, so the client can show it.
  - `upsertCourse` reads form fields `videoFile`, `videoPoster`, `videoPortrait`, `videoUrl`. Invalid values (from `resolveCourseVideoFields`) redirect to `/admin/courses?error=1`, same as the existing title check. Stored on the course: `...value` from the resolver. After `writeContent`, for an existing course, `deleteUpload` the previous `videoFile` and `videoPoster` when they differ from the new ones.
  - `deleteCourse` calls `deleteUpload` on the removed course's `videoFile` and `videoPoster` after `writeContent`.

- [ ] **Step 1: Write the failing e2e test**

In `tests/e2e/course-video.spec.ts`, with the admin login from `tests/e2e/holiday-camp.spec.ts` in `beforeEach`. The upload action has no UI yet, so this test drives the existing "Video link" input by its `name`, which stays `videoUrl` in Task 5:

```ts
test('a YouTube link is saved and a non-YouTube link is refused', async ({ page }) => {
  await page.goto('/admin/courses');
  await page.locator('button:has(span.line-clamp-3)').first().click(); // opens the first course
  const form = page.locator('form:has(input[name=existingSlug])').first();
  const slug = await form.locator('input[name=existingSlug]').inputValue();

  await form.locator('input[name=videoUrl]').fill('https://www.facebook.com/watch?v=1');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(page).toHaveURL(/error=1/);

  // (reopen the same course, as above)
  await form.locator('input[name=videoUrl]').fill('https://youtu.be/dQw4w9WgXcQ');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(page).toHaveURL(/saved=1/);
  // reopen: the input holds the link
  // teardown: clear the link and save, so the dev DB is left as found
});
```

Write the reopen steps as a local helper `openCourse(page, slug)` that clicks the course square whose form's `existingSlug` equals `slug`.

- [ ] **Step 2: Run to verify it fails**

Run (throwaway config, see Global Constraints): `npx playwright test tests/e2e/course-video.spec.ts --project=desktop-1440 -c <throwaway config>`
Expected: FAIL at `toHaveURL(/error=1/)`, because the Facebook link is saved today.

- [ ] **Step 3: Implement `uploadCourseVideo` and the `upsertCourse` and `deleteCourse` changes**

Start `uploadCourseVideo` with `await requireAdminOnly()`. Check type and size before calling `file.arrayBuffer()`.

- [ ] **Step 4: Run to verify it passes**

Run: same command as Step 2.
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/admin/actions.ts tests/e2e/course-video.spec.ts
git commit -m "Course videos: upload action, save validation and old file cleanup"
```

---

### Task 4: Course page: video or YouTube in place of the robot; speaker button removed

**Files:**
- Create: `components/course/CourseVideo.tsx`
- Modify: `components/course/CourseSpriteShowcase.tsx`, `app/[locale]/course/[slug]/page.tsx:246-266`, `messages/en.json`, `messages/fr.json`
- Test: `tests/e2e/course-video.spec.ts`

**Interfaces:**
- Consumes: `parseYouTubeUrl`, `youTubeEmbedUrl`, `youTubeThumbnailUrl` (Task 1); `Course.videoFile`, `videoPoster`, `videoPortrait`, `videoUrl` (Task 2).
- Produces:
  ```ts
  // 'use client'
  type CourseVideoProps =
    | { kind: 'file'; src: string; poster: string; portrait: boolean; title: string; playLabel: string }
    | { kind: 'youtube'; id: string; portrait: boolean; title: string; playLabel: string };
  export default function CourseVideo(props: CourseVideoProps): JSX.Element;
  ```
  - `CourseSpriteShowcase()` takes no props.
  - Translation key `coursePage.playVideo`: en `"Play the course video"`, fr `"Lancer la vidéo du cours"`.

Behavior to build (from the spec):
- Before the click: the poster (file mode: `poster`; YouTube mode: `youTubeThumbnailUrl(id)`) with a large round play button, a `<button>` whose `aria-label` is `playLabel`. Rounded corners and the soft shadow used by the left column's cards.
- File mode after the click: `<video src controls autoPlay playsInline preload="none" poster>`. Before the click, no `<video>` element is rendered at all, so nothing downloads. On the video's `error` event, show the poster alone with no play button.
- YouTube mode after the click: `<iframe src={youTubeEmbedUrl(id)} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen title={title}>`.
- Shape: `portrait` gives a 9:16 frame that fills the column height; otherwise a 16:9 frame that fills the column width, centered vertically. The column keeps its current height classes.
- Page right column, in order: `videoFile` set gives `CourseVideo` file mode; else `parseYouTubeUrl(videoUrl)` not null gives YouTube mode, with `portrait` set to `short`; else the gradient circle, `<CourseSpriteShowcase />` and the highlight chips as today. With a video, render no gradient circle and no chips.

- [ ] **Step 1: Write the failing e2e test**

```ts
test('the course page shows the YouTube video, then the robot again without a speaker button', async ({ page }) => {
  // set https://www.youtube.com/shorts/dQw4w9WgXcQ on a course through the admin (as in Task 3) and save
  await page.goto(`/en/course/${slug}`);
  const play = page.getByRole('button', { name: 'Play the course video' });
  await expect(play).toBeVisible();
  await expect(page.locator('img[src*="i.ytimg.com/vi/dQw4w9WgXcQ"]')).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);
  await play.click();
  await expect(page.locator('iframe[src^="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"]')).toBeVisible();

  // clear the link in the admin and save
  await page.goto(`/en/course/${slug}`);
  await expect(page.getByRole('button', { name: 'Play the course video' })).toHaveCount(0);
  await expect(page.locator('canvas').first()).toBeVisible(); // the robot
  await expect(page.getByRole('button', { name: /hear the description|mute/i })).toHaveCount(0);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx playwright test tests/e2e/course-video.spec.ts --project=desktop-1440 -c <throwaway config>`
Expected: FAIL, no "Play the course video" button.

- [ ] **Step 3: Remove the speaker button from `CourseSpriteShowcase`**

Drop the state, effect, toggle, button, the `lucide-react` import and both props; keep `MarbleSprite` and the wrapper `div` unchanged.

- [ ] **Step 4: Build `CourseVideo`, add the translation, and wire the page's right column**

- [ ] **Step 5: Run to verify it passes, on all three viewports**

Run: `npx playwright test tests/e2e/course-video.spec.ts tests/e2e/public-site.spec.ts -c <throwaway config>`
Expected: PASS on `mobile-390`, `tablet-820` and `desktop-1440`, including the existing no-horizontal-overflow checks.

- [ ] **Step 6: Look at it**

Take a screenshot of a course page at 1440 px wide with a Short (vertical) and with a normal YouTube link (horizontal), and one at 390 px. Check: the frame sits where the robot was, no labels, no layout jump against the left column. Fix anything off.

- [ ] **Step 7: Commit**

```bash
git add components/course app/[locale]/course messages
git commit -m "Course page: video or YouTube player in place of the robot; robot loses its speaker button"
```

---

### Task 5: Admin video field: compress in the browser, upload, preview, one source at a time

**Files:**
- Create: `lib/compress-video.ts`, `components/admin/CourseVideoField.tsx`
- Modify: `components/admin/CoursesManager.tsx:395-404` (replace the "Video link" `Field`) and the Save button at about line 421, `package.json` (dependency)
- Test: `tests/e2e/course-video.spec.ts`

**Interfaces:**
- Consumes: constants and `videoBitrateFor` (Task 1), `parseYouTubeUrl` (Task 1), `uploadCourseVideo` (Task 3).
- Produces:
  ```ts
  // lib/compress-video.ts (browser only)
  export class VideoTooLongError extends Error {}
  export class UnreadableVideoError extends Error {}
  export async function compressVideo(file: File, opts: { onProgress: (fraction: number) => void; signal: AbortSignal }):
    Promise<{ video: Blob; poster: Blob; portrait: boolean }>;

  // components/admin/CourseVideoField.tsx ('use client')
  export default function CourseVideoField(props: {
    videoFile?: string; videoPoster?: string; videoPortrait?: boolean; videoUrl?: string;
    onBusyChange: (busy: boolean) => void;
  }): JSX.Element;
  ```
  The field renders hidden inputs `videoFile`, `videoPoster`, `videoPortrait` (`'true'` or `''`) and a text input `videoUrl`, all inside the course `<form>`.

`compressVideo` (spec values from Task 1's constants):
- `npm install mediabunny`. Load it with `await import('mediabunny')` inside `compressVideo`, so it is only downloaded when a video is picked.
- `new Input({ source: new BlobSource(file), formats: ALL_FORMATS })`. If there is no video track, or the track cannot be decoded (`await track.canDecode()` false), throw `UnreadableVideoError`.
- `videoBitrateFor(await input.computeDuration())`; `null` throws `VideoTooLongError`.
- `Conversion.init({ input, output, video: { codec: 'avc', bitrate, and width or height so the shorter displayed side is at most 720 }, audio: { codec: 'aac' or, when AAC can't be encoded, 'opus', bitrate: 96_000 } })` with `new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() })`. If `conversion.isValid` is false, throw `UnreadableVideoError`. Wire `conversion.onProgress` to `onProgress`, and `signal` to `conversion.cancel()`.
- If the result is over `MAX_VIDEO_BYTES`, convert once more at `bitrate * 0.75`; still over, throw `Error('Video too large after compression')`.
- Poster: from the converted MP4, the frame at `min(1, duration / 2)` seconds, drawn at the video's display size, `canvas.toBlob('image/jpeg', 0.8)`. `portrait = displayHeight > displayWidth`.
- If `video.size + poster.size > MAX_UPLOAD_BYTES`, throw `Error('Video too large after compression')`.
- Check every Mediabunny call against the installed version's docs and types; the names above come from its README, not from running code.

`CourseVideoField` states and exact copy:
- Empty: file input `accept="video/*"` labelled "Course video", help text "Any video from a phone or camera. It is prepared automatically."
- Converting: progress bar and "Preparing video... 40%", plus a "Cancel" button.
- Uploading: "Uploading..." plus "Cancel" (aborting means ignoring the action's result and returning to the previous state).
- Attached: `<video controls preload="metadata" poster>` preview and buttons "Replace" and "Remove".
- Errors (the previous video, if any, stays attached):
  - `VideoTooLongError`: "This video is longer than 3 minutes. Course videos should be about 1 minute."
  - `UnreadableVideoError`: "This browser can't read this video. Open the admin in Chrome or Edge."
  - anything else: "Something went wrong preparing this video. Please try again."
  - upload `{ ok: false }`: its `error` text.
- YouTube input labelled "YouTube link (optional)", placeholder `https://www.youtube.com/watch?v=...`:
  - disabled while a video is attached, hint "Remove the uploaded video to use a YouTube link instead."
  - when it has text, the file input is disabled, hint "Clear the YouTube link to upload a video instead."
  - when its text is non-empty and `parseYouTubeUrl` returns null, show "This isn't a YouTube link" (also on first render, for an old Facebook link).
- A disabled `videoUrl` input is not submitted by the browser; that is fine, because the server clears `videoUrl` when `videoFile` is set.
- `onBusyChange(true)` while converting or uploading. In `CourseFormFields`, keep `const [videoBusy, setVideoBusy] = useState(false)` and pass `disabled={videoBusy}` to the Save `PendingSubmitButton`.

- [ ] **Step 1: Write the failing e2e tests**

The Playwright Chromium cannot decode H.264 or HEVC, so the test makes its own source clip: in the page, draw a moving square on a 640x360 canvas, record 2 seconds with `MediaRecorder(canvas.captureStream(30), { mimeType: 'video/webm' })`, return the bytes as an array, and pass them to `setInputFiles({ name: 'clip.webm', mimeType: 'video/webm', buffer })`. Skip the upload tests when `await VideoEncoder.isConfigSupported({ codec: 'avc1.42001f', width: 640, height: 360 })` is not supported in that browser, with the reason "this Chromium cannot encode H.264".

```ts
test('an uploaded video replaces the robot, and removing it brings the robot back', async ({ page }) => {
  // open a course, setInputFiles on the "Course video" input with the clip
  // while converting: the Save button is disabled
  await expect(form.getByRole('button', { name: 'Save' })).toBeDisabled();
  await expect(form.locator('video')).toBeVisible({ timeout: 30_000 });      // attached preview
  await expect(form.locator('input[name=videoUrl]')).toBeDisabled();
  await expect(form.getByText('Remove the uploaded video to use a YouTube link instead.')).toBeVisible();
  const videoFile = await form.locator('input[name=videoFile]').inputValue();
  expect(videoFile).toMatch(/^\/uploads\/courses\/\d+-video\.mp4$/);
  await form.getByRole('button', { name: 'Save' }).click();

  await page.goto(`/en/course/${slug}`);
  await page.getByRole('button', { name: 'Play the course video' }).click();
  await expect(page.locator(`video[src="${videoFile}"]`)).toBeVisible();

  // admin: Remove, Save
  await page.goto(`/en/course/${slug}`);
  await expect(page.locator('canvas').first()).toBeVisible();
  expect((await page.request.get(videoFile)).status()).toBe(404);              // old file deleted
});

test('a YouTube link disables the upload', async ({ page }) => {
  // open a course, fill videoUrl with https://youtu.be/dQw4w9WgXcQ
  await expect(form.getByLabel('Course video')).toBeDisabled();
  await expect(form.getByText('Clear the YouTube link to upload a video instead.')).toBeVisible();
  await form.locator('input[name=videoUrl]').fill('https://www.facebook.com/watch?v=1');
  await expect(form.getByText("This isn't a YouTube link")).toBeVisible();
  // leave without saving
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx playwright test tests/e2e/course-video.spec.ts --project=desktop-1440 -c <throwaway config>`
Expected: FAIL, no "Course video" input.

- [ ] **Step 3: Install Mediabunny and implement `compressVideo`**

Run: `npm install mediabunny`

- [ ] **Step 4: Implement `CourseVideoField` and wire it into `CoursesManager`**

- [ ] **Step 5: Run to verify they pass**

Run: `npx playwright test tests/e2e/course-video.spec.ts -c <throwaway config>` and `npm run test:unit` and `npx tsc --noEmit` and `npm run lint`
Expected: all PASS (upload tests may be skipped with the stated reason if this Chromium has no H.264 encoder; say so in the report).

- [ ] **Step 6: Manual check in real browsers**

Start the app (`npm run dev`) and, in the admin, upload:
- a real iPhone video (HEVC, ideally HDR) in Chrome and in Edge: it converts, colors look normal next to the original, and the course page plays it with sound;
- the same file in Firefox: the "This browser can't read this video. Open the admin in Chrome or Edge." message appears and nothing is uploaded;
- a video over 3 minutes: the length message appears before any conversion.
Report each result. If HDR colors are washed out, check Mediabunny's color handling options before anything else and report back rather than shipping it.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json lib/compress-video.ts components/admin/CourseVideoField.tsx components/admin/CoursesManager.tsx tests/e2e/course-video.spec.ts
git commit -m "Course videos: admin field that compresses in the browser, with YouTube as the alternative"
```
