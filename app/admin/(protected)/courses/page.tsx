import { readContent } from '@/lib/content/store';
import CoursesManager from '@/components/admin/CoursesManager';
import { requireAdminOnly } from '@/lib/admin/guard';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

// One pastel per age group, cycling if there are ever more than four.
const AGE_GROUP_PASTELS = ['#a78bfa', '#fdba74', '#7dd3fc', '#86efac', '#f9a8d4', '#fcd34d'];

export default async function AdminCoursesPage(props: { searchParams: Promise<{ edit?: string; new?: string }> }) {
  const searchParams = await props.searchParams;
  await requireAdminOnly();
  // Older links opened a course in a pop-up on this page
  if (searchParams.new === 'summer') redirect('/admin/courses/new?summer=1');
  if (searchParams.edit) redirect(`/admin/courses/${encodeURIComponent(searchParams.edit)}`);
  const { courses, ageGroups } = (await readContent());

  const groupedCourses = ageGroups.map((group, i) => ({
    group,
    color: AGE_GROUP_PASTELS[i % AGE_GROUP_PASTELS.length],
    courses: courses.filter((c) => c.ageGroupSlug === group.slug && !c.summer),
  }));
  const summerCourses = ageGroups
    .map((group) => ({ group, courses: courses.filter((c) => c.ageGroupSlug === group.slug && c.summer) }))
    .filter((g) => g.courses.length > 0);

  return (
    <div>
      <h1 className="text-center font-display text-4xl font-semibold text-ink">Courses</h1>
      <CoursesManager
        groupedCourses={groupedCourses}
        summerCourses={summerCourses}
      />
    </div>
  );
}
