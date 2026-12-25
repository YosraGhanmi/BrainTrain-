import Image from 'next/image';
import { ArrowLeft, ArrowRight, Mail, MapPin, Phone } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { WhatsAppIcon } from '@/components/courses/HeroAgeParts';
import { CourseArt } from '@/components/illustrations/CourseIllustration';
import CoachVideo from '@/components/station/CoachVideo';
import CourseExplorer, { type ExplorerCourse } from '@/components/station/CourseExplorer';
import CtaSpheres from '@/components/station/CtaSpheres';
import LiquidCarveButton from '@/components/station/LiquidCarveButton';
import { coursePalette } from '@/lib/color';
import { fillAge, whatsappMessageHref } from '@/lib/contact/whatsapp';
import { getIcon } from '@/lib/content/icons';
import { ageSpan, courseKey, formatHours as hours, sessionLengthSpan, splitStage } from '@/lib/content/station';
import type { AgeGroupEntry, CourseEntry, LocalizedString, SiteContent } from '@/lib/content/types';
import { courseRegisterHref } from '@/lib/preinscription/course-link';
import type { AppLocale } from '@/i18n/routing';
import { stationFont } from './font';
import styles from './station.module.css';

// "Dream up a robot... *then bring it to life.*": the starred part apart
function splitTagline(tagline: string): ExplorerCourse['tagline'] {
  const match = /^(.*?)\*(.+?)\*(.*)$/s.exec(tagline);
  return match ? { before: match[1], accent: match[2], after: match[3] } : { before: tagline, accent: '', after: '' };
}

// A heading whose *starred* words show in the age group's colour
function Accented({ text }: { text: string }) {
  return (
    <>
      {text.split(/\*(.+?)\*/).map((part, i) => (i % 2 === 1 ? <em key={i}>{part}</em> : part))}
    </>
  );
}

// An age group shown as one page: its courses as tabs, with the coach video,
// the payment options and a call to book a free trial class
export default async function StationPage({
  group,
  courses,
  content,
  routeToForm,
  locale,
}: {
  group: AgeGroupEntry;
  courses: CourseEntry[];
  content: SiteContent;
  routeToForm: boolean;
  locale: AppLocale;
}) {
  const t = await getTranslations({ locale, namespace: 'station' });
  const text = (value: LocalizedString) => value[locale] || value.en;
  const { classFormat, contact, coursesStory, stationPage, familyDiscountPercent } = content;

  const label = text(group.label);
  const stage = text(group.stage);
  const { station } = splitStage(stage);
  const ages = ageSpan(group.minAge, group.maxAge, label);
  const fill = (value: LocalizedString) =>
    text(value)
      .replace(/\{station\}/g, station || label)
      .replace(/\{count\}/g, String(courses.length));

  const trialHref = whatsappMessageHref(contact.whatsapp, fillAge(text(coursesStory.trialMessage), label));
  const levelHref = whatsappMessageHref(contact.whatsapp, fillAge(text(coursesStory.levelTestMessage), label));

  // One video for the whole page: the one uploaded for it, else the first
  // course with an uploaded one
  const pageVideo = group.page.videoFile
    ? { videoFile: group.page.videoFile, videoPoster: group.page.videoPoster }
    : courses.find((c) => c.videoFile);

  const explorer: ExplorerCourse[] = courses.map((c) => {
    const name = text(c.title);
    const sessionHours = hours(c.sessionHours ?? classFormat.sessionHours);
    return {
      key: courseKey(c.slug, group.slug),
      slug: c.slug,
      name,
      meta: t('sessionsMeta', { count: c.sessions, hours: sessionHours }),
      tagline: splitTagline(text(c.tagline)),
      description: text(c.description),
      outcome: text(c.outcome),
      skills: c.skills.map(text).filter(Boolean),
      facts: [
        { value: String(c.sessions), label: t('sessions') },
        { value: sessionHours, label: t('perSession') },
        { value: String(classFormat.maxGroupSize), label: t('kidsMax') },
        { value: ages, label: t('yearsOld') },
      ],
      enrollHref: courseRegisterHref(routeToForm, c.slug, `/courses/${group.slug}`),
      enrollLabel: t('enroll'),
      enrollAria: t('enrollIn', { course: name }),
      palette: coursePalette(c.color),
      art: <CourseArt icon={getIcon(c.icon)} color={c.color} />,
    };
  });

  const trialButton = trialHref ? (
    <LiquidCarveButton className={styles.trial} href={trialHref}>
      <WhatsAppIcon />
      {t('bookTrial')}
    </LiquidCarveButton>
  ) : null;

  const sessionSpan = sessionLengthSpan(
    courses.map((c) => c.sessionHours ?? classFormat.sessionHours),
    classFormat.sessionHours,
  );
  const street = [contact.address.street, contact.address.city].filter(Boolean).join(', ');

  return (
    <div className={`${styles.page} ${stationFont.variable}`} style={{ '--station': group.color } as React.CSSProperties}>
      {/* Hero: the age group, its key facts and the coach's video */}
      <section className={styles.hero}>
        <div className={styles.wrap}>
          <Link className={styles.back} href={`/courses?age=${group.slug}#choisir`}>
            <ArrowLeft aria-hidden strokeWidth={2.2} />
            {t('allAgeGroups')}
          </Link>
          <div className={`${styles.heroGrid} ${pageVideo?.videoFile ? '' : styles.heroGridPhoto}`}>
            <div>
              <h1>
                <Accented text={text(group.page.heading) || label} />
              </h1>
              {text(group.page.intro) ? <p className={styles.lead}>{text(group.page.intro)}</p> : null}

              <dl className={styles.stats} aria-label={t('keyFacts')}>
                <div>
                  <dt>{t('perSession')}</dt>
                  <dd data-long={sessionSpan.length > 5 || undefined}>{sessionSpan}</dd>
                </div>
                <div>
                  <dt>{t('kidsMax')}</dt>
                  <dd>{classFormat.maxGroupSize}</dd>
                </div>
                <div>
                  <dt>{t('disciplines')}</dt>
                  <dd>{courses.length}</dd>
                </div>
                <div>
                  <dt>{t('yearsOld')}</dt>
                  <dd>{ages}</dd>
                </div>
              </dl>

              <div className={styles.actions}>
                {trialButton}
                {levelHref ? (
                  <a className={styles.levelLink} href={levelHref} target="_blank" rel="noopener noreferrer">
                    {t('alreadyExperienced')} <strong>{t('bookLevelTest')}</strong>
                    <ArrowRight aria-hidden strokeWidth={2.4} />
                  </a>
                ) : null}
              </div>
            </div>

            <div className={styles.videoCol}>
              {pageVideo?.videoFile ? (
                <CoachVideo
                  src={pageVideo.videoFile}
                  poster={pageVideo.videoPoster ?? ''}
                  title={text(group.page.videoTitle)}
                  subtitle={text(group.page.videoSubtitle)}
                  playLabel={t('playVideo')}
                />
              ) : group.image ? (
                // No video yet: the photo, wide and whole (its own proportions)
                <div className={styles.photoStage}>
                  <Image
                    src={group.image}
                    alt=""
                    width={0}
                    height={0}
                    sizes="(max-width: 960px) 100vw, 580px"
                    className={styles.photo}
                    priority
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* The courses, as tabs */}
      {explorer.length ? (
        <section id="courses" className={styles.courses} aria-labelledby="courses-heading">
          <div className={styles.wrap}>
            <div className={`${styles.coursesHead} ${styles.reveal}`}>
              {fill(stationPage.coursesEyebrow) ? <p className={styles.eyebrow}>{fill(stationPage.coursesEyebrow)}</p> : null}
              <h2 id="courses-heading">{fill(stationPage.coursesHeading)}</h2>
              {fill(stationPage.coursesIntro) ? <p>{fill(stationPage.coursesIntro)}</p> : null}
            </div>
            <CourseExplorer
              courses={explorer}
              tabsLabel={t('coursesTabs', { station: station || label })}
              stationLabel={stage}
              outcomeLabel={t('outcome')}
              skillsLabel={t('skills')}
            />
          </div>
        </section>
      ) : null}

      {/* Payment options; no prices, since none are published */}
      <section className={styles.pay} aria-labelledby="pay-heading">
        <div className={styles.wrap}>
          <div className={`${styles.payHead} ${styles.reveal}`}>
            {fill(stationPage.payEyebrow) ? (
              <p className={`${styles.eyebrow} ${styles.eyebrowCenter}`} style={{ color: 'var(--muted)' }}>
                {fill(stationPage.payEyebrow)}
              </p>
            ) : null}
            <h2 id="pay-heading">{fill(stationPage.payHeading)}</h2>
            {fill(stationPage.payIntro) ? <p>{fill(stationPage.payIntro)}</p> : null}
          </div>
          <div className={`${styles.payGrid} ${styles.reveal}`}>
            {stationPage.payPlans.map((plan, i) =>
              text(plan.title) ? (
                <div key={i} className={styles.payCard}>
                  <div className={styles.payTop}>
                    {/* Monthly: six dots; per term: three bars; the year: one */}
                    <span aria-hidden className={`${styles.rhythm} ${[styles.rhythm1, styles.rhythm2, styles.rhythm3][i] ?? ''}`}>
                      {Array.from({ length: [6, 3, 1][i] ?? 1 }, (_, n) => (
                        <i key={n} />
                      ))}
                    </span>
                  </div>
                  <h3>{text(plan.title)}</h3>
                  {text(plan.text) ? <p>{text(plan.text)}</p> : null}
                </div>
              ) : null,
            )}
          </div>
          {familyDiscountPercent > 0 && text(stationPage.siblingNote) ? (
            <div className={`${styles.sibling} ${styles.reveal}`}>
              <span className={styles.siblingBadge}>-{familyDiscountPercent}%</span>
              <span>{text(stationPage.siblingNote)}</span>
            </div>
          ) : null}
        </div>
      </section>

      {/* Last call to action */}
      <section className={styles.cta} aria-labelledby="cta-heading">
        <div className={styles.wrap}>
          <div className={`${styles.ctaBand} ${styles.reveal}`}>
            {/* Glossy spheres, one lit in the age group colour */}
            <CtaSpheres />
            <div className={styles.ctaContent}>
              {stage ? <p className={styles.ctaEyebrow}>{stage}</p> : null}
              <h2 id="cta-heading">{fill(stationPage.ctaHeading)}</h2>
              {fill(stationPage.ctaText) ? <p className={styles.ctaText}>{fill(stationPage.ctaText)}</p> : null}
              <div className={styles.ctaButtons}>
                {trialButton}
                {levelHref ? (
                  <a className={styles.levelLink} href={levelHref} target="_blank" rel="noopener noreferrer">
                    <strong>{t('bookLevelTest')}</strong>
                    <ArrowRight aria-hidden strokeWidth={2.4} />
                  </a>
                ) : null}
              </div>
            </div>
            <div className={styles.contact}>
              {contact.phone.value ? (
                <a href={contact.phone.href}>
                  <Phone aria-hidden />
                  {contact.phone.value}
                </a>
              ) : null}
              {contact.email.value ? (
                <a href={contact.email.href}>
                  <Mail aria-hidden />
                  {contact.email.value}
                </a>
              ) : null}
              {street ? (
                <span>
                  <MapPin aria-hidden />
                  {street}
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
