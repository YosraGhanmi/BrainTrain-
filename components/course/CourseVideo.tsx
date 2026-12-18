'use client';

import { useState } from 'react';
import { Play } from 'lucide-react';
import { youTubeEmbedUrl, youTubeThumbnailUrl } from '@/lib/youtube';

type Props =
  | { kind: 'file'; src: string; poster: string; portrait: boolean; title: string; playLabel: string }
  | { kind: 'youtube'; id: string; portrait: boolean; title: string; playLabel: string };

// The course video, in the bubble robot's place on the course page. Until the
// visitor presses play it is only a picture: no <video> or YouTube frame is on
// the page, so opening a course costs a parent on mobile data nothing.
export default function CourseVideo(props: Props) {
  const [playing, setPlaying] = useState(false);
  // The file would not load: keep the poster, drop the play button
  const [failed, setFailed] = useState(false);
  const poster = props.kind === 'file' ? props.poster : youTubeThumbnailUrl(props.id);

  return (
    <div className="flex h-full w-full items-center justify-center">
      <div
        className={`relative overflow-hidden rounded-[1.75rem] border border-ink/5 bg-ink shadow-soft ${
          props.portrait ? 'aspect-[9/16] h-full max-w-full' : 'aspect-video w-full'
        }`}
      >
        {playing && !failed ? (
          props.kind === 'file' ? (
            <video
              src={props.src}
              poster={props.poster || undefined}
              controls
              autoPlay
              playsInline
              preload="none"
              onError={() => setFailed(true)}
              className="absolute inset-0 h-full w-full bg-black object-contain"
            >
              {props.title}
            </video>
          ) : (
            <iframe
              src={youTubeEmbedUrl(props.id)}
              title={props.title}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="absolute inset-0 h-full w-full border-0"
            />
          )
        ) : (
          <>
            {poster ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={poster} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : null}
            {failed ? null : (
              <button
                type="button"
                onClick={() => setPlaying(true)}
                aria-label={props.playLabel}
                className="group absolute inset-0 flex items-center justify-center bg-ink/10 transition hover:bg-ink/20"
              >
                <span className="flex size-20 items-center justify-center rounded-full bg-white text-ink shadow-soft transition group-hover:scale-105 group-hover:text-accent">
                  <Play className="ml-1 size-8 fill-current" strokeWidth={1.5} />
                </span>
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
