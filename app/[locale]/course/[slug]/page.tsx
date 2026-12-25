import { jsonLdScript } from '@/lib/json-ld';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getPathname } from '@/i18n/navigation';
import { courseKey } from '@/lib/content/station';
import Navbar from '@/components/navbar/Navbar';
import Footer from '@/components/footer/Footer';
import CourseDetail, { type CourseDetailData } from '@/components/course/CourseDetail';
import { courseRegisterHref } from '@/lib/preinscription/course-link';
import { getDbPreinscriptionSetting } from '@/lib/db/preinscriptions';
import { readContent } from '@/lib/content/store';
import { getAgeGroup, getCourse } from '@/lib/coursesData';
import { courseDetailLabels } from '@/lib/course-detail-labels';
import { parseYouTubeUrl } from '@/lib/youtube';
import { formatSummerDates } from '@/lib/content/summer';
import type { AppLocale } from '@/i18n/routing';
import { SITE_NAME, SITE_URL, absoluteUrl, localeAlternates } from '@/lib/seo';

// Reads ?age= (the age group the visitor came from) on every request
export const dynamic = 'force-dynamic';

export async function generateMetadata(props: { params: Promise<{ slug: string; locale: AppLocale }> }): Promise<Metadata> {
  const params = await props.params;
  const course = await getCourse(params.slug, params.locale);
  if (!course) return { title: `Course | ${SITE_NAME}` };

  const title = course.seoTitle || `${course.title} | ${SITE_NAME}`;
  const description = course.seoDescription || course.description;
  const path = `/course/${params.slug}`;
  const url = absoluteUrl(params.locale, path);

  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: localeAlternates(path),
    },
    openGraph: {
      title,
      description,
      url,
      type: 'website',
      ...(course.image ? { images: [course.image] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(course.image ? { images: [course.image] } : {}),
    },
  };
}

export default async function CourseDetailPage(
  props: {
    params: Promise<{ slug: string; locale: AppLocale }>;
    searchParams: Promise<{ age?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const course = await getCourse(params.slug, params.locale);
  if (!course) notFound();
  const content = await readContent();

  // A course of an age group shown as one page lives in that page's tabs now
  if (!course.summer && content.ageGroups.some((g) => g.slug === course.ageGroupSlug && g.singlePage)) {
    const path = getPathname({ locale: params.locale, href: `/courses/${course.ageGroupSlug}` });
    permanentRedirect(`${path}?course=${encodeURIComponent(courseKey(course.slug, course.ageGroupSlug))}#courses`);
  }

  // Arrived from a specific age group's course list — send "All courses" back
  // there instead of the top-level age-group picker.
  const backHref = searchParams.age ? `/courses/${searchParams.age}` : '/courses';
  const enrollHref = courseRegisterHref(
    await getDbPreinscriptionSetting(),
    course.slug,
    `/course/${params.slug}${searchParams.age ? `?age=${searchParams.age}` : ''}`
  );
  const { classFormat, familyDiscountPercent: schoolYearDiscount, summerSchool } = content;
  const familyDiscountPercent = course.summer ? summerSchool.familyDiscountPercent : schoolYearDiscount;
  const ageLabel = (await getAgeGroup(course.ageGroupSlug, params.locale))?.label ?? '';
  // An uploaded video, else a YouTube link, takes the bubble robot's place
  const youTube = course.videoFile ? null : parseYouTubeUrl(course.videoUrl ?? '');
  const detail: CourseDetailData = {
    title: course.title,
    tagline: course.tagline,
    description: course.description,
    outcome: course.outcome,
    skills: course.skills,
    tools: course.tools,
    highlights: course.highlights,
    summer: Boolean(course.summer),
    summerDates: course.summer ? formatSummerDates(summerSchool, params.locale) : '',
    sessions: course.sessions,
    sessionHours: course.sessionHours ?? classFormat.sessionHours,
    groupSize: classFormat.maxGroupSize,
    ageLabel,
    familyDiscountPercent,
    video: course.videoFile
      ? { kind: 'file', src: course.videoFile, poster: course.videoPoster ?? '', portrait: Boolean(course.videoPortrait) }
      : youTube
        ? { kind: 'youtube', id: youTube.id, short: youTube.short }
        : null,
  };
  const labels = await courseDetailLabels(params.locale);

  const courseJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: course.title,
    description: course.description,
    provider: {
      '@type': 'EducationalOrganization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      sameAs: SITE_URL,
    },
  };

  return (
    <div className="flex min-h-dvh flex-col bg-surface text-ink">
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: jsonLdScript(courseJsonLd) }}
      />
      <Navbar />
      <main className="relative flex-1 overflow-hidden px-6 pb-16 pt-28 md:px-10 lg:flex lg:min-h-dvh lg:items-center lg:px-16 lg:pb-4 lg:pt-[5.5rem] xl:pb-6 xl:pt-[5.5rem]">
        <div className="pointer-events-none absolute -right-40 top-10 h-[36rem] w-[36rem] rounded-full bg-[#e8efff]/70 blur-3xl" />

        <CourseDetail course={detail} labels={labels} backHref={backHref} enrollHref={enrollHref} />
      </main>
      <Footer />
    </div>
  );
}
