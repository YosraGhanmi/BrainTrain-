// Browser only. Turns a video straight from a phone or camera into a small
// MP4 for a course page (720p H.264, under 9 MB) and takes a poster frame from
// it, using the browser's own video hardware through Mediabunny. The big
// original never leaves the admin's computer.

import {
  AUDIO_BITRATE,
  MAX_SHORT_SIDE,
  MAX_UPLOAD_BYTES,
  MAX_VIDEO_BYTES,
  POSTER_AT_SECONDS,
  POSTER_QUALITY,
  RETRY_BITRATE_FACTOR,
  videoBitrateFor,
} from './course-video';

export class VideoTooLongError extends Error {}
// The browser can't read the file, or can't make its sound
export class UnreadableVideoError extends Error {}

type Options = { onProgress: (fraction: number) => void; signal: AbortSignal };

export async function compressVideo(file: File, { onProgress, signal }: Options): Promise<{ video: Blob; poster: Blob; portrait: boolean }> {
  // Loaded only once a video is picked, so the admin pages stay light
  const mb = await import('mediabunny');

  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack().catch(() => null);
    if (!track || !(await track.canDecode())) throw new UnreadableVideoError();
    const audioTrack = await input.getPrimaryAudioTrack().catch(() => null);

    const bitrate = videoBitrateFor(await input.computeDuration());
    if (bitrate === null) throw new VideoTooLongError();

    const width = await track.getDisplayWidth();
    const height = await track.getDisplayHeight();
    const portrait = height > width;
    // Only the shorter side is set; the other follows the aspect ratio
    const size = Math.min(width, height) <= MAX_SHORT_SIDE ? {} : portrait ? { width: MAX_SHORT_SIDE } : { height: MAX_SHORT_SIDE };
    const audioCodec = (await mb.canEncodeAudio('aac', { bitrate: AUDIO_BITRATE })) ? 'aac' : 'opus';

    async function convert(videoBitrate: number): Promise<ArrayBuffer> {
      const target = new mb.BufferTarget();
      const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
      const conversion = await mb.Conversion.init({
        input,
        output,
        video: { codec: 'avc', bitrate: videoBitrate, ...size, allowTransformationMetadata: false, forceTranscode: true },
        audio: { codec: audioCodec, bitrate: AUDIO_BITRATE },
      });
      // The main picture or sound track would be dropped if we can't read or
      // re-encode it; a course video without either is worse than a clear
      // error. Extra tracks (a second audio track, say) may go.
      const lostTrack = conversion.discardedTracks.some(({ track: t }) => t === track || t === audioTrack);
      if (!conversion.isValid || lostTrack) throw new UnreadableVideoError();

      conversion.onProgress = (progress) => onProgress(progress);
      const stop = () => void conversion.cancel();
      signal.addEventListener('abort', stop);
      try {
        await conversion.execute();
      } finally {
        signal.removeEventListener('abort', stop);
      }
      if (!target.buffer) throw new Error('Conversion produced no file');
      return target.buffer;
    }

    // The encoder sometimes overshoots its bitrate: one more try, lower
    let mp4 = await convert(bitrate);
    if (mp4.byteLength > MAX_VIDEO_BYTES && !signal.aborted) mp4 = await convert(Math.floor(bitrate * RETRY_BITRATE_FACTOR));
    if (mp4.byteLength > MAX_VIDEO_BYTES) throw new Error('Video too large after compression');

    const poster = await posterFrom(mb, mp4);
    if (mp4.byteLength + poster.size > MAX_UPLOAD_BYTES) throw new Error('Video too large after compression');
    return { video: new Blob([mp4], { type: 'video/mp4' }), poster, portrait };
  } finally {
    input.dispose();
  }
}

// A JPEG of the frame at 1 second (halfway, for shorter clips) of the
// converted video, at the video's own size
async function posterFrom(mb: typeof import('mediabunny'), mp4: ArrayBuffer): Promise<Blob> {
  const input = new mb.Input({ source: new mb.BufferSource(mp4), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error('Converted video has no picture');
    const at = Math.min(POSTER_AT_SECONDS, (await input.computeDuration()) / 2);
    const frame = await new mb.CanvasSink(track).getCanvas(at);
    if (!frame) throw new Error('No frame for the poster');
    const { canvas } = frame;
    if (canvas instanceof HTMLCanvasElement) {
      return await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Poster failed'))), 'image/jpeg', POSTER_QUALITY),
      );
    }
    return await canvas.convertToBlob({ type: 'image/jpeg', quality: POSTER_QUALITY });
  } finally {
    input.dispose();
  }
}
