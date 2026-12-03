'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, X } from 'lucide-react';
import CampDecor from '@/components/holiday-camp/CampDecor';
import type { HolidayCampSeason } from '@/lib/content/types';

type Props = {
  popupKey: string;
  season: HolidayCampSeason;
  title: string;
  message: string;
  // One pill per week: "Du 14 au 18 décembre"
  weeks: string[];
  illustration: string;
  href: string;
  colors: { background: string; highlight: string };
  isFr: boolean;
};

const STORAGE_KEY = 'bt-holiday-camp-popup';
// Let the hero start before the popup covers it
const DELAY_MS = 1500;

// Home page announcement of an open holiday camp. Shown once per camp; after
// it is closed, a small "Nouveau" tag stays in the corner to come back to it.
const NAVY = '#1e2a5a';

export default function HolidayCampPopup({ popupKey, season, title, message, weeks, illustration, href, colors, isFr }: Props) {
  const [state, setState] = useState<'hidden' | 'open' | 'tag'>('hidden');
  const ctaRef = useRef<HTMLAnchorElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(STORAGE_KEY) === popupKey;
    } catch {
      // Storage blocked: show it, closing it just won't be remembered
    }
    // Already closed once: straight to the corner tag
    const timer = window.setTimeout(
      () => {
        returnFocus.current = document.activeElement as HTMLElement | null;
        setState(seen ? 'tag' : 'open');
      },
      seen ? 0 : DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [popupKey]);

  const close = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, popupKey);
    } catch {
      // ignore
    }
    setState('tag');
    returnFocus.current?.focus?.();
  }, [popupKey]);

  useEffect(() => {
    if (state !== 'open') return;
    ctaRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [state, close]);

  const newLabel = isFr ? 'Nouveau' : 'New';

  if (state === 'tag') {
    const pill = `linear-gradient(180deg, color-mix(in srgb, ${colors.highlight} 75%, white), ${colors.highlight})`;
    return (
      // After the popup: a small poster in the corner, like an ad, that
      // stays on the home page. Closing it hides it until the next visit.
      <aside
        aria-label={title}
        className="fixed inset-x-3 bottom-3 z-[60] font-[family-name:var(--font-poster)] text-white motion-safe:animate-[camp-ad-in_600ms_cubic-bezier(.2,.8,.2,1)] sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[28rem]"
      >
        <style>{`
          @keyframes camp-ad-in { from { opacity: 0; transform: translateY(40px) scale(.95) } to { opacity: 1; transform: none } }
          @keyframes camp-ad-bob { 0%, 100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
        `}</style>
        <div className="relative overflow-hidden rounded-[1.75rem] border-2 border-white/80 shadow-[0_24px_60px_-18px_rgba(15,23,42,0.65)] transition hover:-translate-y-1">
          <CampDecor season={season} background={colors.background} dense={false} />
          <div className="relative flex items-end">
            <div className="min-w-0 flex-1 py-5 pl-5 pr-2 sm:py-6 sm:pl-6">
              <span className="inline-block rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.2em]" style={{ background: pill, color: NAVY }}>
                {newLabel}
              </span>
              <p
                className="mt-2.5 text-2xl font-extrabold leading-[1.05] tracking-[-0.02em] sm:text-3xl"
                style={{ textShadow: `0 2px 0 color-mix(in srgb, ${colors.background} 55%, #0b1437), 0 6px 14px rgba(15,23,42,0.35)` }}
              >
                {title}
              </p>
              {message ? (
                <p
                  className="bg-clip-text text-lg font-extrabold leading-tight text-transparent sm:text-xl"
                  style={{
                    backgroundImage: `linear-gradient(180deg, color-mix(in srgb, ${colors.highlight} 70%, white), ${colors.highlight} 45%, color-mix(in srgb, ${colors.highlight} 65%, #ea580c))`,
                    filter: `drop-shadow(0 2px 0 color-mix(in srgb, ${colors.highlight} 45%, #7c2d12))`,
                  }}
                >
                  {message}
                </p>
              ) : null}
              {weeks[0] ? <p className="mt-2 text-sm font-bold text-white/95">{weeks[0]}</p> : null}
              <span
                className="mt-3.5 inline-flex items-center gap-3 whitespace-nowrap rounded-full py-1.5 pl-5 pr-1.5 text-base font-extrabold shadow-md"
                style={{ background: pill, color: NAVY }}
              >
                {isFr ? 'Inscrivez-vous' : 'Sign up'}
                <span className="flex h-8 w-8 items-center justify-center rounded-full text-white" style={{ backgroundColor: NAVY }}>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </span>
            </div>
            {illustration ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={illustration}
                alt=""
                className="w-32 shrink-0 self-end motion-safe:animate-[camp-ad-bob_3.5s_ease-in-out_infinite] sm:w-40"
              />
            ) : null}
          </div>
          {/* The whole card opens the camp page; the close button sits above it */}
          <Link href={href} className="absolute inset-0 z-10 rounded-[1.75rem] focus:outline-none focus-visible:ring-4 focus-visible:ring-white/70">
            <span className="sr-only">{isFr ? `${title} : inscrivez-vous` : `${title}: sign up`}</span>
          </Link>
          <button
            type="button"
            onClick={() => setState('hidden')}
            aria-label={isFr ? 'Fermer' : 'Close'}
            className="absolute right-3 top-3 z-20 rounded-full bg-black/25 p-1.5 text-white transition hover:bg-black/40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </aside>
    );
  }

  if (state !== 'open') return null;

  const pill = `linear-gradient(180deg, color-mix(in srgb, ${colors.highlight} 75%, white), ${colors.highlight})`;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label={isFr ? 'Fermer' : 'Close'}
        onClick={close}
        className="absolute inset-0 cursor-default bg-[#0b0c10]/60 backdrop-blur-[2px] motion-safe:animate-[camp-fade_300ms_ease-out]"
      />
      <style>{`
        @keyframes camp-fade { from { opacity: 0 } to { opacity: 1 } }
        @keyframes camp-rise { from { opacity: 0; transform: translateY(24px) scale(.97) } to { opacity: 1; transform: none } }
      `}</style>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="holiday-camp-title"
        className="relative max-h-[calc(100svh-2rem)] w-full max-w-3xl overflow-y-auto overflow-x-hidden rounded-[2rem] border-2 border-white/70 font-[family-name:var(--font-poster)] text-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)] motion-safe:animate-[camp-rise_450ms_cubic-bezier(.2,.8,.2,1)]"
      >
        <CampDecor season={season} background={colors.background} dense={false} />
        <button
          type="button"
          onClick={close}
          aria-label={isFr ? 'Fermer' : 'Close'}
          className="absolute right-4 top-4 z-10 rounded-full bg-white/20 p-2 text-white transition hover:bg-white/35"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="relative grid items-center sm:grid-cols-[1.15fr_0.85fr]">
          <div className="px-7 pb-8 pt-9 sm:py-10 sm:pl-10 sm:pr-2">
            <span
              className="inline-block rounded-full px-3.5 py-1 text-xs font-extrabold uppercase tracking-[0.2em]"
              style={{ background: pill, color: NAVY }}
            >
              {newLabel}
            </span>
            <h2
              id="holiday-camp-title"
              className="mt-4 text-4xl font-extrabold leading-[1.02] tracking-[-0.02em] sm:text-5xl"
              style={{ textShadow: `0 3px 0 color-mix(in srgb, ${colors.background} 55%, #0b1437), 0 8px 18px rgba(15,23,42,0.35)` }}
            >
              {title}
              {message ? (
                <span
                  className="mt-1 block bg-clip-text text-transparent"
                  style={{
                    backgroundImage: `linear-gradient(180deg, color-mix(in srgb, ${colors.highlight} 70%, white), ${colors.highlight} 45%, color-mix(in srgb, ${colors.highlight} 65%, #ea580c))`,
                    textShadow: 'none',
                    filter: `drop-shadow(0 3px 0 color-mix(in srgb, ${colors.highlight} 45%, #7c2d12))`,
                  }}
                >
                  {message}
                </span>
              ) : null}
            </h2>

            {weeks.length ? (
              <ul className="mt-6 flex flex-wrap gap-2.5">
                {weeks.map((week) => (
                  <li key={week} className="rounded-full px-4 py-2 text-sm font-extrabold shadow-md sm:text-base" style={{ background: pill, color: NAVY }}>
                    {week}
                  </li>
                ))}
              </ul>
            ) : null}

            <Link
              ref={ctaRef}
              href={href}
              onClick={() => {
                try {
                  localStorage.setItem(STORAGE_KEY, popupKey);
                } catch {
                  // ignore
                }
              }}
              className="mt-7 inline-flex items-center gap-4 rounded-full py-2 pl-6 pr-2 text-lg font-extrabold shadow-lg transition hover:brightness-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-white/60"
              style={{ background: pill, color: NAVY }}
            >
              {isFr ? 'Inscrivez-vous' : 'Sign up'}
              <span className="flex h-10 w-10 items-center justify-center rounded-full text-white" style={{ backgroundColor: NAVY }}>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </span>
            </Link>
            <button type="button" onClick={close} className="mt-4 block text-sm font-semibold text-white/85 transition hover:text-white">
              {isFr ? 'Plus tard' : 'Maybe later'}
            </button>
          </div>
          {illustration ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={illustration} alt="" className="hidden w-full self-end sm:block" />
          ) : null}
        </div>
      </div>
    </div>
  );
}
