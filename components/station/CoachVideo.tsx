'use client';

import { useRef, useState } from 'react';
import styles from './station.module.css';

// The coach's video on an age group's page: the poster and a play button
// first; a click plays it in place with the browser's controls, and at the
// end it goes back to the poster. Never plays on its own.
export default function CoachVideo({
  src,
  poster,
  title,
  subtitle,
  playLabel,
}: {
  src: string;
  poster: string;
  title: string;
  subtitle: string;
  playLabel: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  const play = () => {
    const video = videoRef.current;
    if (!video) return;
    setPlaying(true);
    void video.play().catch(() => setPlaying(false));
  };

  return (
    <div className={styles.videoStage}>
      <div className={styles.videoFrame}>
        <video
          ref={videoRef}
          src={src}
          poster={poster || undefined}
          playsInline
          preload="metadata"
          controls={playing}
          onEnded={(e) => {
            setPlaying(false);
            // Back to the poster
            e.currentTarget.load();
          }}
        />
        {!playing ? (
          <button type="button" className={styles.scrim} onClick={play} aria-label={playLabel}>
            <span className={styles.play}>
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
              </svg>
            </span>
          </button>
        ) : null}
      </div>
      {title || subtitle ? (
        <div className={styles.caption}>
          <div className={styles.captionLeft}>
            <span aria-hidden className={styles.captionDot} />
            <div>
              {title ? <span className={styles.captionTitle}>{title}</span> : null}
              {subtitle ? <span className={styles.captionSub}>{subtitle}</span> : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
