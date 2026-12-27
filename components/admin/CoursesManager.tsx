'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import CourseEditor from '@/components/admin/course-editor/CourseEditor';
import StationEditor from '@/components/admin/station-editor/StationEditor';
import { newCourse, type CourseOverride } from '@/lib/course-editor';
import { PanelsTopLeft, Plus, Sun } from 'lucide-react';
import { deleteCourse } from '@/lib/admin/actions';
import DeleteIconButton from '@/components/admin/DeleteIconButton';
import { getIcon } from '@/lib/content/icons';
import type { AgeGroupEntry, CourseEntry, StationPageContent } from '@/lib/content/types';

function StationPageSquare({ group, accentColor, open }: {
  group: AgeGroupEntry;
  accentColor: string;
  open: () => void;
}) {
  const name = group.stage.en.split('·')[0].trim() || group.label.en;
  return (
    <Link
      href={`/admin/courses/station/${encodeURIComponent(group.slug)}`}
      onNavigate={(event) => {
        event.preventDefault();
        open();
      }}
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
      <span className="text-xs leading-snug text-stone">Heading, introduction, coach video and shared text</span>
    </Link>
  );
}

function CourseSquare({
  course,
  accentColor,
  open,
}: {
  open: () => void;
  course: CourseEntry;
  accentColor: string;
}) {
  const Icon = getIcon(course.icon);

  return (
    <div className="relative">
      <Link
        href={`/admin/courses/${encodeURIComponent(course.slug)}`}
        onNavigate={(event) => {
          event.preventDefault();
          open();
        }}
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
        <DeleteIconButton
          action={deleteCourse.bind(null, course.slug)}
          confirmMessage={`Delete “${course.title.en || 'Untitled course'}”?`}
        />
      </div>
    </div>
  );
}

export default function CoursesManager({
  groupedCourses,
  stationPage,
  summerCourses,
  overrides,
  standardSessionHours,
}: {
  groupedCourses: { group: AgeGroupEntry; color: string; courses: CourseEntry[] }[];
  stationPage: StationPageContent;
  summerCourses: { group: AgeGroupEntry; courses: CourseEntry[] }[];
  overrides: Record<string, CourseOverride>;
  standardSessionHours: number;
}) {
  const [editor, setEditor] = useState<ReactNode>(null);
  const [saved, setSaved] = useState(false);
  const ageGroups = groupedCourses.map(({ group }) => group);

  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(false), 3000);
    return () => window.clearTimeout(timer);
  }, [saved]);

  const modal = {
    close: () => setEditor(null),
    saved: () => {
      setEditor(null);
      setSaved(true);
    },
  };

  function openCourse(course: CourseEntry) {
    setSaved(false);
    setEditor(
      <CourseEditor
        key={course.slug}
        course={course}
        isNew={!course.slug}
        ageGroups={ageGroups}
        override={overrides[course.slug]}
        standardSessionHours={standardSessionHours}
        modal={modal}
      />,
    );
  }

  function openStation(group: AgeGroupEntry) {
    setSaved(false);
    setEditor(<StationEditor group={group} texts={stationPage} modal={modal} />);
  }

  return (
    <>
      {editor}
      {saved && (
        <div role="status" className="fixed right-5 top-5 z-50 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-sm font-semibold text-emerald-700 shadow-lg">
          Saved successfully.
        </div>
      )}
      <div className="mt-8 space-y-10">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
          <Link
            href="/admin/courses/new"
            onNavigate={(event) => {
              event.preventDefault();
              openCourse(newCourse(ageGroups, false));
            }}
            className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/20 text-sm font-semibold text-stone transition hover:border-accent/50 hover:text-accent"
          >
            <Plus className="h-6 w-6" />
            New course
          </Link>
          <Link
            href="/admin/courses/new?summer=1"
            onNavigate={(event) => {
              event.preventDefault();
              openCourse(newCourse(ageGroups, true));
            }}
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
                {group.singlePage ? <StationPageSquare group={group} accentColor={color} open={() => openStation(group)} /> : null}
                {courses.map((course) => (
                  <CourseSquare key={course.slug} course={course} open={() => openCourse(course)} accentColor={color} />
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
                <CourseSquare key={course.slug} course={course} open={() => openCourse(course)} accentColor="#f59e0b" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
