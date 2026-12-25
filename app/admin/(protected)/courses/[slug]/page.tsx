import { createHash } from 'node:crypto';
import { notFound } from 'next/navigation';
import CourseEditor, { type CourseOverride } from '@/components/admin/course-editor/CourseEditor';
import { requireAdminOnly } from '@/lib/admin/guard';
import { readContent } from '@/lib/content/store';
import { formatSummerDates } from '@/lib/content/summer';
import { courseDetailLabels } from '@/lib/course-detail-labels';
import { listDbPricingRules } from '@/lib/db/pricing';
import type { CourseEntry } from '@/lib/content/types';

export const dynamic = 'force-dynamic';

// One course in the course editor: /admin/courses/<slug>, or
// /admin/courses/new (?summer=1 for a summer school course)
export default async function AdminCourseEditorPage(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ summer?: string; ageGroup?: string }>;
}) {
  const [{ slug }, searchParams] = await Promise.all([props.params, props.searchParams]);
  await requireAdminOnly();
  const { courses, ageGroups, classFormat, familyDiscountPercent, summerSchool } = await readContent();

  const isNew = slug === 'new';
  const course: CourseEntry | undefined = isNew
    ? {
        slug: '',
        title: { en: '', fr: '' },
        icon: 'Bot',
        color: '#3d7fff',
        description: { en: '', fr: '' },
        sessions: 0,
        price: 0,
        ageGroupSlug: ageGroups.find((g) => g.slug === searchParams.ageGroup)?.slug ?? ageGroups[0]?.slug ?? '',
        category: { en: '', fr: '' },
        summary: { en: '', fr: '' },
        tagline: { en: '', fr: '' },
        highlights: [],
        outcome: { en: '', fr: '' },
        skills: [],
        tools: [],
        seoTitle: { en: '', fr: '' },
        seoDescription: { en: '', fr: '' },
        summer: searchParams.summer === '1' || undefined,
      }
    : courses.find((c) => c.slug === slug);
  if (!course) notFound();

  let override: CourseOverride | undefined;
  if (!isNew) {
    for (const rule of await listDbPricingRules()) {
      if (rule.courseSlug !== course.slug) continue;
      override ??= { currency: rule.currency };
      override[rule.planType] = Number(rule.amount);
    }
  }

  // A school-year course of an age group shown as one page is one of its tabs
  const group = ageGroups.find((g) => g.slug === course.ageGroupSlug);
  const station =
    !isNew && !course.summer && group?.singlePage
      ? { name: group.stage.en.split('·')[0].trim() || group.label.en, href: `/admin/courses/station/${encodeURIComponent(group.slug)}` }
      : undefined;

  const [labelsEn, labelsFr] = await Promise.all([courseDetailLabels('en'), courseDetailLabels('fr')]);
  // The words the preview's own pieces read themselves (the discount tag)
  const [messagesEn, messagesFr] = await Promise.all([
    import('@/messages/en.json').then((m) => m.default),
    import('@/messages/fr.json').then((m) => m.default),
  ]);

  // A save reloads this page with the saved course: a new key starts the
  // editor over from it, with nothing left marked as unsaved
  const version = createHash('sha1')
    .update(JSON.stringify({ course, override }))
    .digest('hex');

  return (
    <CourseEditor
      key={version}
      course={course}
      isNew={isNew}
      ageGroups={ageGroups}
      override={override}
      labels={{ en: labelsEn, fr: labelsFr }}
      previewMessages={{ en: { pricing: messagesEn.pricing }, fr: { pricing: messagesFr.pricing } }}
      summerDates={{ en: formatSummerDates(summerSchool, 'en'), fr: formatSummerDates(summerSchool, 'fr') }}
      standardSessionHours={classFormat.sessionHours}
      groupSize={classFormat.maxGroupSize}
      familyDiscount={{ schoolYear: familyDiscountPercent, summer: summerSchool.familyDiscountPercent }}
      backHref={course.summer ? '/admin/summer-school' : station ? station.href : '/admin/courses'}
      station={station}
    />
  );
}
