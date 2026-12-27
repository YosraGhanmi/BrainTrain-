import { createHash } from 'node:crypto';
import { notFound } from 'next/navigation';
import CourseEditor from '@/components/admin/course-editor/CourseEditor';
import { requireAdminOnly } from '@/lib/admin/guard';
import { readContent } from '@/lib/content/store';
import { listDbPricingRules } from '@/lib/db/pricing';
import { courseOverrides, newCourse } from '@/lib/course-editor';

export const dynamic = 'force-dynamic';

// One course in the course editor: /admin/courses/<slug>, or
// /admin/courses/new (?summer=1 for a summer school course)
export default async function AdminCourseEditorPage(props: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ summer?: string; ageGroup?: string }>;
}) {
  const [{ slug }, searchParams] = await Promise.all([props.params, props.searchParams]);
  await requireAdminOnly();
  const { courses, ageGroups, classFormat } = await readContent();

  const isNew = slug === 'new';
  const course = isNew
    ? newCourse(ageGroups, searchParams.summer === '1', searchParams.ageGroup)
    : courses.find((c) => c.slug === slug);
  if (!course) notFound();

  const override = isNew ? undefined : courseOverrides(await listDbPricingRules())[slug];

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
      standardSessionHours={classFormat.sessionHours}
    />
  );
}
