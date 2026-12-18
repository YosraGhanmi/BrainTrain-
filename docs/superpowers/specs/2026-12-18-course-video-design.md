# Course videos: design

Date: 2026-12-18
Status: approved by the user on 2026-12-18, with the changes listed under "Changes after review"

## Changes after review

The user approved approach A and asked for three changes, all folded into the sections below:

1. The floating highlight labels do not appear around the video. They only appear with the bubble robot.
2. The speaker button (reads the description aloud) is removed from the bubble robot entirely.
3. The YouTube link stays as a second way to give a course a video. A course has either an uploaded video or a YouTube link, never both: the link field is disabled while an uploaded video is attached, and enabled again once the admin removes it.

Browser support was also settled: current Chrome, Edge, Opera, Brave and Safari must work. Firefox may show a "use Chrome or Edge" message for iPhone (HEVC) videos it cannot read.

## Intent

The owner is filming a short video (about 1 minute) for each course. Each video should play on its course page, in the spot where the bubble robot sits today.

The owner uploads from his computer, and he must never have to compress, convert or resize anything himself. He picks the file straight from the phone or camera, and the site does the rest.

The server setup must not change: no Nginx edit, no SSH session, no new service on the VPS. Everything ships through the normal push-to-deploy.

## Goals

- The admin picks a raw video of any size (an iPhone .mov of 300 MB included) in the course edit form. The site turns it into a web-friendly MP4 under 10 MB, uploads it and attaches it to the course.
- The course page shows the video in place of the bubble robot. A course with no video keeps the bubble robot, exactly as it is today.
- Removing a course's video from the admin brings the bubble robot back.
- Instead of uploading, the admin can give a YouTube link. Only one of the two can be set at a time.
- Works in current Chrome, Edge, Opera, Brave and Safari. Firefox shows a clear message for files it cannot read.
- Vertical and horizontal videos both display properly, with no setting for the admin to choose.
- A poster image is made from the video, so the admin never has to supply one.

## Non-goals

- No server-side video processing (no ffmpeg on the VPS, no background jobs).
- No adaptive streaming (HLS or DASH). A 1-minute MP4 with the index at the front of the file starts quickly enough.
- No separate video per language. One video per course, shown in French and English.
- No Facebook links. The link field accepts YouTube only.
- No support for old browsers.
- The bubble robot's code is not deleted. The user plans to reuse it elsewhere.

## Anti-goals (would count as failure even if it technically works)

- The owner sees a "file too large" error, or any instruction to compress first.
- A course page downloads the video before the visitor asks for it.
- A failed or unsupported conversion leaves a half-saved course or a broken player on the public page.
- Raising the 10 MB Server Action limit or the 12 MB Nginx limit.

## Constraints (from the current code)

- Server Actions accept up to 10 MB (`next.config.js`, `bodySizeLimit: '10mb'`). Nginx accepts 12 MB (`scripts/vps/setup.sh`), and that file is only written by the one-time setup.
- Uploads are saved by `saveUpload()` in `lib/uploads.ts` into the `uploads/` volume. They are served by `app/uploads/[...path]/route.ts`, which already handles `.mp4` and byte ranges.
- Courses live in the site content JSON (`SiteContent.courses`, saved by `writeContent()` into one database row). New fields need no database migration, only normalization in `lib/content/store.ts`.
- The course form is `components/admin/CoursesManager.tsx` (client component), saved by `upsertCourse()` in `lib/admin/actions.ts`. It already has an optional "Video link (YouTube or Facebook)" field (`videoUrl`) that nothing on the public site displays.
- The course page is `app/[locale]/course/[slug]/page.tsx`. Its right column holds a gradient circle, `CourseSpriteShowcase` (the 3D bubble plus a speaker button that reads the description aloud) and the floating highlight labels.
- The nightly backup archives the whole uploads volume and keeps 14 days. Replaced or removed videos should not stay on disk.
- Writing rules for this project: no em dashes in any text; every new piece of content must be editable from the admin.

## Approaches considered

**A. Compress in the admin's browser, then upload the small file (chosen).**
The browser's built-in video hardware (WebCodecs) converts the raw file to a 720p H.264 MP4 under 9 MB, through the Mediabunny library. The small file goes up through a normal Server Action, the same way the hero video does today.
- Good: zero server change, no load on the VPS, the large original never leaves the owner's computer, so uploads are quick.
- Risk: the browser must be able to read the source file. iPhone videos are HEVC, which Safari on Mac reads, and Chrome or Edge on Windows reads on most computers from the last 6 to 7 years.

**B. Upload in 5 MB pieces, compress on the server with ffmpeg.**
- Good: reads any format from any device.
- Bad: about twice the code, a slow 300 MB upload, 30 to 60 seconds of VPS processor per video competing with the live site, and an image about 80 MB larger.

**C. ffmpeg compiled for the browser (ffmpeg.wasm).** Dropped: slow, downloads about 30 MB of code first, and its fast mode needs cross-origin isolation headers the site does not send.

**Decision:** A, recommended by Claude and accepted by the user. The owner uploads from a computer, which is where A works best, and A is the only option that leaves the server untouched. B can be added later as a fallback without undoing A.

## The design

### Data

Three optional fields are added to `CourseEntry` (`lib/content/types.ts`) and `Course` (`lib/coursesData.ts`):

- `videoFile`: URL of the compressed MP4, for example `/uploads/courses/1734530000000-video.mp4`. Empty or missing means no video.
- `videoPoster`: URL of the poster JPEG, made from the video.
- `videoPortrait`: `true` when the video is taller than it is wide.

`lib/content/store.ts` normalizes them: strings default to empty, the flag to `false`. Courses saved before this change simply have no video.

The existing `videoUrl` field is kept, now meaning a YouTube link only. It is saved only when `videoFile` is empty: if both arrive, the uploaded video wins and `videoUrl` is cleared.

A shared helper, for example `lib/youtube.ts`, parses a YouTube link into its video id and tells whether it is a Short. It accepts `youtube.com/watch?v=ID`, `youtu.be/ID`, `youtube.com/shorts/ID` and `youtube.com/embed/ID`, with or without `www.` or `m.`, and rejects anything else. Shorts are vertical; every other link is horizontal.

Links saved before this change that are not YouTube (an old Facebook link, for example) are ignored on the public page, and the admin field shows them with an error until they are cleared or replaced. (Claude's call.)

### Admin: the "Course video" field

A new client component, for example `components/admin/CourseVideoField.tsx`, takes the place of the current "Video link" field in the course form. It holds two parts: the upload, and under it the YouTube link.

**Only one at a time:**
- While an uploaded video is attached, the YouTube link input is disabled, with the hint "Remove the uploaded video to use a YouTube link instead."
- While the YouTube link input has text, the upload picker is disabled, with the hint "Clear the YouTube link to upload a video instead." (Claude's call: the user asked for the first rule; the reverse keeps the two from ever being set together.)
- Removing the uploaded video enables the link input again, and clearing the link enables the picker again.
- The YouTube input checks the link with the shared helper as the admin types, and shows "This isn't a YouTube link" for anything it cannot parse. The server checks it again on save and redirects with an error if it is invalid.

**Upload flow:**

Flow:

1. **Empty state:** a file picker ("Choose a video") accepting `video/*`, with one line of help: "Any video from a phone or camera. It is prepared automatically."
2. **On pick:** the component loads Mediabunny with a dynamic `import()`, so the admin bundle stays small until a video is picked.
3. **Checks before converting:** read the duration and size of the source. If the video is longer than 3 minutes, stop with "This video is longer than 3 minutes. Course videos should be about 1 minute." (Claude's call. The bitrate for longer videos gets too low to look good.)
4. **Converting**, with a progress bar: "Preparing video... 40%". Settings:
   - Video: H.264 (`avc`), scaled so the shorter side is at most 720 px, keeping the aspect ratio and the rotation baked in.
   - Bitrate worked out from the duration so the whole file lands under 9 MB: about `(9 MB x 8 x 0.95) / duration - audio bitrate`, capped at 2.5 Mbps for very short clips. For 60 s that is about 1.0 Mbps of video.
   - Audio: AAC at 96 kbps. If the browser cannot encode AAC, Opus at 96 kbps. If the source has no audio track, none.
   - MP4 with the index at the front (Mediabunny `fastStart: 'in-memory'`), so playback starts before the whole file has arrived.
   - If the result is still over 9.5 MB (the encoder overshot), convert once more at 75% of the bitrate. If that is also too big, stop with an error.
5. **Poster:** take the frame at 1 second (or the first frame for clips shorter than 1 s) from the converted video, draw it to a canvas at the video's size, and export a JPEG at quality 0.8.
6. **Shape:** `portrait = height > width` after rotation.
7. **Upload:** send the MP4 and the poster to a new Server Action, `uploadCourseVideo(formData)`, while showing "Uploading...". The action returns the two URLs.
8. **Done:** the field shows an inline preview (`<video controls>` with the poster) and two buttons, **Replace** and **Remove**. Three hidden inputs (`videoFile`, `videoPoster`, `videoPortrait`) carry the values, and the admin clicks the form's usual **Save**.
9. **Remove:** clears the hidden inputs and shows the empty state again. On Save, the course has no video and the bubble robot returns.
10. **Cancel:** while converting or uploading, a **Cancel** button stops the work and returns to the previous state.
11. **Errors:** any failure (unreadable file, conversion error, upload error) shows a plain message and keeps the previous video, if there was one. The message for an unreadable file says: "This browser can't read this video. Open the admin in Chrome or Edge." (This is what Firefox users see with iPhone videos.) Nothing is half-saved.
12. **Leaving mid-way:** the Save button is disabled while converting or uploading, so a course cannot be saved pointing at a video that does not exist yet.

The admin is in English, like the rest of the admin panel.

### Server: `uploadCourseVideo`

In `lib/admin/actions.ts`:

- `requireAdminOnly()` first.
- Accepts `video` (must be `video/mp4`, at most 10 MB, non-empty) and `poster` (must be `image/jpeg`, at most 1 MB).
- Saves with `saveUpload('courses', ...)`, as `<timestamp>-video.mp4` and `<timestamp>-poster.jpg`.
- Returns `{ videoFile, videoPoster }`. It does not touch the course itself; the form's Save does that.

### Server: saving and cleaning up

- `upsertCourse()` reads the three hidden inputs and the YouTube link. If `videoFile` is set, `videoUrl` is cleared whatever the form sent.
- It It only accepts `videoFile` and `videoPoster` values that start with `/uploads/courses/` (empty is allowed), so the form cannot point a course at an arbitrary URL.
- When a save replaces or removes a video, the old MP4 and poster are deleted from disk.
- `deleteCourse()` deletes the course's video and poster too.
- A new helper in `lib/uploads.ts`, for example `deleteUpload(url)`, turns the URL back into a path with the existing `resolveUpload()` safety check. It deletes only inside the uploads folder and ignores a missing file.
- Files uploaded but never saved (the admin converts a video, then leaves without saving) stay on disk. This is rare and small, so no cleanup job. (Claude's call.)

### Public course page

In `app/[locale]/course/[slug]/page.tsx`, the right column chooses, in this order:

1. **The course has an uploaded video:** show a new client component, for example `components/course/CourseVideo.tsx`. No gradient circle, no bubble robot, no floating labels.
2. **The course has a valid YouTube link:** the same component in YouTube mode. No gradient circle, no bubble robot, no floating labels.
3. **Neither:** the gradient circle, the bubble robot and the floating highlight labels, as today, without the speaker button.

**Speaker button removed.** The speaker button and its speech code come out of `components/course/CourseSpriteShowcase.tsx` itself, along with the `description` and `locale` props that only it used. The course page is its only user today, and the user plans to reuse the robot elsewhere without it.

`CourseVideo`:

- Shows the poster with a large round play button in the middle and rounded corners with a soft shadow, matching the cards in the left column.
- `preload="none"`: nothing downloads until the visitor presses play.
- Pressing play starts the video right there, with sound and the browser's normal controls, `playsInline` so iPhones do not jump to full screen.
- Size: a vertical video fills the column's height (about 9:16); a horizontal one fills its width (16:9), centered vertically. The column keeps its current height, so the page does not jump.
- The play button has an accessible label from the translation files (`messages/`), in French and English, for example "Play the course video" / "Lancer la vidéo du cours".
- If the video fails to load, it falls back to showing the poster with no play button, rather than a broken player. (Claude's call.)

**YouTube mode** looks the same before the click: the video's YouTube thumbnail (`https://i.ytimg.com/vi/<id>/hqdefault.jpg`) with the same play button, so nothing from YouTube loads until the visitor asks. Pressing play swaps in an iframe from `https://www.youtube-nocookie.com/embed/<id>?autoplay=1&rel=0&playsinline=1`, which sets no tracking cookies until playback. Shorts use the vertical frame, other links the horizontal one. (Claude's call, so YouTube mode behaves like an uploaded video.)

## Risks to check while building

- **iPhone HDR videos.** iPhones record HDR (HLG or Dolby Vision) by default. Converting to standard H.264 may give washed-out or too-bright colors if the browser does not tone-map. Test with a real recent iPhone video in Chrome on Windows and in Safari on Mac before calling this done. If colors are off, look at Mediabunny's color options first.
- **HEVC support.** Chromium browsers read HEVC through the graphics chip, so computers older than about 2016 may not. Firefox mostly cannot. Both cases must show the "Open the admin in Chrome or Edge" message, never a broken upload. Test with a real iPhone file in Chrome and Edge, and confirm the message in Firefox.
- **Content Security Policy.** The site sends no CSP today, so the YouTube iframe and thumbnail need no header change. If a CSP is added later, it must allow `youtube-nocookie.com` (frames) and `i.ytimg.com` (images).
- **Testing in Playwright.** The bundled Chromium has no H.264 decoder, so an automated test cannot convert an iPhone file. Use a small WebM test clip as the source if Chromium can encode H.264 there. If not, test the upload action and the page with a ready-made MP4, and test the conversion by hand in real Chrome, Edge or Safari.

## Left to the builder

- Exact Mediabunny calls (`Input`, `Conversion`, the sink used for the poster frame), checked against the version installed.
- File and component names.
- Exact styling of the video frame and the label positions around it.
- Test cases, following the existing Playwright setup in `tests/`.
