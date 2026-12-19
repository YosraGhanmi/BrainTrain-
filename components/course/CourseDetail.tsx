import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Baby, Banknote, CalendarDays, Check, Clock, Coins, PiggyBank, Sun, Target, Users } from 'lucide-react';
import CourseSpriteShowcase from '@/components/course/CourseSpriteShowcase';
import CourseVideo from '@/components/course/CourseVideo';
import CourseTagline from '@/components/course/CourseTagline';
import CoursePaymentRow from '@/components/pricing/CoursePaymentRow';
import { Link } from '@/i18n/navigation';
import { getIcon } from '@/lib/content/icons';

// The body of a course page: text on the left, the video or the bubble robot
// on the right. The public course page and the admin's course editor both
// draw it, so the editor shows exactly what visitors will see. In the editor
// `edit` swaps each text for an editable one, in the same place and style.

export type CourseDetailVideo =
  | { kind: 'file'; src: string; poster: string; portrait: boolean }
  | { kind: 'youtube'; id: string; short: boolean }
  | null;

export type CourseDetailData = {
  title: string;
  tagline: string;
  description: string;
  outcome: string;
  skills: string[];
  tools: string[];
  highlights: { icon: string; title: string }[];
  summer: boolean;
  summerDates: string;
  sessions: number;
  sessionHours: number;
  groupSize: number;
  ageLabel: string;
  familyDiscountPercent: number;
  video: CourseDetailVideo;
};

export type CourseDetailLabels = {
  allCourses: string;
  enroll: string;
  sessions: string;
  length: string;
  group: string;
  outcome: string;
  outcomeSummer: string;
  playVideo: string;
  summerBadge: string;
  planMonthly: string;
  planMonthlyText: string;
  planSummerMonthlyText: string;
  planTerm: string;
  planTermText: string;
  planYearly: string;
  planYearlyText: string;
  planSeason: string;
  planSeasonText: string;
};

export type CourseFact = 'sessions' | 'length' | 'group' | 'age';

export type CourseDetailEdit = {
  title: ReactNode;
  tagline: ReactNode;
  description: ReactNode;
  outcome: ReactNode;
  // Whole lists, drawn with SKILL_ITEM_CLASS / TOOL_ITEM_CLASS below
  skills: ReactNode;
  tools: ReactNode;
  highlight: (i: number) => { icon: ReactNode; title: ReactNode };
  // Drawn under the video or the robot (the editor's video button)
  stageControls: ReactNode;
  onFact: (fact: CourseFact) => void;
};

export const HIGHLIGHT_SLOTS = 3;

// Icon bubble colors for the floating labels around the robot, in order
export const HIGHLIGHT_TINTS = ['bg-[#fff4d6] text-[#d99a00]', 'bg-[#e8efff] text-accent', 'bg-[#efeaff] text-accent2'];

// Where each highlight floats around the robot
const CHIP_POSITIONS = ['-right-4 top-[2%]', '-left-8 top-[58%]', '-right-4 bottom-[16%]'];

export const SKILL_LIST_CLASS = 'space-y-2 self-center lg:space-y-1';
export const SKILL_ITEM_CLASS = 'flex items-start gap-2 text-sm text-ink/80 lg:text-[13px] lg:leading-snug';
export const TOOL_LIST_CLASS = 'mt-3 flex flex-wrap gap-2 lg:mt-2 lg:gap-1.5 xl:gap-2';
export const TOOL_ITEM_CLASS =
  'rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink lg:px-2.5 lg:py-0.5 lg:text-[11px] xl:px-3 xl:py-1 xl:text-xs';

export function SkillCheck() {
  return <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" strokeWidth={2.5} />;
}

// 2 -> "2h", 1.5 -> "1h30"
export function formatHours(hours: number): string {
  const whole = Math.floor(hours);
  const minutes = Math.round((hours - whole) * 60);
  return minutes ? `${whole}h${String(minutes).padStart(2, '0')}` : `${whole}h`;
}

export default function CourseDetail({
  course,
  labels,
  backHref,
  enrollHref,
  edit,
}: {
  course: CourseDetailData;
  labels: CourseDetailLabels;
  backHref?: string;
  enrollHref?: string;
  edit?: CourseDetailEdit;
}) {
  const plans = course.summer
    ? [
        { Icon: Banknote, title: labels.planMonthly, text: labels.planSummerMonthlyText },
        { Icon: PiggyBank, title: labels.planSeason, text: labels.planSeasonText },
      ]
    : [
        { Icon: Banknote, title: labels.planMonthly, text: labels.planMonthlyText },
        { Icon: Coins, title: labels.planTerm, text: labels.planTermText },
        { Icon: PiggyBank, title: labels.planYearly, text: labels.planYearlyText },
      ];

  // "6-9 ans" -> big "6-9" over "ans"
  const ageMatch = /^([\d\s–-]+?)\s+(\S.*)$/.exec(course.ageLabel);
  const facts: { key: CourseFact; Icon: typeof Clock; tint: string; value: string; label: string }[] = [
    { key: 'sessions', Icon: CalendarDays, tint: 'bg-[#e8efff] text-accent', value: String(course.sessions), label: labels.sessions },
    {
      key: 'length',
      Icon: Clock,
      tint: 'bg-[#efeaff] text-accent2',
      value: formatHours(course.sessionHours).toUpperCase(),
      label: labels.length,
    },
    { key: 'group', Icon: Users, tint: 'bg-emerald-50 text-emerald-600', value: String(course.groupSize), label: labels.group },
    ...(course.ageLabel
      ? [
          {
            key: 'age' as const,
            Icon: Baby,
            tint: 'bg-[#fff1e6] text-cta',
            value: ageMatch?.[1] ?? course.ageLabel,
            label: ageMatch?.[2] ?? '',
          },
        ]
      : []),
  ];

  const showOutcome = Boolean(edit) || Boolean(course.outcome) || course.skills.length > 0;
  // A horizontal video is shorter than the robot: below desktop width, where
  // the column sits under the text, it takes only the height it needs
  const wideVideo = course.video ? (course.video.kind === 'file' ? !course.video.portrait : !course.video.short) : false;
  const highlights = edit
    ? Array.from({ length: HIGHLIGHT_SLOTS }, (_, i) => course.highlights[i] ?? { icon: 'Lightbulb', title: '' })
    : course.highlights;

  const enrollClass =
    'inline-flex w-full items-center justify-center gap-2 rounded-full bg-cta px-6 py-3 text-xs font-bold uppercase tracking-wide text-navy shadow-[0_10px_30px_rgba(255,140,66,0.35)] transition hover:bg-[#f97b2b] sm:w-auto lg:py-2.5 xl:py-3';
  const backClass = 'inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-stone transition hover:text-ink';

  return (
    <div className="relative mx-auto grid w-full max-w-6xl gap-12 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-center lg:gap-10 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          {edit || !backHref ? (
            <span className={backClass}>
              <ArrowLeft className="size-4" />
              {labels.allCourses}
            </span>
          ) : (
            <Link href={backHref} className={backClass}>
              <ArrowLeft className="size-4" />
              {labels.allCourses}
            </Link>
          )}
          {course.summer ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-amber-800">
              <Sun className="size-3.5" />
              {labels.summerBadge}
              {course.summerDates ? ` · ${course.summerDates}` : ''}
            </span>
          ) : null}
        </div>

        <h1 className="mt-4 text-balance font-display text-4xl font-bold leading-[1.05] tracking-tight text-navy lg:mt-3 lg:text-4xl xl:text-[2.6rem]">
          {edit ? edit.title : course.title}
        </h1>
        {edit ? edit.tagline : course.tagline ? <CourseTagline text={course.tagline} /> : null}
        <p
          className={`mt-5 max-w-2xl text-pretty leading-relaxed text-stone lg:mt-3 lg:text-sm ${
            edit ? '' : 'lg:line-clamp-2 xl:line-clamp-3'
          }`}
        >
          {edit ? edit.description : course.description}
        </p>

        <ul className={`mt-8 grid grid-cols-1 gap-5 lg:mt-4 lg:gap-4 xl:mt-5 ${plans.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
          {plans.map(({ Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#e8efff] text-accent lg:size-9">
                <Icon className="size-5" strokeWidth={1.75} />
              </span>
              <span>
                <span className="block font-semibold text-navy lg:text-sm">{title}</span>
                <span className="mt-0.5 block text-xs leading-snug text-stone">{text}</span>
              </span>
            </li>
          ))}
        </ul>

        <ul className="mt-8 grid grid-cols-1 gap-3 xs:grid-cols-2 lg:mt-4 lg:gap-2.5 xl:mt-5 xl:grid-cols-4">
          {facts.map(({ key, Icon, tint, value, label }) => {
            const body = (
              <>
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-full lg:size-8 ${tint}`}>
                  <Icon className="size-5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1 text-center">
                  <span className="block font-display text-2xl font-bold leading-none tabular-nums text-navy lg:text-xl xl:text-2xl">{value}</span>
                  <span className="mt-1 block text-sm leading-tight text-ink/80 lg:text-xs xl:text-sm">{label}</span>
                </span>
              </>
            );
            const boxClass =
              'flex min-w-0 items-center gap-3 rounded-2xl border border-ink/5 bg-white px-4 py-3 shadow-soft lg:gap-2.5 lg:px-3 lg:py-2.5';
            return (
              <li key={key} className={edit ? 'min-w-0' : boxClass}>
                {edit ? (
                  <button
                    type="button"
                    onClick={() => edit.onFact(key)}
                    title="Change in the settings"
                    className={`${boxClass} w-full outline-dashed outline-[1.5px] outline-offset-2 outline-transparent transition hover:outline-accent/50`}
                  >
                    {body}
                  </button>
                ) : (
                  body
                )}
              </li>
            );
          })}
        </ul>

        {showOutcome ? (
          <div className="mt-4 grid gap-5 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-5 sm:grid-cols-[1.2fr_1fr] lg:mt-3 lg:gap-4 lg:px-4 lg:py-3 xl:p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <Target className="size-5" strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display font-bold text-navy">{course.summer ? labels.outcomeSummer : labels.outcome}</h2>
                {edit ? (
                  <p className="mt-1.5 text-pretty text-sm leading-relaxed text-ink/80 lg:mt-1 lg:text-[13px] lg:leading-snug">{edit.outcome}</p>
                ) : course.outcome ? (
                  <p className="mt-1.5 text-pretty text-sm leading-relaxed text-ink/80 lg:mt-1 lg:text-[13px] lg:leading-snug">{course.outcome}</p>
                ) : null}
                {edit ? (
                  edit.tools
                ) : course.tools.length > 0 ? (
                  <ul className={TOOL_LIST_CLASS}>
                    {course.tools.map((tool) => (
                      <li key={tool} className={TOOL_ITEM_CLASS}>
                        {tool}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
            {edit ? (
              edit.skills
            ) : course.skills.length > 0 ? (
              <ul className={SKILL_LIST_CLASS}>
                {course.skills.map((skill) => (
                  <li key={skill} className={SKILL_ITEM_CLASS}>
                    <SkillCheck />
                    {skill}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <div className="mt-4 lg:mt-3">
          <CoursePaymentRow
            familyDiscountPercent={course.familyDiscountPercent}
            action={
              edit || !enrollHref ? (
                <span className={enrollClass}>
                  {labels.enroll}
                  <ArrowRight className="size-4" />
                </span>
              ) : (
                <Link href={enrollHref} className={enrollClass}>
                  {labels.enroll}
                  <ArrowRight className="size-4" />
                </Link>
              )
            }
          />
        </div>
      </div>

      <div className={edit ? 'flex flex-col items-center gap-4' : undefined}>
        <div
          className={`relative mx-auto w-full max-w-md lg:h-[min(520px,calc(100dvh-9rem))] ${
            wideVideo ? '' : 'h-[380px] sm:h-[460px]'
          }`}
        >
          {course.video?.kind === 'file' ? (
            <CourseVideo
              key={course.video.src}
              kind="file"
              src={course.video.src}
              poster={course.video.poster}
              portrait={course.video.portrait}
              title={course.title}
              playLabel={labels.playVideo}
            />
          ) : course.video?.kind === 'youtube' ? (
            <CourseVideo
              key={course.video.id}
              kind="youtube"
              id={course.video.id}
              portrait={course.video.short}
              title={course.title}
              playLabel={labels.playVideo}
            />
          ) : (
            <>
              <div className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[88%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-[#e8efff] via-white to-[#efeaff]" />
              <CourseSpriteShowcase />
              {highlights.map((highlight, i) => {
                const Icon = getIcon(highlight.icon);
                const slot = edit?.highlight(i);
                return (
                  <span
                    key={edit ? i : highlight.title}
                    className={`absolute z-10 items-center gap-2 rounded-full bg-white/95 py-1 pl-1 pr-3 text-xs font-semibold text-navy shadow-soft ${
                      edit ? 'inline-flex' : 'pointer-events-none hidden animate-bob motion-reduce:animate-none sm:inline-flex'
                    } ${CHIP_POSITIONS[i % CHIP_POSITIONS.length]}`}
                    style={edit ? undefined : { animationDelay: `${i * -2.5}s` }}
                  >
                    {slot ? (
                      slot.icon
                    ) : (
                      <span className={`flex size-6 items-center justify-center rounded-full ${HIGHLIGHT_TINTS[i % HIGHLIGHT_TINTS.length]}`}>
                        <Icon className="size-3.5" strokeWidth={1.75} />
                      </span>
                    )}
                    {slot ? slot.title : highlight.title}
                  </span>
                );
              })}
            </>
          )}
        </div>
        {edit ? edit.stageControls : null}
      </div>
    </div>
  );
}
