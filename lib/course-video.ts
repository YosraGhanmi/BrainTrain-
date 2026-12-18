import { parseYouTubeUrl } from './youtube';

// Course videos: sizes and limits shared by the admin's browser (which
// compresses the video) and the server (which checks what arrives). Keep
// this file free of Node-only imports: the browser loads it too.

export const MIB = 1024 * 1024;

// The compressed video aims here, so it fits through the 10 MB Server Action
// limit together with its poster
export const TARGET_VIDEO_BYTES = 9 * MIB;
// Over this after compressing, the browser tries once more at a lower bitrate
export const MAX_VIDEO_BYTES = 9.5 * MIB;
// Video and poster together, as sent in one upload
export const MAX_UPLOAD_BYTES = 9.9 * MIB;
export const SERVER_MAX_VIDEO_BYTES = 10 * MIB;
export const SERVER_MAX_POSTER_BYTES = 1 * MIB;

// Course videos are about a minute; past 3 the bitrate gets too low to look good
export const MAX_DURATION_SECONDS = 180;
export const AUDIO_BITRATE = 96_000;
export const MAX_VIDEO_BITRATE = 2_500_000;
export const MAX_SHORT_SIDE = 720;
export const POSTER_AT_SECONDS = 1;
export const POSTER_QUALITY = 0.8;
export const RETRY_BITRATE_FACTOR = 0.75;

// Video bitrate (bits per second) that lands the whole file under the target
// size, leaving 5% for the container. null when the video is too long.
export function videoBitrateFor(durationSeconds: number): number | null {
  if (durationSeconds > MAX_DURATION_SECONDS) return null;
  if (!(durationSeconds > 0)) return MAX_VIDEO_BITRATE;
  const fits = Math.floor((TARGET_VIDEO_BYTES * 8 * 0.95) / durationSeconds) - AUDIO_BITRATE;
  return Math.min(MAX_VIDEO_BITRATE, fits);
}

// ---------------------------------------------------------------------------
// Checking the values the course form sends
// ---------------------------------------------------------------------------


export type CourseVideoInput = { videoFile: string; videoPoster: string; videoPortrait: string; videoUrl: string };
export type CourseVideoFields = { videoFile?: string; videoPoster?: string; videoPortrait?: boolean; videoUrl?: string };

// Only a file our own upload put in uploads/courses, one level deep
export function isCourseUploadUrl(url: string): boolean {
  return /^\/uploads\/courses\/[A-Za-z0-9._-]+$/.test(url) && !url.includes('..');
}

// What the course stores, from the form's hidden video fields and YouTube
// link. An uploaded video wins over a link, so the two are never both set.
export function resolveCourseVideoFields(
  input: CourseVideoInput,
): { ok: true; value: CourseVideoFields } | { ok: false; error: 'video-path' | 'youtube' } {
  const videoFile = input.videoFile.trim();
  const videoPoster = input.videoPoster.trim();
  const videoUrl = input.videoUrl.trim();

  if (videoFile) {
    if (!isCourseUploadUrl(videoFile) || (videoPoster && !isCourseUploadUrl(videoPoster))) {
      return { ok: false, error: 'video-path' };
    }
    return {
      ok: true,
      value: {
        videoFile,
        videoPoster: videoPoster || undefined,
        videoPortrait: input.videoPortrait === 'true' ? true : undefined,
        videoUrl: undefined,
      },
    };
  }

  if (videoUrl && !parseYouTubeUrl(videoUrl)) return { ok: false, error: 'youtube' };
  return { ok: true, value: { videoFile: undefined, videoPoster: undefined, videoPortrait: undefined, videoUrl: videoUrl || undefined } };
}

type VideoFiles = { videoFile?: string; videoPoster?: string };

// The old video and poster URLs a course no longer uses after a save (or a
// delete, with `after` empty) and that no course in `stillUsed` points at
// either, so they can be deleted from disk
export function unusedVideoFiles(before: VideoFiles | undefined, after: VideoFiles, stillUsed: VideoFiles[]): string[] {
  if (!before) return [];
  const inUse = new Set(stillUsed.flatMap((c) => [c.videoFile, c.videoPoster]).filter(Boolean));
  return [
    before.videoFile !== after.videoFile ? before.videoFile : undefined,
    before.videoPoster !== after.videoPoster ? before.videoPoster : undefined,
  ].filter((url): url is string => Boolean(url) && !inUse.has(url));
}
