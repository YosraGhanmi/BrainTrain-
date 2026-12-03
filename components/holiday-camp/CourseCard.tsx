import { Check } from 'lucide-react';

export type CourseCardData = {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  from: string;
  to: string;
  ring: string;
};

// A course as on the poster: a coloured pill-card with a white edge, the
// icon in a circle, the name, a short yellow bar and one line under it
// `badge`: short text shown in the circle instead of the icon ("6-9")
export default function CourseCard({
  course,
  highlight,
  selected = false,
  badge,
}: {
  course: CourseCardData;
  highlight: string;
  selected?: boolean;
  badge?: string;
}) {
  return (
    <span
      className={`relative flex items-center gap-4 rounded-[1.25rem] border-2 py-3 pl-3 pr-5 text-left text-white shadow-[0_10px_24px_-12px_rgba(15,23,42,0.55)] transition duration-200 ${
        selected ? 'border-white ring-4 ring-white/60' : 'border-white/85'
      }`}
      style={{ background: `linear-gradient(90deg, ${course.from}, ${course.to})` }}
    >
      <span
        className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full sm:h-[4.5rem] sm:w-[4.5rem]"
        style={{ backgroundColor: `color-mix(in srgb, ${course.ring} 55%, transparent)` }}
      >
        {badge ? (
          <span className="font-[family-name:var(--font-poster)] text-xl font-extrabold leading-none drop-shadow-sm">{badge}</span>
        ) : course.icon ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={course.icon} alt="" className="h-full w-full object-cover" />
        ) : null}
      </span>
      <span className="min-w-0">
        <span className="block font-[family-name:var(--font-poster)] text-lg font-bold leading-tight drop-shadow-sm sm:text-xl">{course.title}</span>
        <span className="mt-1 block h-1 w-7 rounded-full" style={{ backgroundColor: highlight }} />
        {course.subtitle ? (
          <span className="mt-1.5 block font-[family-name:var(--font-poster)] text-sm font-semibold leading-snug text-white/95">{course.subtitle}</span>
        ) : null}
      </span>
      {selected ? (
        <span className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white" style={{ color: course.from }}>
          <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
        </span>
      ) : null}
    </span>
  );
}
