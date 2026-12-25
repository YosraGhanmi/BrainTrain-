import Image from 'next/image';
import { Activity, Blocks, Bot, CircleAlert, Code2, Cpu, Flag, Lightbulb, MapPin, Phone, Shield, Users, Zap } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import type { CoursesStoryContent, CoursesStoryPoint, LocalizedString } from '@/lib/content/types';
import type { AppLocale } from '@/i18n/routing';
import { roadPath } from '@/components/courses/road';
import RoadWalker from '@/components/courses/RoadWalker';
import StoryRoulette from '@/components/courses/StoryRoulette';
import { HeroPicker, TrialLinks, type PickerGroup } from '@/components/courses/HeroAgeParts';
import { CHAPTER_COLORS, Eyebrow, Highlighted, two } from '@/components/courses/story-parts';

// The vision's qualities, in order (reveal, create, lead): each one's icon,
// stroked with a gradient defined once on the page
const VISION_ICONS = [
  { Icon: Lightbulb, from: '#ff8c42', to: '#8b6cff' },
  { Icon: Blocks, from: '#2ec4b6', to: '#3d7fff' },
  { Icon: Flag, from: '#3d7fff', to: '#8b6cff' },
];
// The problem's cards, in order: each one's icon and colour
const PROBLEM_ICONS = [
  { Icon: Zap, color: '#ff8c42' },
  { Icon: Activity, color: '#3d7fff' },
  { Icon: CircleAlert, color: '#8b6cff' },
  { Icon: Shield, color: '#2ec4b6' },
];
// The labels around the problem's photo (code, AI, robotics): icon, colours
// and place
const PROBLEM_TAGS = [
  { Icon: Code2, tint: 'rgba(61,127,255,0.14)', color: '#2f6fe8', place: '-left-0.5 top-[26px] sm:-left-1.5 sm:top-11' },
  { Icon: Cpu, tint: 'rgba(139,108,255,0.16)', color: '#6d4fe0', place: '-right-0.5 top-[38%] sm:-right-2 sm:top-[34%]' },
  { Icon: Bot, tint: 'rgba(255,140,66,0.18)', color: '#d9701f', place: 'bottom-0.5 left-3.5 sm:-bottom-0.5 sm:left-[26px]' },
];

type Chapter = { id: string; label: string; teaser: string };

// The chapters as stops along a road. On larger screens the road crosses the
// whole screen: straight from the left edge, winding through the stops, then
// straight on to the right edge. On phones it runs straight down the side.
function ChapterRoad({ chapters, label }: { chapters: Chapter[]; label: string }) {
  const { d, ys } = roadPath(chapters.length);
  // The road box is 60 units tall, drawn ROAD_PX tall: a stop's centre in px.
  // The winding part starts and ends level at mid-height (30), where the
  // straight stretches join it.
  const ROAD_PX = 112;
  const centre = (y: number) => (y / 60) * ROAD_PX;
  const marker =
    'flex items-center justify-center rounded-full font-display font-bold tabular-nums text-white transition duration-300 group-hover:-translate-y-1 group-hover:scale-[1.07]';
  // The stop's own colour, with a soft glow of it underneath
  const markerStyle = (c: Chapter) => {
    const color = CHAPTER_COLORS[c.id] ?? '#0f1f4d';
    return { backgroundColor: color, boxShadow: `0 0 0 5px #ffffff, 0 10px 26px -4px ${color}73` };
  };
  // The road's surface and its dashed centre line, for the straight stretches
  const straight = 'absolute top-1/2 h-[22px] -translate-y-1/2 bg-navy';
  const straightDashes =
    'absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-[repeating-linear-gradient(to_right,rgba(255,255,255,0.85)_0_10px,transparent_10px_22px)]';

  return (
    <nav aria-label={label} className="mx-auto mt-16 max-w-6xl lg:mt-24">
      <div className="relative hidden sm:block">
        <div aria-hidden className="road-reveal absolute inset-x-0 top-0" style={{ height: ROAD_PX }}>
          <span className={`${straight} right-full w-[50vw]`} style={{ top: centre(30) }}>
            <span className={straightDashes} />
          </span>
          <svg viewBox="0 0 400 60" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
            <path d={d} fill="none" stroke="#0f1f4d" strokeWidth={22} vectorEffect="non-scaling-stroke" />
            <path
              d={d}
              fill="none"
              stroke="#ffffff"
              strokeOpacity={0.85}
              strokeWidth={2}
              strokeDasharray="10 12"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <span className={`${straight} left-full w-[50vw]`} style={{ top: centre(30) }}>
            <span className={straightDashes} />
          </span>
        </div>

        {/* Before the stops, so he passes behind the circles */}
        <RoadWalker count={chapters.length} roadHeight={ROAD_PX} />

        <ol className="pointer-events-none relative grid" style={{ gridTemplateColumns: `repeat(${chapters.length}, minmax(0, 1fr))` }}>
          {chapters.map((c, i) => (
            <li key={c.id} className="road-stop group px-2 lg:px-3" style={{ animationDelay: `${0.45 + i * 0.4}s` }}>
              {/* The road strip lets taps through to the walker; only the
                  circle and the text below it are links */}
              <div className="relative" style={{ height: ROAD_PX }}>
                <a
                  href={`#${c.id}`}
                  tabIndex={-1}
                  aria-hidden
                  className={`pointer-events-auto absolute left-1/2 -ml-9 h-[4.5rem] w-[4.5rem] text-[1.3rem] ${marker}`}
                  style={{ top: centre(ys[i]) - 36, ...markerStyle(c) }}
                >
                  {two(i + 1)}
                </a>
              </div>
              <a
                href={`#${c.id}`}
                className="pointer-events-auto mt-10 block rounded-2xl text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
              >
                <span
                  aria-hidden
                  className="mx-auto mb-3 block h-1 w-8 rounded-full transition-all duration-300 group-hover:w-11"
                  style={{ backgroundColor: CHAPTER_COLORS[c.id] }}
                />
                <span className="block font-display text-xl font-bold leading-tight text-navy lg:text-[1.375rem]">{c.label}</span>
                {c.teaser ? (
                  <span className="mx-auto mt-2 block max-w-[16.5rem] text-[0.95rem] leading-relaxed text-[#4b5163] lg:text-[0.97rem]">
                    {c.teaser}
                  </span>
                ) : null}
              </a>
            </li>
          ))}
        </ol>
      </div>

      {/* Phones: a straight road down the side */}
      <ol className="relative space-y-8 sm:hidden">
        <span aria-hidden className="absolute bottom-7 left-[24px] top-7 w-[18px] -translate-x-1/2 bg-navy">
          <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-[repeating-linear-gradient(to_bottom,rgba(255,255,255,0.85)_0_10px,transparent_10px_22px)]" />
        </span>
        {chapters.map((c, i) => (
          <li key={c.id}>
            <a href={`#${c.id}`} className="group flex items-center gap-5">
              <span
                className={`relative h-12 w-12 shrink-0 text-base ${marker}`}
                style={{ ...markerStyle(c), boxShadow: `0 0 0 5px #f6f7f9, 0 8px 20px -4px ${CHAPTER_COLORS[c.id]}73` }}
              >
                {two(i + 1)}
              </span>
              <span className="min-w-0">
                <span className="block font-display text-xl font-bold leading-tight text-navy">{c.label}</span>
                {c.teaser ? <span className="mt-0.5 block text-[0.95rem] leading-normal text-[#4b5163]">{c.teaser}</span> : null}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

// The small pill above the opening and the problem's headings
function Kicker({ text }: { text: string }) {
  if (!text) return null;
  return (
    <p className="inline-flex items-center gap-2 rounded-full bg-[#2d3f80]/[0.08] px-3.5 py-[7px] text-xs font-bold uppercase tracking-[0.18em] text-[#2d3f80]">
      <span aria-hidden className="h-[7px] w-[7px] rounded-full bg-[#2d3f80]" />
      {text}
    </p>
  );
}

export type StoryContact = { whatsapp: string; phone: { value: string; href: string }; place: string };

export default async function CoursesStory({
  story,
  groups,
  ageLabels,
  contact,
  locale,
}: {
  story: CoursesStoryContent;
  groups: PickerGroup[];
  ageLabels: Record<string, string>;
  contact: StoryContact;
  locale: AppLocale;
}) {
  const t = await getTranslations({ locale, namespace: 'coursesStory' });
  const text = (value: LocalizedString) => value[locale] || value.en;
  const shown = (points: CoursesStoryPoint[]) =>
    points.map((p) => ({ title: text(p.title), body: text(p.body) })).filter((p) => p.title);

  const problems = shown(story.problems);
  const answers = shown(story.answers);
  const visions = shown(story.visions);
  const tags = story.problemTags.map(text);

  // The chapters, for the road under the opening: each stop's name and line
  const chapters: Chapter[] = [
    { id: 'constat', label: text(story.problemRoadTitle), teaser: text(story.problemRoadText) },
    { id: 'reponse', label: text(story.answerRoadTitle), teaser: text(story.answerRoadText) },
    { id: 'vision', label: text(story.visionRoadTitle), teaser: text(story.visionRoadText) },
  ].filter((c) => c.label);

  return (
    <>
      {/* 1. Opening, with the age group picker beside it */}
      <section className="relative overflow-x-clip px-6 pb-14 pt-28 md:px-10 lg:px-16 lg:pb-20 lg:pt-36">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-40 -top-10 h-[35rem] w-[35rem] rounded-full bg-[radial-gradient(circle,rgba(61,127,255,0.18),transparent_65%)]"
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-9 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div>
            <Kicker text={text(story.eyebrow)} />
            <h1 className="mt-5 text-balance font-display text-[2.25rem] font-bold leading-[1.06] tracking-[-0.01em] text-navy sm:text-5xl lg:text-[clamp(2.25rem,4.3vw,3.75rem)]">
              <Highlighted text={text(story.heading)} />
            </h1>
            {text(story.intro) ? (
              <p className="mt-4 max-w-[35rem] text-base leading-relaxed text-[#5b6070] sm:mt-6 sm:text-lg">{text(story.intro)}</p>
            ) : null}
            <TrialLinks
              whatsapp={contact.whatsapp}
              trialMessage={text(story.trialMessage)}
              levelTestMessage={text(story.levelTestMessage)}
              ageLabels={ageLabels}
              levelTestNote={text(story.levelTestNote)}
              labels={{ bookTrial: t('bookTrial'), preregister: t('preregister'), bookLevelTest: t('bookLevelTest') }}
            />
            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[0.8125rem] font-semibold text-navy sm:text-sm">
              {contact.place ? (
                <li className="inline-flex items-center gap-2">
                  <MapPin aria-hidden className="h-[17px] w-[17px] text-[#2d3f80]" strokeWidth={2.2} />
                  {contact.place}
                </li>
              ) : null}
              <li className="inline-flex items-center gap-2">
                <Users aria-hidden className="h-[17px] w-[17px] text-[#2d3f80]" strokeWidth={2.2} />
                {t('smallGroups')}
              </li>
              {contact.phone.value ? (
                <li>
                  <a href={contact.phone.href} className="inline-flex items-center gap-2 transition hover:text-[#2d3f80]">
                    <Phone aria-hidden className="h-[17px] w-[17px] text-[#2d3f80]" strokeWidth={2.2} />
                    {contact.phone.value}
                  </a>
                </li>
              ) : null}
            </ul>
          </div>

          {groups.length ? (
            <HeroPicker
              groups={groups}
              heading={text(story.pickHeading)}
              intro={text(story.pickIntro)}
              seeCourses={t('seeCourses')}
              ariaLabel={t('pickAria')}
            />
          ) : null}
        </div>

        {chapters.length ? <ChapterRoad chapters={chapters} label={t('chapters')} /> : null}
      </section>

      {/* 2. The problem: the heading beside a photo, then the problems as cards */}
      <section id="constat" className="scroll-mt-24 px-6 pb-16 pt-6 md:px-10 lg:px-16 lg:pb-24 lg:pt-12">
        <div className="mx-auto max-w-6xl">
          <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.06fr)] lg:gap-16">
            <div className="story-reveal max-w-3xl">
              <Kicker text={text(story.problemEyebrow)} />
              <h2 className="mt-5 text-balance font-display text-[2rem] font-bold leading-[1.12] tracking-[-0.01em] text-navy sm:text-[clamp(1.875rem,2.9vw,2.625rem)]">
                <Highlighted text={text(story.problemHeading)} />
              </h2>
              {text(story.problemIntro) ? (
                <p className="mt-4 max-w-[32.5rem] text-base leading-relaxed text-[#5b6070] sm:mt-5 sm:text-lg">{text(story.problemIntro)}</p>
              ) : null}
            </div>

            {story.problemImage ? (
              <figure className="story-reveal relative mx-auto w-full max-w-[620px] px-1.5 pb-[18px] pt-2 sm:p-3.5 lg:max-w-none">
                <div
                  aria-hidden
                  className="absolute bottom-[-4px] left-[26px] right-[-4px] top-7 rounded-[1.75rem] bg-[linear-gradient(135deg,rgba(61,127,255,0.16),rgba(46,196,182,0.18))] sm:bottom-[-18px] sm:left-10 sm:right-[-18px] sm:top-10 sm:rounded-[2.125rem]"
                />
                <div className="relative overflow-hidden rounded-3xl bg-white p-2 shadow-[0_30px_60px_-30px_rgba(15,31,77,0.35),0_0_0_1px_rgba(15,31,77,0.1)] sm:rounded-[1.75rem] sm:p-2.5">
                  <div className="relative aspect-[4/4.1] overflow-hidden rounded-[1.0625rem] sm:aspect-[1180/1185] sm:rounded-[1.25rem]">
                    <Image
                      src={story.problemImage}
                      alt={text(story.problemImageAlt)}
                      fill
                      sizes="(min-width: 1024px) 560px, (min-width: 640px) 600px, 92vw"
                      className="object-cover object-[50%_40%]"
                    />
                  </div>
                </div>
                {PROBLEM_TAGS.map(({ Icon, tint, color, place }, i) =>
                  tags[i] ? (
                    <span
                      key={i}
                      aria-hidden
                      className={`absolute z-10 inline-flex items-center gap-2 whitespace-nowrap rounded-[0.875rem] border border-navy/10 bg-white py-2 pl-2 pr-3 text-[0.78rem] font-semibold text-navy shadow-[0_18px_36px_-18px_rgba(15,31,77,0.4)] sm:gap-2.5 sm:rounded-2xl sm:py-2.5 sm:pl-2.5 sm:pr-4 sm:text-sm ${place}`}
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-[9px] sm:h-[34px] sm:w-[34px] sm:rounded-[11px]" style={{ backgroundColor: tint, color }}>
                        <Icon className="h-4 w-4 sm:h-[19px] sm:w-[19px]" strokeWidth={2.1} />
                      </span>
                      {tags[i]}
                    </span>
                  ) : null,
                )}
              </figure>
            ) : null}
          </div>

          {problems.length ? (
            <ol className="mt-7 grid gap-3.5 sm:mt-11 sm:grid-cols-2 sm:gap-[18px] lg:mt-14 lg:gap-5 xl:grid-cols-4">
              {problems.map((p, i) => {
                const { Icon, color } = PROBLEM_ICONS[i % PROBLEM_ICONS.length];
                return (
                  <li
                    key={i}
                    className="story-reveal rounded-[1.375rem] border border-navy/10 bg-white px-[22px] pb-[26px] pt-6 shadow-[0_24px_56px_-34px_rgba(15,31,77,0.3)] sm:rounded-3xl sm:px-6 sm:pb-[30px] sm:pt-7"
                  >
                    <span
                      aria-hidden
                      className="flex h-[50px] w-[50px] items-center justify-center rounded-[15px] sm:h-14 sm:w-14 sm:rounded-2xl"
                      style={{ backgroundColor: `color-mix(in srgb, ${color} 16%, #fff)`, color: `color-mix(in srgb, ${color} 72%, #0f1f4d)` }}
                    >
                      <Icon className="h-6 w-6 sm:h-[26px] sm:w-[26px]" strokeWidth={2} />
                    </span>
                    <h3 className="mt-4 font-display text-[1.3125rem] font-bold leading-tight text-navy sm:mt-[22px] sm:text-[1.375rem]">{p.title}</h3>
                    {p.body ? <p className="mt-2.5 text-[0.97rem] leading-[1.7] text-[#5b6070] sm:text-base">{p.body}</p> : null}
                  </li>
                );
              })}
            </ol>
          ) : null}
        </div>
      </section>

      {/* 3. Our answer: the main idea, large, then the answers on a wheel
          that turns as you scroll, on every screen size. Visitors who ask
          their device for less motion get a plain grid instead. */}
      <section id="reponse" className="relative scroll-mt-24 bg-navy text-white">
        {/* Clipped in its own layer: overflow on the section would stop the
            wheel below from sticking */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -right-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(circle,rgba(61,127,255,0.35),transparent_65%)]" />
        </div>
        <div className="relative px-6 pb-10 pt-24 md:px-10 lg:px-16 lg:pt-36 motion-reduce:pb-16">
          <div className="story-reveal relative mx-auto max-w-6xl">
            <Eyebrow number={2} text={text(story.answerEyebrow)} dark />
            <h2 className="mt-6 max-w-5xl text-balance font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl xl:text-7xl">
              <Highlighted text={text(story.answerHeading)} dark />
            </h2>
            {text(story.answerIntro) ? (
              <p className="mt-8 max-w-2xl text-lg leading-relaxed text-white/75 lg:text-xl">{text(story.answerIntro)}</p>
            ) : null}
          </div>
        </div>

        {answers.length ? (
          <>
            <div className="motion-reduce:hidden">
              <StoryRoulette items={answers} dark />
            </div>
            <div className="hidden px-6 pb-20 md:px-10 motion-reduce:block">
              <ul className="mx-auto grid max-w-6xl gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 sm:grid-cols-2">
                {answers.map((a, i) => (
                  <li key={i} className="bg-navy p-7">
                    <span className="font-display text-3xl font-semibold tabular-nums text-[#8fb4ff]/60">{two(i + 1)}</span>
                    <h3 className="mt-4 font-display text-xl font-semibold leading-snug">{a.title}</h3>
                    {a.body ? <p className="mt-3 leading-relaxed text-white/70">{a.body}</p> : null}
                  </li>
                ))}
              </ul>
            </div>
          </>
        ) : (
          <div className="pb-12 lg:pb-20" />
        )}
      </section>

      {/* 4. The vision: the statement, then its qualities in columns */}
      <section id="vision" className="relative scroll-mt-24 bg-white px-6 py-28 md:px-10 lg:px-16 lg:py-40">
        {/* Wavy edges into the grey sections above and below */}
        <svg aria-hidden viewBox="0 0 1440 80" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-12 w-full fill-surface lg:h-20">
          <path d="M0 0H1440V34C1320 66 1200 70 1080 50C960 30 840 0 720 14C600 28 480 70 360 66C240 62 120 30 0 44Z" />
        </svg>
        <svg aria-hidden viewBox="0 0 1440 80" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-12 w-full fill-surface lg:h-20">
          <path d="M0 80H1440V40C1320 18 1200 6 1080 22C960 38 840 74 720 64C600 54 480 12 360 10C240 8 120 40 0 30Z" />
        </svg>
        <div className="relative mx-auto max-w-6xl">
          <div className="story-reveal">
            <Eyebrow number={3} text={text(story.visionEyebrow)} color={CHAPTER_COLORS.vision} />
            <h2 className="mt-6 whitespace-pre-line text-balance font-display text-4xl font-semibold leading-[1.1] tracking-tight text-navy sm:text-5xl lg:text-[3.25rem]">
              <Highlighted text={text(story.visionHeading)} />
            </h2>
          </div>

          {visions.length ? (
            <>
              <svg aria-hidden className="absolute h-0 w-0">
                <defs>
                  {VISION_ICONS.map((v, i) => (
                    <linearGradient key={i} id={`vision-icon-${i}`} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                      <stop offset="0" stopColor={v.from} />
                      <stop offset="1" stopColor={v.to} />
                    </linearGradient>
                  ))}
                </defs>
              </svg>
              <ul className="mt-16 grid gap-12 sm:grid-cols-3 sm:gap-10 lg:mt-20 lg:gap-16">
                {visions.map((v, i) => {
                  const { Icon } = VISION_ICONS[i % VISION_ICONS.length];
                  return (
                    <li key={i} className="story-reveal group">
                      <span className="flex h-20 w-20 items-center justify-center rounded-full border border-ink/5 bg-white shadow-[0_18px_40px_-18px_rgba(15,31,77,0.35)] transition duration-500 group-hover:-translate-y-1 group-hover:shadow-[0_24px_48px_-18px_rgba(15,31,77,0.45)] lg:h-24 lg:w-24">
                        <Icon
                          aria-hidden
                          stroke={`url(#vision-icon-${i % VISION_ICONS.length})`}
                          strokeWidth={2}
                          className="h-9 w-9 transition-transform duration-500 group-hover:scale-110 lg:h-10 lg:w-10"
                        />
                      </span>
                      <h3 className="mt-8 font-display text-3xl font-semibold tracking-tight text-navy lg:text-4xl">{v.title}</h3>
                      {v.body ? <p className="mt-3 max-w-xs leading-relaxed text-stone">{v.body}</p> : null}
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}
        </div>
      </section>
    </>
  );
}
