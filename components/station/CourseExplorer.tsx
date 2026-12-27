'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import CourseTabs from './CourseTabs';
import { CourseHeading, CoursePanel, CourseTabContent, paletteVars } from './CoursePanel';
import styles from './station.module.css';

export type ExplorerCourse = {
  // The course's slug without its age group ("robotique" for robotique-10-13),
  // used in ?course= and #course-<key>
  key: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  technologies: string[];
  skills: string[];
  facts: { value: string; label: string }[];
  enrollHref: string;
  enrollLabel: string;
  // The button's full name for screen readers: "Enroll in Robotics"
  enrollAria: string;
  palette: { accent: string; tint: string; tint2: string; border: string };
  art: ReactNode;
};

// "programmation", "programmation-10-13", or the hash "#course-programmation"
function keyFrom(value: string | null, courses: ExplorerCourse[]): string | null {
  if (!value) return null;
  const match = courses.find((c) => c.key === value || c.slug === value);
  return match ? match.key : null;
}

// The age group's courses as tabs, one large panel for the selected one. The
// tab list follows the ARIA tabs pattern: only the selected tab is in the Tab
// order, the arrow keys, Home and End move between tabs.
export default function CourseExplorer({
  courses,
  tabsLabel,
  technologiesLabel,
  skillsLabel,
}: {
  courses: ExplorerCourse[];
  tabsLabel: string;
  technologiesLabel: string;
  skillsLabel: string;
}) {
  const [selected, setSelected] = useState(courses[0]?.key ?? '');
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  // ?course= or #course-<key>, from a link or an old course page's redirect:
  // that course, and the courses section scrolled into view
  useEffect(() => {
    const fromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const hash = window.location.hash.startsWith('#course-') ? window.location.hash.slice('#course-'.length) : null;
      return keyFrom(hash, courses) ?? keyFrom(params.get('course'), courses);
    };
    const apply = () => {
      const key = fromUrl();
      if (!key) return;
      setSelected(key);
      document.getElementById('courses')?.scrollIntoView({ block: 'start' });
    };
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, [courses]);

  const choose = (index: number, focus = false) => {
    const course = courses[index];
    if (!course) return;
    setSelected(course.key);
    // In the address, so the link can be shared; replaceState neither scrolls
    // nor fires hashchange
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#course-${course.key}`);
    if (focus) tabRefs.current[index]?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const last = courses.length - 1;
    const next = { ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    choose(next > last ? 0 : next < 0 ? last : next, true);
  };

  return (
    <div className={`${styles.courseLayout} ${styles.reveal}`}>
      <CourseTabs tabsLabel={tabsLabel} selectedIndex={courses.findIndex((c) => c.key === selected)}>
        {courses.map((c, i) => {
          const isSelected = c.key === selected;
          return (
            <button
              key={c.key}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${c.key}`}
              aria-selected={isSelected}
              aria-controls={`panel-${c.key}`}
              tabIndex={isSelected ? 0 : -1}
              className={styles.tab}
              style={paletteVars(c.palette)}
              onClick={() => choose(i)}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              <CourseTabContent art={c.art} name={c.name} />
            </button>
          );
        })}
      </CourseTabs>
      {courses.map((c) => (
        <article
          key={c.key}
          role="tabpanel"
          id={`panel-${c.key}`}
          aria-labelledby={`tab-${c.key}`}
          hidden={c.key !== selected}
          tabIndex={0}
          className={styles.panel}
          style={paletteVars(c.palette)}
        >
          <CoursePanel
            heading={<CourseHeading text={c.tagline || c.name} />}
            description={c.description}
            technologies={c.technologies}
            technologiesLabel={technologiesLabel}
            skills={c.skills}
            skillsLabel={skillsLabel}
            facts={c.facts}
            enroll={
              <Link className={styles.enroll} href={c.enrollHref} aria-label={c.enrollAria}>
                {c.enrollLabel}
                <ArrowRight aria-hidden strokeWidth={2.4} />
              </Link>
            }
          />
        </article>
      ))}
    </div>
  );
}
