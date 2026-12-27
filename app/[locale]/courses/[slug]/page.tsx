import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import {
  ArrowLeft,
  Send,
  Star,
  Sparkles,
  Circle,
  Puzzle,
  Feather,
  MoonStar,
  Heart,
  Code2,
  X,
  Pin,
  Ghost,
  TreePine,
  Mic,
  Dices,
  Scissors,
  Droplet,
  Leaf,
  CheckCircle2,
  type LucideIcon,
} from 'lucide-react';
import Navbar from '@/components/navbar/Navbar';
import Footer from '@/components/footer/Footer';
import CourseCard from '@/components/course/CourseCard';
import { Link } from '@/i18n/navigation';
import { courseRegisterHref } from '@/lib/preinscription/course-link';
import { getDbPreinscriptionSetting } from '@/lib/db/preinscriptions';
import { getAgeGroup, getCoursesForAgeGroup } from '@/lib/coursesData';
import StationPage from '@/components/station/StationPage';
import { readContent } from '@/lib/content/store';
import type { AgeGroupEntry, CourseEntry, SiteContent } from '@/lib/content/types';
import type { AppLocale } from '@/i18n/routing';
import { jsonLdScript } from '@/lib/json-ld';
import { ageSpan, stationCourses } from '@/lib/content/station';
import { absoluteUrl, localeAlternates, SITE_NAME, SITE_URL } from '@/lib/seo';

// An age group shown as one page (Station 3 · Engineer): its school-year
// courses, summer ones left out, as they keep their own pages
function stationOf(content: SiteContent, slug: string): { group: AgeGroupEntry; courses: CourseEntry[] } | null {
  const group = content.ageGroups.find((g) => g.slug === slug);
  if (!group?.singlePage) return null;
  return { group, courses: stationCourses(content.courses, slug) };
}

export const revalidate = 300;

// Rendered on first visit, then cached: see generateStaticParams in
// app/[locale]/layout.tsx
export function generateStaticParams() {
  return [];
}

export async function generateMetadata(props: { params: Promise<{ slug: string; locale: AppLocale }> }): Promise<Metadata> {
  const params = await props.params;
  const group = await getAgeGroup(params.slug, params.locale);
  if (!group) return { title: params.locale === 'fr' ? 'Cours | Braintrain Academy' : 'Courses | Braintrain Academy' };

  const station = stationOf(await readContent(), params.slug);
  const stationIntro = station ? station.group.page.intro[params.locale] || station.group.page.intro.en : '';
  const engineer = station?.group.slug === '10-13';
  const create = station?.group.slug === '6-9';
  const title = engineer
    ? params.locale === 'fr'
      ? 'Robotique, programmation et design 3D de 10 à 14 ans | Braintrain Sousse'
      : 'Robotics, Coding & 3D Design for Ages 10–14 | Braintrain Sousse'
    : station && group.stage
      ? `${group.stage} (${group.label.replace(/(\d)\s*-\s*(\d)/, '$1–$2')}) | Braintrain Academy`
      : params.locale === 'fr' ? `Cours ${group.label} | Braintrain Academy` : `${group.label} Courses | Braintrain Academy`;
  const description = engineer
    ? params.locale === 'fr'
      ? 'Cours pratiques de robotique, programmation, électronique, design 3D et entrepreneuriat pour les 10–14 ans à Sousse. Réservez un essai gratuit.'
      : 'Hands-on robotics, programming, electronics, 3D design and entrepreneurship courses for ages 10–14 in Sousse. Book a free trial.'
    : create
      ? params.locale === 'fr'
        ? 'Cours de robotique, programmation et entrepreneuriat pour les 6–9 ans à Sousse. Réservez un essai gratuit.'
        : 'Robotics, programming and entrepreneurship courses for ages 6–9 in Sousse. Book a free trial.'
      : stationIntro || group.description;
  const path = `/courses/${params.slug}`;
  const url = absoluteUrl(params.locale, path);

  return {
    title,
    description,
    alternates: { canonical: url, languages: localeAlternates(path) },
    openGraph: { title, description: engineer || create ? description : group.description, url, type: 'website' },
  };
}

function CourseListSchema({ group, courses, locale }: { group: AgeGroupEntry; courses: CourseEntry[]; locale: AppLocale }) {
  const ages = ageSpan(group.minAge, group.maxAge, group.label[locale]);
  const suffix = locale === 'fr' ? `${ages} ans` : `ages ${ages}`;
  const url = absoluteUrl(locale, `/courses/${group.slug}`);
  const data = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${locale === 'fr' ? 'Cours de la Station 3' : 'Station 3 courses'} (${suffix})`,
    itemListElement: courses.map((course, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Course',
        name: `${course.title[locale] || course.title.en} (${suffix})`,
        description: course.description[locale] || course.description.en,
        provider: { '@type': 'Organization', name: SITE_NAME, sameAs: SITE_URL },
        url,
      },
    })),
  };
  return (
    <script
      id="courses-jsonld"
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLdScript(data) }}
    />
  );
}

const decorativeIcons: { icon: LucideIcon; top: string; left: string; size: number; rotate: number }[] = [
  { icon: Send, top: '3%', left: '6%', size: 26, rotate: -20 },
  { icon: Circle, top: '6%', left: '18%', size: 12, rotate: 0 },
  { icon: Code2, top: '5%', left: '32%', size: 24, rotate: 0 },
  { icon: CheckCircle2, top: '4%', left: '46%', size: 22, rotate: 0 },
  { icon: TreePine, top: '7%', left: '60%', size: 24, rotate: 8 },
  { icon: Star, top: '4%', left: '80%', size: 18, rotate: -8 },
  { icon: MoonStar, top: '8%', left: '92%', size: 26, rotate: 10 },
  { icon: Sparkles, top: '20%', left: '96%', size: 20, rotate: 0 },

  { icon: Puzzle, top: '30%', left: '3%', size: 26, rotate: -10 },
  { icon: Mic, top: '38%', left: '10%', size: 22, rotate: -6 },
  { icon: Heart, top: '55%', left: '2%', size: 20, rotate: 8 },
  { icon: Dices, top: '68%', left: '9%', size: 24, rotate: -8 },
  { icon: Feather, top: '82%', left: '5%', size: 22, rotate: 12 },
  { icon: TreePine, top: '92%', left: '14%', size: 22, rotate: -10 },

  { icon: X, top: '18%', left: '90%', size: 20, rotate: 6 },
  { icon: Ghost, top: '34%', left: '95%', size: 24, rotate: -6 },
  { icon: Circle, top: '48%', left: '98%', size: 14, rotate: 0 },
  { icon: Star, top: '62%', left: '97%', size: 18, rotate: -6 },
  { icon: Scissors, top: '74%', left: '92%', size: 20, rotate: 10 },
  { icon: Droplet, top: '88%', left: '96%', size: 18, rotate: -8 },

  { icon: Pin, top: '45%', left: '48%', size: 20, rotate: 12 },
  { icon: Leaf, top: '95%', left: '55%', size: 22, rotate: -10 },
];

export default async function AgeGroupCoursesPage(props: { params: Promise<{ slug: string; locale: AppLocale }> }) {
  const params = await props.params;
  const group = await getAgeGroup(params.slug, params.locale);
  if (!group) notFound();

  const content = await readContent();
  const station = stationOf(content, group.slug);
  if (station) {
    const engineer = group.slug === '10-13';
    return (
      <div className="flex min-h-screen flex-col text-ink">
        <Navbar />
        <main className="flex-1">
          {engineer && <CourseListSchema {...station} locale={params.locale} />}
          <StationPage
            group={station.group}
            courses={station.courses}
            content={content}
            routeToForm={await getDbPreinscriptionSetting()}
            locale={params.locale}
          />
        </main>
        <Footer />
      </div>
    );
  }

  const [groupCourses, routeToForm] = await Promise.all([
    getCoursesForAgeGroup(group, params.locale),
    getDbPreinscriptionSetting(),
  ]);
  const t = await getTranslations({ locale: params.locale, namespace: 'courses' });
  const tc = await getTranslations({ locale: params.locale, namespace: 'coursePage' });

  return (
    <div className="flex min-h-screen flex-col text-ink">
      <Navbar />

      <main className="relative flex-1 overflow-hidden bg-surface px-6 pb-24 pt-32 md:px-10 lg:px-16">
        <div className="pointer-events-none absolute inset-0">
          {decorativeIcons.map(({ icon: Icon, top, left, size, rotate }, i) => (
            <Icon
              key={i}
              className="absolute text-[#1f4fd1]/20"
              style={{ top, left, width: size, height: size, transform: `rotate(${rotate}deg)` }}
              strokeWidth={2}
            />
          ))}
        </div>

        <div className="relative mx-auto max-w-6xl">
          <Link
            href={`/courses?age=${group.slug}#choisir`}
            className="mb-8 inline-flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-stone transition hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" />
            {t('allAgeGroups')}
          </Link>

          {group.stage ? (
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-accent">{group.stage}</p>
          ) : null}
          <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
            {group.label}
          </h1>
          <p className="mt-3 max-w-xl text-stone">{group.description}</p>

          <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-2">
            {groupCourses.map(({ slug, title, category, summary, description, icon, color, image, summer }) => (
              <CourseCard
                key={slug}
                title={title}
                category={category}
                summary={summary || description}
                icon={icon}
                color={color}
                image={image}
                ageLabel={group.label}
                summerLabel={summer ? tc('summerBadge') : undefined}
                detailsHref={`/course/${slug}?age=${group.slug}`}
                detailsLabel={t('discoverProgram')}
                enrollHref={courseRegisterHref(routeToForm, slug, `/courses/${group.slug}`)}
                enrollLabel={t('enroll')}
              />
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
