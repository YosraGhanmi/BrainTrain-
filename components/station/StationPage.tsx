import Image from 'next/image';
import { ArrowLeft, ArrowRight, Mail, MapPin, Phone } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { WhatsAppIcon } from '@/components/courses/HeroAgeParts';
import SectionWave from '@/components/SectionWave';
import { CourseArt } from '@/components/illustrations/CourseIllustration';
import HeroLead from './HeroLead';
import CoachVideo from '@/components/station/CoachVideo';
import CourseExplorer, { type ExplorerCourse } from '@/components/station/CourseExplorer';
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

// A heading whose *starred* words show in the age group's colour
function Accented({ text }: { text: string }) {
  return (
    <>
      {text.split(/\*(.+?)\*/).map((part, i) => (i % 2 === 1 ? <em key={i}>{part}</em> : part))}
    </>
  );
}

// An age group shown as one page: its courses as tabs, with the coach video,
// technology tags and a call to book a free trial class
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
  const { classFormat, contact, coursesStory, stationPage } = content;

  const engineer = group.slug === '10-13';
  const shortTrial = group.slug === '4-5';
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
      tagline: text(c.tagline),
      description: text(c.description),
      technologies: (c.technologies ?? []).map(text).filter(Boolean),
      skills: c.skills.map(text).filter(Boolean),
      facts: [
        { value: sessionHours, label: t('perSession') },
        { value: String(classFormat.maxGroupSize), label: t('kidsMax') },
        { value: c.slug === 'entrepreneuriat-6-9' && group.slug === '6-9' ? '8–9' : ages, label: t('yearsOld') },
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
    <div className={`${styles.page} ${stationFont.variable} ${engineer ? styles.engineer : ''}`} style={{ '--station': group.color } as React.CSSProperties}>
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
              {text(group.page.intro) ? (
                <HeroLead
                  text={text(group.page.intro)}
                  expandable={engineer}
                  more={t('readMore')}
                  less={t('readLess')}
                />
              ) : null}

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
                  title={engineer ? '' : text(group.page.videoTitle)}
                  subtitle={engineer ? '' : text(group.page.videoSubtitle)}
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
              <h2 id="courses-heading">{fill(stationPage.coursesHeading)}</h2>
              {fill(stationPage.coursesIntro) ? <p>{fill(stationPage.coursesIntro)}</p> : null}
            </div>
            <CourseExplorer
              courses={explorer}
              tabsLabel={t('coursesTabs', { station: station || label })}
              technologiesLabel={t('technologies')}
              skillsLabel={t('skills')}
            />
          </div>
        </section>
      ) : null}

      <section className="mt-14 lg:mt-20" aria-labelledby="cta-heading">
        <SectionWave fill="#fff" inFlow />
        <div className="bg-white pb-16 pt-10 lg:pb-24 lg:pt-16">
          <div className={`${styles.wrap} ${styles.ctaBand}`}>
            <div>
              <h2 id="cta-heading"><Accented text={fill(stationPage.ctaHeading)} /></h2>
              <p className={styles.ctaText}>
                {fill(stationPage.ctaText).replace('{duration}', t(shortTrial ? 'shortTrialDuration' : 'trialDuration'))}
              </p>
              <div className={styles.ctaButtons}>
                {trialHref && (
                  <a className={styles.ctaButton} href={trialHref} target="_blank" rel="noopener noreferrer">
                    <WhatsAppIcon />
                    {t('bookTrial')}
                  </a>
                )}
                {levelHref && (
                  <a className={styles.levelLink} href={levelHref} target="_blank" rel="noopener noreferrer">
                    <span>{t('alreadyExperienced')} <strong>{t('bookLevelTest')}</strong></span>
                    <ArrowRight aria-hidden strokeWidth={2.4} />
                  </a>
                )}
              </div>
            </div>
            <ol className={styles.ctaSteps}>
              {[
                [t('trialMessage'), t('trialMessageText')],
                [t('trialDay'), t('trialDayText')],
                [t('trialJoin'), t(shortTrial ? 'shortTrialJoinText' : 'trialJoinText')],
              ].map(([title, description], index) => (
                <li key={title}>
                  <b aria-hidden>{index + 1}</b>
                  <div>
                    <strong>{title}</strong>
                    <span>{description}</span>
                  </div>
                </li>
              ))}
            </ol>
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
