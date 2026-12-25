'use client';

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ExternalLink, Mail, MapPin, Pencil, Phone, Plus } from 'lucide-react';
import { saveStationEditor } from '@/lib/admin/actions';
import CourseVideoField, { type CourseVideoValue } from '@/components/admin/CourseVideoField';
import EditableText from '@/components/admin/course-editor/EditableText';
import PendingSubmitButton from '@/components/portal/PendingSubmitButton';
import { WhatsAppIcon } from '@/components/courses/HeroAgeParts';
import { CourseArt } from '@/components/illustrations/CourseIllustration';
import { coursePalette } from '@/lib/color';
import { getIcon } from '@/lib/content/icons';
import { splitStage } from '@/lib/content/station';
import { STATION_PAGE_TEXT_KEYS, type StationPageContent, type StationPageTextKey } from '@/lib/content/types';
import CtaSpheres from '@/components/station/CtaSpheres';
import { stationFont } from '@/components/station/font';
import styles from '@/components/station/station.module.css';

// The admin's editor for an age group shown as one page: the page as
// visitors see it, where every text is typed into in place and the coach
// video is dropped into its frame. The courses' own texts are edited in the
// course editor, which each tab opens. Saved by saveStationEditor.

type Lang = 'en' | 'fr';
type Localized = { en: string; fr: string };
type PageKey = 'heading' | 'intro' | 'videoTitle' | 'videoSubtitle';

export type StationEditorCourse = {
  slug: string;
  name: Localized;
  sessions: number;
  hours: string;
  color: string;
  icon: string;
};

const LANG_NAMES: Record<Lang, string> = { en: 'English', fr: 'Français' };
const PAGE_FIELDS: Record<PageKey, string> = {
  heading: 'pageHeading',
  intro: 'pageIntro',
  videoTitle: 'pageVideoTitle',
  videoSubtitle: 'pageVideoSubtitle',
};

// A heading whose *starred* words show in the age group's colour
function Accented({ text }: { text: string }) {
  return <>{text.split(/\*(.+?)\*/).map((part, i) => (i % 2 === 1 ? <em key={i}>{part}</em> : part))}</>;
}

const paletteVars = (color: string): CSSProperties => {
  const p = coursePalette(color);
  return { '--cc': p.accent, '--ct': p.tint, '--ct2': p.tint2, '--cb': p.border } as CSSProperties;
};

export default function StationEditor({
  slug,
  stage,
  label,
  color: savedColor,
  page,
  texts,
  courses,
  facts,
  image,
  fallbackVideo,
  familyDiscountPercent,
  contact,
  publicHref,
  notice,
}: {
  slug: string;
  stage: Localized;
  label: Localized;
  color: string;
  page: Record<PageKey, Localized> & { videoFile?: string; videoPoster?: string };
  texts: StationPageContent;
  courses: StationEditorCourse[];
  facts: { sessionHours: string; groupSize: number; ages: string };
  image: string;
  fallbackVideo: { videoFile: string; videoPoster: string } | null;
  familyDiscountPercent: number;
  contact: { phone: string; email: string; address: string };
  publicHref: string;
  notice: 'saved' | 'error' | null;
}) {
  const [lang, setLang] = useState<Lang>('en');
  const [color, setColor] = useState(savedColor);
  const [pageDraft, setPageDraft] = useState<Record<PageKey, Localized>>({
    heading: { ...page.heading },
    intro: { ...page.intro },
    videoTitle: { ...page.videoTitle },
    videoSubtitle: { ...page.videoSubtitle },
  });
  const [textDraft, setTextDraft] = useState<Record<StationPageTextKey, Localized>>(
    () => Object.fromEntries(STATION_PAGE_TEXT_KEYS.map((key) => [key, { ...texts[key] }])) as Record<StationPageTextKey, Localized>,
  );
  const [plans, setPlans] = useState(texts.payPlans.map((p) => ({ title: { ...p.title }, text: { ...p.text } })));
  const [video, setVideo] = useState<CourseVideoValue>({
    attached: page.videoFile ? { videoFile: page.videoFile, videoPoster: page.videoPoster ?? '', portrait: true } : null,
    link: '',
  });
  const [videoBusy, setVideoBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  const videoChanged = (video.attached?.videoFile ?? '') !== (page.videoFile ?? '');
  const unsaved = dirty || videoChanged || color !== savedColor;

  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  const station = splitStage(stage[lang] || stage.en).station || label[lang];
  const fill = (value: string) => value.replace(/\{station\}/g, station).replace(/\{count\}/g, String(courses.length));

  const setPage = (key: PageKey, value: string) => {
    setPageDraft((d) => ({ ...d, [key]: { ...d[key], [lang]: value } }));
    setDirty(true);
  };
  const setText = (key: StationPageTextKey, value: string) => {
    setTextDraft((d) => ({ ...d, [key]: { ...d[key], [lang]: value } }));
    setDirty(true);
  };
  const setPlan = (i: number, part: 'title' | 'text', value: string) => {
    setPlans((ps) => ps.map((p, j) => (j === i ? { ...p, [part]: { ...p[part], [lang]: value } } : p)));
    setDirty(true);
  };

  const pageText = (key: PageKey, what: string, placeholder: string, display?: ReactNode) => (
    <EditableText
      key={`${key}-${lang}`}
      value={pageDraft[key][lang]}
      onChange={(v) => setPage(key, v)}
      label={`${what} (${LANG_NAMES[lang]})`}
      placeholder={placeholder}
      display={display}
    />
  );
  // A text every one-page age group shares; {station} and {count} show filled in
  const sharedText = (key: StationPageTextKey, what: string, placeholder: string) => (
    <EditableText
      key={`${key}-${lang}`}
      value={textDraft[key][lang]}
      onChange={(v) => setText(key, v)}
      label={`${what} (${LANG_NAMES[lang]})`}
      placeholder={placeholder}
      display={/\{(station|count)\}/.test(textDraft[key][lang]) ? fill(textDraft[key][lang]) : undefined}
    />
  );

  const shownVideo = video.attached ?? fallbackVideo;

  return (
    <form
      action={saveStationEditor}
      onChange={() => setDirty(true)}
      className="fixed inset-0 z-40 flex flex-col bg-surface text-ink"
    >
      <input type="hidden" name="ageGroupSlug" value={slug} />
      {(['en', 'fr'] as const).map((l) => (
        <div key={l} hidden>
          {(Object.keys(PAGE_FIELDS) as PageKey[]).map((key) => (
            <input key={key} type="hidden" name={`${PAGE_FIELDS[key]}_${l}`} value={pageDraft[key][l]} />
          ))}
          {STATION_PAGE_TEXT_KEYS.map((key) => (
            <input key={key} type="hidden" name={`${key}${l === 'en' ? 'En' : 'Fr'}`} value={textDraft[key][l]} />
          ))}
          {plans.map((plan, i) => (
            <span key={i}>
              <input type="hidden" name={`payPlan${i}Title${l === 'en' ? 'En' : 'Fr'}`} value={plan.title[l]} />
              <input type="hidden" name={`payPlan${i}Text${l === 'en' ? 'En' : 'Fr'}`} value={plan.text[l]} />
            </span>
          ))}
        </div>
      ))}

      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-ink/10 bg-white px-4 py-3 sm:px-6">
        <Link
          href="/admin/courses"
          onClick={(e) => {
            if (unsaved && !window.confirm('Leave without saving? Your changes will be lost.')) e.preventDefault();
          }}
          className="inline-flex items-center gap-2 rounded-full px-2 py-1 text-sm font-semibold text-stone transition hover:bg-slate-100 hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          Courses
        </Link>
        <span className="min-w-0 flex-1 truncate font-display text-base font-bold text-navy">
          {stage.en || label.en} page
        </span>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-stone">
          Page colour
          <input
            type="color"
            name="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="h-8 w-10 cursor-pointer rounded-lg border border-ink/10 bg-white p-0.5"
          />
        </label>

        <div role="group" aria-label="Language shown" className="flex rounded-full bg-slate-100 p-1">
          {(['en', 'fr'] as const).map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={lang === l}
              onClick={() => setLang(l)}
              className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                lang === l ? 'bg-white text-navy shadow-sm' : 'text-stone hover:text-ink'
              }`}
            >
              {LANG_NAMES[l]}
            </button>
          ))}
        </div>

        <a
          href={publicHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone transition hover:text-ink"
        >
          View page
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
        <span className={`text-xs font-semibold ${unsaved ? 'text-amber-700' : 'text-emerald-700'}`} aria-live="polite">
          {videoBusy ? 'Preparing the video...' : unsaved ? 'Unsaved changes' : 'Everything is saved'}
        </span>
        <PendingSubmitButton
          disabled={videoBusy}
          className="rounded-full bg-ink px-5 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-stone/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Save
        </PendingSubmitButton>
      </header>

      {notice === 'error' ? (
        <p role="alert" className="shrink-0 border-b border-red-100 bg-red-50 px-6 py-2 text-sm font-semibold text-red-700">
          The page was not saved: the video could not be found. Upload it again, then save.
        </p>
      ) : notice === 'saved' && !unsaved ? (
        <p className="shrink-0 border-b border-emerald-100 bg-emerald-50 px-6 py-2 text-sm font-semibold text-emerald-800">Saved.</p>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto">

        <div className={`${styles.page} ${stationFont.variable}`} style={{ '--station': color } as CSSProperties}>
          {/* Hero */}
          {/* No site menu bar above it here, so less room at the top */}
          <section className={styles.hero} style={{ paddingTop: 32 }}>
            <div className={styles.wrap}>
              <span className={styles.back}>
                <ArrowLeft aria-hidden strokeWidth={2.2} />
                {lang === 'en' ? 'All age groups' : 'Toutes les tranches d’âge'}
              </span>
              <div className={`${styles.heroGrid} ${shownVideo ? '' : styles.heroGridPhoto}`}>
                <div>
                  <h1>
                    {pageText(
                      'heading',
                      'Heading',
                      lang === 'en' ? 'Heading, *stars* colour words' : 'Titre, les *étoiles* colorent',
                      <Accented text={pageDraft.heading[lang]} />,
                    )}
                  </h1>
                  <p className={styles.lead}>
                    {pageText('intro', 'Text under the heading', lang === 'en' ? 'A line about the station' : 'Une phrase sur la station')}
                  </p>
                  <dl className={styles.stats}>
                    <div>
                      <dt>{lang === 'en' ? 'per session' : 'par séance'}</dt>
                      <dd data-long={facts.sessionHours.length > 5 || undefined}>{facts.sessionHours}</dd>
                    </div>
                    <div>
                      <dt>{lang === 'en' ? 'kids per group' : 'enfants par groupe'}</dt>
                      <dd>{facts.groupSize}</dd>
                    </div>
                    <div>
                      <dt>disciplines</dt>
                      <dd>{courses.length}</dd>
                    </div>
                    <div>
                      <dt>{lang === 'en' ? 'years old' : 'ans'}</dt>
                      <dd>{facts.ages}</dd>
                    </div>
                  </dl>
                  <div className={styles.actions}>
                    <span className={styles.trial}>
                      <WhatsAppIcon />
                      {lang === 'en' ? 'Book a free trial class' : 'Réserver une séance d’essai gratuite'}
                    </span>
                    <span className={styles.levelLink}>
                      {lang === 'en' ? 'Already has experience?' : 'Déjà de l’expérience ?'}{' '}
                      <strong>{lang === 'en' ? 'Book a level test' : 'Réserver un test de niveau'}</strong>
                      <ArrowRight aria-hidden strokeWidth={2.4} />
                    </span>
                  </div>
                </div>

                <div className={styles.videoCol}>
                  <div className={`flex max-w-full flex-col ${shownVideo ? 'w-[376px]' : 'ml-auto w-full max-w-[580px]'}`}>
                  <div className={shownVideo ? styles.videoStage : styles.photoStage}>
                    <div className={shownVideo ? styles.videoFrame : 'relative'}>
                      {shownVideo ? (
                        <video key={shownVideo.videoFile} src={shownVideo.videoFile} poster={shownVideo.videoPoster || undefined} controls preload="metadata" />
                      ) : image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={image} alt="" className={styles.photo} />
                      ) : null}
                      {!video.attached ? (
                        <span className="pointer-events-none absolute inset-x-3 top-3 rounded-xl bg-white/95 px-3 py-2 text-xs font-semibold text-navy shadow">
                          {fallbackVideo
                            ? 'Showing a course’s video. Upload the coach video below to use it instead.'
                            : 'No video yet: visitors see this photo. Upload the coach video below.'}
                        </span>
                      ) : null}
                    </div>
                    <div className={styles.caption} title="Shown under the coach video">
                      <div className={styles.captionLeft}>
                        <span aria-hidden className={styles.captionDot} />
                        <div>
                          <span className={styles.captionTitle}>
                            {pageText('videoTitle', 'Video caption: who speaks', lang === 'en' ? 'Who speaks' : 'Qui parle')}
                          </span>
                          <span className={styles.captionSub}>
                            {pageText('videoSubtitle', 'Video caption: about what', lang === 'en' ? 'About what' : 'De quoi')}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 rounded-2xl border border-ink/10 bg-white p-4 text-left shadow-soft">
                    <CourseVideoField
                      videoFile={page.videoFile}
                      videoPoster={page.videoPoster}
                      videoPortrait
                      label="Coach video"
                      allowLink={false}
                      showPreview={false}
                      onBusyChange={setVideoBusy}
                      onChange={setVideo}
                    />
                  </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Courses: each tab opens the course editor */}
          <section className={styles.courses}>
            <div className={styles.wrap}>
              <div className={styles.coursesHead}>
                <p className={styles.eyebrow}>{sharedText('coursesEyebrow', 'Courses: small line above', 'Small line')}</p>
                <h2>{sharedText('coursesHeading', 'Courses: heading', 'Heading')}</h2>
                <p>{sharedText('coursesIntro', 'Courses: text under the heading', 'A line under the heading')}</p>
              </div>
              <div className={styles.tabs} style={{ '--tabs': Math.max(courses.length, 1) } as CSSProperties}>
                {courses.map((c) => (
                  <Link
                    key={c.slug}
                    href={`/admin/courses/${encodeURIComponent(c.slug)}`}
                    className={`${styles.tab} group relative`}
                    style={paletteVars(c.color)}
                    onClick={(e) => {
                      if (unsaved && !window.confirm('Leave without saving? Your changes to this page will be lost.')) e.preventDefault();
                    }}
                  >
                    <span className={styles.tabArt} aria-hidden>
                      <CourseArt icon={getIcon(c.icon)} color={c.color} />
                    </span>
                    <span className={styles.tabName}>{c.name[lang] || c.name.en}</span>
                    <span className={styles.tabMeta}>
                      {c.sessions} {lang === 'en' ? 'sessions' : 'séances'} · {c.hours}
                    </span>
                    <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-accent opacity-70 transition group-hover:opacity-100">
                      <Pencil className="h-3 w-3" />
                      Edit course
                    </span>
                  </Link>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-ink/15 bg-white/70 px-5 py-4 text-sm text-stone">
                <span>Click a course to edit what its tab shows: texts, skills, sessions, colour and prices.</span>
                <Link
                  href={`/admin/courses/new?ageGroup=${encodeURIComponent(slug)}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 px-4 py-1.5 text-xs font-semibold text-ink transition hover:bg-ink hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add a course to this station
                </Link>
              </div>
            </div>
          </section>

          {/* Payment */}
          <section className={styles.pay}>
            <div className={styles.wrap}>
              <div className={styles.payHead}>
                <p className={`${styles.eyebrow} ${styles.eyebrowCenter}`} style={{ color: 'var(--muted)' }}>
                  {sharedText('payEyebrow', 'Payment: small line above', 'Small line')}
                </p>
                <h2>{sharedText('payHeading', 'Payment: heading', 'Heading')}</h2>
                <p>{sharedText('payIntro', 'Payment: text under the heading', 'A line under the heading')}</p>
              </div>
              <div className={styles.payGrid}>
                {plans.map((plan, i) => (
                  <div key={i} className={styles.payCard}>
                    <div className={styles.payTop}>
                      <span aria-hidden className={`${styles.rhythm} ${[styles.rhythm1, styles.rhythm2, styles.rhythm3][i] ?? ''}`}>
                        {Array.from({ length: [6, 3, 1][i] ?? 1 }, (_, n) => (
                          <i key={n} />
                        ))}
                      </span>
                    </div>
                    <h3>
                      <EditableText
                        key={`plan-${i}-title-${lang}`}
                        value={plan.title[lang]}
                        onChange={(v) => setPlan(i, 'title', v)}
                        label={`Payment option ${i + 1}: name (${LANG_NAMES[lang]})`}
                        placeholder="Name"
                      />
                    </h3>
                    <p>
                      <EditableText
                        key={`plan-${i}-text-${lang}`}
                        value={plan.text[lang]}
                        onChange={(v) => setPlan(i, 'text', v)}
                        label={`Payment option ${i + 1}: text (${LANG_NAMES[lang]})`}
                        placeholder="Text"
                      />
                    </p>
                  </div>
                ))}
              </div>
              <div className={styles.sibling}>
                <span className={styles.siblingBadge}>-{familyDiscountPercent}%</span>
                <span>{sharedText('siblingNote', 'Family discount: text after the percentage', 'Off from the 2nd child...')}</span>
              </div>
              {familyDiscountPercent <= 0 ? (
                <p className="mt-2 text-center text-xs text-stone">No family discount is set in Pricing, so this line is hidden on the site.</p>
              ) : null}
            </div>
          </section>

          {/* Last call to action */}
          <section className={styles.cta}>
            <div className={styles.wrap}>
              <div className={styles.ctaBand}>
                {/* Glossy spheres, one lit in the age group colour */}
                <CtaSpheres />
                <div className={styles.ctaContent}>
                  <p className={styles.ctaEyebrow}>{stage[lang] || stage.en}</p>
                  <h2>{sharedText('ctaHeading', 'Last call to action: heading', 'Heading')}</h2>
                  <p className={styles.ctaText}>{sharedText('ctaText', 'Last call to action: text', 'A line under the heading')}</p>
                  <div className={styles.ctaButtons}>
                    <span className={styles.trial}>
                      <WhatsAppIcon />
                      {lang === 'en' ? 'Book a free trial class' : 'Réserver une séance d’essai gratuite'}
                    </span>
                    <span className={styles.levelLink}>
                      <strong>{lang === 'en' ? 'Book a level test' : 'Réserver un test de niveau'}</strong>
                      <ArrowRight aria-hidden strokeWidth={2.4} />
                    </span>
                  </div>
                </div>
                <div className={styles.contact}>
                  {contact.phone ? (
                    <span>
                      <Phone aria-hidden />
                      {contact.phone}
                    </span>
                  ) : null}
                  {contact.email ? (
                    <span>
                      <Mail aria-hidden />
                      {contact.email}
                    </span>
                  ) : null}
                  {contact.address ? (
                    <span>
                      <MapPin aria-hidden />
                      {contact.address}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </form>
  );
}
