'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { uploadCourseVideo } from '@/lib/admin/actions';
import { compressVideo, UnreadableVideoError, VideoTooLongError } from '@/lib/compress-video';
import { parseYouTubeUrl } from '@/lib/youtube';

type Attached = { videoFile: string; videoPoster: string; portrait: boolean };

// What the field holds right now, for a live preview of the course page
export type CourseVideoValue = { attached: Attached | null; link: string };

const ERRORS = {
  tooLong: 'This video is longer than 3 minutes. Course videos should be about 1 minute.',
  unreadable: "This browser can't read this video. Open the admin in Chrome or Edge.",
  other: 'Something went wrong preparing this video. Please try again.',
};

const inputClass =
  'w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30 disabled:cursor-not-allowed disabled:opacity-50';
const buttonClass =
  'rounded-full border border-ink/15 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.15em] text-ink transition hover:bg-ink hover:text-white';

// The course's video, in the course form: either a video picked from the
// computer (compressed here, in the browser, then uploaded) or a YouTube link,
// never both. The values travel to upsertCourse in the form's own fields, so
// nothing changes on the site until the admin presses Save.
export default function CourseVideoField({
  videoFile,
  videoPoster,
  videoPortrait,
  videoUrl,
  label = 'Course video',
  allowLink = true,
  showPreview = true,
  onBusyChange,
  onChange,
}: {
  videoFile?: string;
  videoPoster?: string;
  videoPortrait?: boolean;
  videoUrl?: string;
  label?: string;
  // Offer a YouTube link as the alternative to an uploaded video
  allowLink?: boolean;
  // Play the attached video here (off when the page shows it elsewhere)
  showPreview?: boolean;
  onBusyChange?: (busy: boolean) => void;
  onChange?: (value: CourseVideoValue) => void;
}) {
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const job = useRef<AbortController | null>(null);
  const [attached, setAttached] = useState<Attached | null>(
    videoFile ? { videoFile, videoPoster: videoPoster ?? '', portrait: Boolean(videoPortrait) } : null,
  );
  const [link, setLink] = useState(videoUrl ?? '');
  const [phase, setPhase] = useState<'idle' | 'preparing' | 'uploading'>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const busy = phase !== 'idle';
  useEffect(() => onBusyChange?.(busy), [busy, onBusyChange]);
  useEffect(() => onChange?.({ attached, link }), [attached, link, onChange]);
  // Leaving the form mid-way stops the work
  useEffect(() => () => job.current?.abort(), []);

  const hasLink = link.trim() !== '';
  const badLink = hasLink && !parseYouTubeUrl(link);

  async function prepare(file: File) {
    const controller = new AbortController();
    job.current = controller;
    setError(null);
    setProgress(0);
    setPhase('preparing');
    try {
      const result = await compressVideo(file, { onProgress: setProgress, signal: controller.signal });
      if (controller.signal.aborted) return;
      setPhase('uploading');
      const body = new FormData();
      body.append('video', new File([result.video], 'video.mp4', { type: 'video/mp4' }));
      body.append('poster', new File([result.poster], 'poster.jpg', { type: 'image/jpeg' }));
      const uploaded = await uploadCourseVideo(body);
      if (controller.signal.aborted) return;
      if (uploaded.ok) {
        setAttached({ videoFile: uploaded.videoFile, videoPoster: uploaded.videoPoster, portrait: result.portrait });
      } else {
        setError(uploaded.error);
      }
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof VideoTooLongError ? ERRORS.tooLong : e instanceof UnreadableVideoError ? ERRORS.unreadable : ERRORS.other);
    } finally {
      if (job.current === controller) {
        job.current = null;
        setPhase('idle');
      }
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  function cancel() {
    job.current?.abort();
    job.current = null;
    setPhase('idle');
  }

  return (
    <div className="space-y-4">
      <input type="hidden" name="videoFile" value={attached?.videoFile ?? ''} />
      <input type="hidden" name="videoPoster" value={attached?.videoPoster ?? ''} />
      <input type="hidden" name="videoPortrait" value={attached?.portrait ? 'true' : ''} />

      <div className="space-y-2">
        <label htmlFor={`${id}-file`} className="block text-xs font-semibold uppercase tracking-[0.2em] text-stone">
          {label}
        </label>
        <input
          ref={fileInput}
          id={`${id}-file`}
          type="file"
          accept="video/*"
          disabled={hasLink || busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void prepare(file);
          }}
          className={attached || busy ? 'sr-only' : 'block text-sm text-ink disabled:cursor-not-allowed disabled:opacity-50'}
        />

        {busy ? (
          <div className="space-y-2 rounded-xl border border-ink/10 bg-white p-4">
            <p className="text-sm text-ink" aria-live="polite">
              {phase === 'preparing' ? `Preparing video... ${Math.round(progress * 100)}%` : 'Uploading...'}
            </p>
            <div className="h-2 overflow-hidden rounded-full bg-ink/10">
              <div
                className="h-full rounded-full bg-accent transition-[width]"
                style={{ width: `${phase === 'preparing' ? Math.round(progress * 100) : 100}%` }}
              />
            </div>
            <button type="button" onClick={cancel} className={buttonClass}>
              Cancel
            </button>
          </div>
        ) : attached ? (
          <div className="space-y-3">
            {showPreview ? (
            <video
              src={attached.videoFile}
              poster={attached.videoPoster || undefined}
              controls
              preload="metadata"
              className={`rounded-xl bg-black ${attached.portrait ? 'max-h-80' : 'w-full max-w-md'}`}
            />
            ) : (
              <p className="text-sm text-ink">Video ready.</p>
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => fileInput.current?.click()} className={buttonClass}>
                Replace
              </button>
              <button type="button" onClick={() => setAttached(null)} className={buttonClass}>
                Remove
              </button>
            </div>
          </div>
        ) : hasLink ? (
          <p className="text-xs text-stone">Clear the YouTube link to upload a video instead.</p>
        ) : (
          <p className="text-xs text-stone">Any video from a phone or camera. It is prepared automatically.</p>
        )}

        {error ? (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        ) : null}
      </div>

      {allowLink ? (
      <div className="space-y-2">
        <label htmlFor={`${id}-link`} className="block text-xs font-semibold uppercase tracking-[0.2em] text-stone">
          YouTube link (optional)
        </label>
        <input
          id={`${id}-link`}
          name="videoUrl"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          disabled={Boolean(attached) || busy}
          placeholder="https://www.youtube.com/watch?v=..."
          className={inputClass}
        />
        {attached ? <p className="text-xs text-stone">Remove the uploaded video to use a YouTube link instead.</p> : null}
        {badLink && !attached ? <p className="text-sm text-red-600">This isn&apos;t a YouTube link</p> : null}
      </div>
      ) : null}
    </div>
  );
}
