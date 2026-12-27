'use client';

import { useEffect, useRef, useState } from 'react';
import { uploadCourseVideo } from '@/lib/admin/actions';
import { compressVideo, UnreadableVideoError, VideoTooLongError } from '@/lib/compress-video';

type Attached = { videoFile: string; videoPoster: string };

const ERRORS = {
  tooLong: 'This video is longer than 3 minutes. Coach videos should be about 1 minute.',
  unreadable: "This browser can't read this video. Open the admin in Chrome or Edge.",
  other: 'Something went wrong preparing this video. Please try again.',
};

const buttonClass =
  'min-h-12 rounded-xl bg-blue-50 px-5 py-3 text-base font-bold text-brand-blue transition hover:bg-blue-100';

// Compress the upload in the browser. The station only changes when saved.
export default function CourseVideoField({
  videoFile,
  videoPoster,
  onBusyChange,
  onChange,
}: {
  videoFile?: string;
  videoPoster?: string;
  onBusyChange: (busy: boolean) => void;
  onChange: (file: string | undefined) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const job = useRef<AbortController | null>(null);
  const [attached, setAttached] = useState<Attached | null>(
    videoFile ? { videoFile, videoPoster: videoPoster ?? '' } : null,
  );
  const [phase, setPhase] = useState<'idle' | 'preparing' | 'uploading'>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const busy = phase !== 'idle';
  useEffect(() => onBusyChange(busy), [busy, onBusyChange]);
  useEffect(() => onChange(attached?.videoFile), [attached, onChange]);
  // Leaving the form mid-way stops the work
  useEffect(() => () => job.current?.abort(), []);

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
        setAttached({ videoFile: uploaded.videoFile, videoPoster: uploaded.videoPoster });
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

      <div className="space-y-2">
        <input
          ref={fileInput}
          type="file"
          aria-label="Coach video"
          accept="video/*"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void prepare(file);
          }}
          tabIndex={-1}
          className="sr-only"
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
            <video
              src={attached.videoFile}
              poster={attached.videoPoster || undefined}
              controls
              preload="metadata"
              className="max-h-80 max-w-full rounded-xl bg-black"
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => fileInput.current?.click()} className={buttonClass}>
                Replace
              </button>
              <button type="button" onClick={() => setAttached(null)} className="min-h-12 rounded-xl bg-red-50 px-5 py-3 font-bold text-red-700 hover:bg-red-100">
                Remove
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className={buttonClass} onClick={() => fileInput.current?.click()}>
            Choose a video
          </button>
        )}

        {error ? (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        ) : null}
      </div>

    </div>
  );
}
