'use client';

import Link from 'next/link';
import { PanelsTopLeft, Plus, Sun } from 'lucide-react';
import { deleteCourse } from '@/lib/admin/actions';
import DeleteIconButton from '@/components/admin/DeleteIconButton';
import { getIcon } from '@/lib/content/icons';
import type { AgeGroupEntry, CourseEntry } from '@/lib/content/types';

// The courses, grouped by age group. A course opens in the course editor
// (/admin/courses/<slug>). An age group shown as one page starts its row with
// that page, which opens in the station page editor.

function StationPageSquare({ group, accentColor }: { group: AgeGroupEntry; accentColor: string }) {
  const name = group.stage.en.split('·')[0].trim() || group.label.en;
  return (
    <Link
      href={`/admin/courses/station/${encodeURIComponent(group.slug)}`}
      className="flex aspect-square w-full flex-col items-center justify-center gap-2.5 rounded-2xl border border-t-4 border-ink/10 p-4 pt-6 text-center shadow-soft transition hover:-translate-y-1 hover:shadow-lg"
      style={{ borderTopColor: accentColor, backgroundColor: `${group.color}14` }}
    >
      <span
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white"
        style={{ backgroundColor: group.color }}
      >
        <PanelsTopLeft className="h-6 w-6" />
      </span>
      <span className="text-sm font-semibold leading-snug text-ink">{name} page</span>
      <span className="text-xs leading-snug text-stone">Heading, coach video and the texts around the courses</span>
    </Link>
  );
}

function CourseSquare({
  course,
  accentColor,
}: {
  course: CourseEntry;
  accentColor: string;
}) {
  const Icon = getIcon(course.icon);

  return (
    <div className="relative">
      <Link
        href={`/admin/courses/${encodeURIComponent(course.slug)}`}
        className="flex aspect-square w-full flex-col items-center justify-center gap-2.5 rounded-2xl border border-t-4 border-ink/10 bg-white p-4 pt-6 text-center shadow-soft transition hover:-translate-y-1 hover:shadow-lg"
        style={{ borderTopColor: accentColor }}
      >
        <span
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${course.color}1f`, color: course.color }}
        >
          <Icon className="h-6 w-6" />
        </span>
        <span className="line-clamp-3 break-words text-sm font-semibold leading-snug text-ink">{course.title.en || 'Untitled course'}</span>
      </Link>
      <div className="absolute right-2 top-2">
        <DeleteIconButton action={deleteCourse.bind(null, course.slug)} />
      </div>
    </div>
  );
}

export default function CoursesManager({
  groupedCourses,
  summerCourses,
}: {
  groupedCourses: { group: AgeGroupEntry; color: string; courses: CourseEntry[] }[];
  summerCourses: { group: AgeGroupEntry; courses: CourseEntry[] }[];
}) {
  return (
    <div className="mt-8 space-y-10">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
        <Link
          href="/admin/courses/new"
          className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/20 text-sm font-semibold text-stone transition hover:border-accent/50 hover:text-accent"
        >
          <Plus className="h-6 w-6" />
          New course
        </Link>
        <Link
          href="/admin/courses/new?summer=1"
          className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-amber-300 text-sm font-semibold text-amber-700 transition hover:border-amber-500"
        >
          <Sun className="h-6 w-6" />
          New summer course
        </Link>
      </div>

      {groupedCourses.map(({ group, color, courses }) => {
        if (courses.length === 0 && !group.singlePage) return null;
        return (
          <div key={group.slug}>
            <h2
              className="mb-3 inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-ink"
              style={{ backgroundColor: `${color}40` }}
            >
              {group.label.en}
              {group.singlePage ? <span className="ml-2 font-semibold normal-case tracking-normal text-stone">· one page</span> : null}
            </h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
              {group.singlePage ? <StationPageSquare group={group} accentColor={color} /> : null}
              {courses.map((course) => (
                <CourseSquare key={course.slug} course={course} accentColor={color} />
              ))}
            </div>
          </div>
        );
      })}

      {summerCourses.map(({ group, courses }) => (
        <div key={`summer-${group.slug}`}>
          <h2 className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-amber-800">
            <Sun className="h-3.5 w-3.5" />
            Summer school · {group.label.en}
          </h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
            {courses.map((course) => (
              <CourseSquare key={course.slug} course={course} accentColor="#f59e0b" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
