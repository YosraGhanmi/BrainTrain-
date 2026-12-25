'use client';

import { useSyncExternalStore } from 'react';
import Image from 'next/image';
import { ArrowRight, Info } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { fillAge, whatsappMessageHref } from '@/lib/contact/whatsapp';

// The Courses page is rendered once and cached, so the age group a visitor
// came from (?age=6-9) is read in the browser, after the first paint
const noSubscription = () => () => {};
function useAgeParam(): string | null {
  return useSyncExternalStore(
    noSubscription,
    () => new URLSearchParams(window.location.search).get('age'),
    () => null,
  );
}

export function WhatsAppIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={`shrink-0 ${className}`}>
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.1.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.1-.2-.2-.5-.3z" />
    </svg>
  );
}

// The opening's buttons and the level test note. The WhatsApp messages name
// the age group from ?age= when there is one.
export function TrialLinks({
  whatsapp,
  trialMessage,
  levelTestMessage,
  ageLabels,
  levelTestNote,
  labels,
}: {
  whatsapp: string;
  trialMessage: string;
  levelTestMessage: string;
  // Each age group's label by slug ("6-9" → "6-9 years")
  ageLabels: Record<string, string>;
  levelTestNote: string;
  labels: { bookTrial: string; preregister: string; bookLevelTest: string };
}) {
  const slug = useAgeParam();
  const age = (slug && ageLabels[slug]) || null;
  const trialHref = whatsappMessageHref(whatsapp, fillAge(trialMessage, age));
  const levelHref = whatsappMessageHref(whatsapp, fillAge(levelTestMessage, age));

  return (
    <>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        {trialHref ? (
          <a
            href={trialHref}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center justify-center gap-2.5 rounded-full bg-[#2d3f80] py-2.5 pl-6 pr-2.5 text-[0.95rem] font-bold text-white shadow-[0_14px_30px_-12px_rgba(45,63,128,0.55)] transition duration-200 hover:-translate-y-0.5 hover:bg-navy focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-accent"
          >
            <WhatsAppIcon />
            {labels.bookTrial}
            <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-full bg-cta text-[#0b1a3a]">
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2.6} />
            </span>
          </a>
        ) : null}
        <Link
          href="/preinscription"
          className="inline-flex items-center justify-center rounded-full border border-navy/15 bg-white px-6 py-3.5 text-[0.95rem] font-bold text-navy transition duration-200 hover:-translate-y-0.5 hover:border-navy/35 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-accent"
        >
          {labels.preregister}
        </Link>
      </div>
      {levelTestNote ? (
        <div className="mt-4 flex max-w-[35rem] items-start gap-2.5 rounded-2xl border border-[#2d3f80]/[0.12] bg-[#2d3f80]/[0.07] px-4 py-3 text-sm leading-relaxed text-navy">
          <Info aria-hidden className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#2d3f80]" strokeWidth={2.2} />
          <p>
            {levelTestNote}{' '}
            {levelHref ? (
              <a
                href={levelHref}
                target="_blank"
                rel="noopener noreferrer"
                className="whitespace-nowrap font-bold text-[#2d3f80] underline underline-offset-[3px] transition hover:text-navy"
              >
                {labels.bookLevelTest} &rarr;
              </a>
            ) : null}
          </p>
        </div>
      ) : null}
    </>
  );
}

export type PickerGroup = { slug: string; label: string; station: string; name: string; image: string; color: string };

// The age group picker beside the opening: one card per age group, the one
// from ?age= outlined in its colour
export function HeroPicker({
  groups,
  heading,
  intro,
  seeCourses,
  ariaLabel,
}: {
  groups: PickerGroup[];
  heading: string;
  intro: string;
  seeCourses: string;
  ariaLabel: string;
}) {
  const current = useAgeParam();
  return (
    <div
      id="choisir"
      className="scroll-mt-28 rounded-[1.75rem] border border-navy/10 bg-white p-3.5 pt-4 shadow-[0_30px_70px_-34px_rgba(15,31,77,0.35)] sm:p-[1.375rem]"
    >
      {heading || intro ? (
        <div className="mx-1 mb-3 flex flex-col gap-0.5 sm:mb-4 sm:gap-1">
          {heading ? <h2 className="font-display text-[1.375rem] font-bold leading-tight text-navy sm:text-2xl">{heading}</h2> : null}
          {intro ? <p className="text-[0.8125rem] font-semibold text-[#5b6070]">{intro}</p> : null}
        </div>
      ) : null}
      <ul aria-label={ariaLabel} className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
        {groups.map((g) => {
          const isCurrent = g.slug === current;
          return (
            <li key={g.slug}>
              <Link
                href={`/courses/${g.slug}`}
                aria-current={isCurrent ? 'true' : undefined}
                className="group flex h-full flex-col overflow-hidden rounded-2xl border-2 border-navy/10 bg-white transition duration-200 hover:-translate-y-1 hover:border-[var(--c)] hover:shadow-[0_20px_40px_-20px_var(--c)] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-accent sm:rounded-[1.25rem] aria-[current]:border-[var(--c)] aria-[current]:shadow-[0_0_0_4px_color-mix(in_srgb,var(--c)_18%,transparent)]"
                style={{ '--c': g.color } as React.CSSProperties}
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-[#e9ecf3] sm:aspect-[16/10]">
                  {g.image ? (
                    <Image
                      src={g.image}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 240px, 45vw"
                      className="object-cover transition duration-500 group-hover:scale-[1.06]"
                    />
                  ) : null}
                  {g.station ? (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-white/[0.92] px-2 py-1 text-[0.625rem] font-bold uppercase tracking-[0.12em] text-navy shadow-[0_2px_8px_rgba(11,26,58,0.18)] sm:left-2.5 sm:top-2.5 sm:px-2.5 sm:text-[0.6875rem]">
                      <span aria-hidden className="h-[7px] w-[7px] rounded-full" style={{ backgroundColor: g.color }} />
                      {g.station}
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-1 flex-col gap-1 px-3 pb-3 pt-2.5 sm:px-4 sm:pb-4 sm:pt-3.5">
                  <span className="font-display text-[1.1875rem] font-bold leading-tight text-navy sm:text-[1.375rem]">{g.label}</span>
                  {g.name ? (
                    <span className="text-[0.65rem] font-bold uppercase tracking-[0.08em] text-[#5b6070] sm:text-xs sm:tracking-[0.12em]">
                      {g.name}
                    </span>
                  ) : null}
                  <span className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#2d3f80] sm:mt-2 sm:text-[0.8125rem]">
                    {seeCourses}
                    <ArrowRight aria-hidden className="h-3.5 w-3.5 transition-transform group-hover:translate-x-[3px]" strokeWidth={2.6} />
                  </span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
