'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import styles from './station.module.css';

export type ExplorerCourse = {
  // The course's slug without its age group ("robotique" for robotique-10-13),
  // used in ?course= and #course-<key>
  key: string;
  slug: string;
  name: string;
  meta: string;
  // The tagline split at its *stars*: the starred part shows in the colour
  tagline: { before: string; accent: string; after: string };
  description: string;
  outcome: string;
  skills: string[];
  facts: { value: string; label: string }[];
  enrollHref: string;
  enrollLabel: string;
  // The button's full name for screen readers: "Enroll in Robotics"
  enrollAria: string;
  palette: { accent: string; tint: string; tint2: string; border: string };
  art: ReactNode;
};

const colours = (p: ExplorerCourse['palette']) =>
  ({ '--cc': p.accent, '--ct': p.tint, '--ct2': p.tint2, '--cb': p.border }) as React.CSSProperties;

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
  stationLabel,
  outcomeLabel,
  skillsLabel,
}: {
  courses: ExplorerCourse[];
  tabsLabel: string;
  stationLabel: string;
  outcomeLabel: string;
  skillsLabel: string;
}) {
  const [selected, setSelected] = useState(courses[0]?.key ?? '');
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const listRef = useRef<HTMLDivElement>(null);

  // Keeps the selected tab in view in the scrolling row on phones, without
  // moving the page
  const revealTab = useCallback((index: number) => {
    const list = listRef.current;
    const tab = tabRefs.current[index];
    if (!list || !tab || list.scrollWidth <= list.clientWidth) return;
    const left = tab.offsetLeft - list.offsetLeft;
    if (left < list.scrollLeft || left + tab.offsetWidth > list.scrollLeft + list.clientWidth) {
      list.scrollTo({ left: left - 20, behavior: 'smooth' });
    }
  }, []);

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
      revealTab(courses.findIndex((c) => c.key === key));
      document.getElementById('courses')?.scrollIntoView({ block: 'start' });
    };
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, [courses, revealTab]);

  const choose = (index: number, focus = false) => {
    const course = courses[index];
    if (!course) return;
    setSelected(course.key);
    // In the address, so the link can be shared; replaceState neither scrolls
    // nor fires hashchange
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#course-${course.key}`);
    revealTab(index);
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
    <>
      <div
        ref={listRef}
        role="tablist"
        aria-label={tabsLabel}
        className={`${styles.tabs} ${styles.reveal}`}
        style={{ '--tabs': courses.length } as React.CSSProperties}
      >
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
              style={colours(c.palette)}
              onClick={() => choose(i)}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              <span className={styles.tabArt} aria-hidden>
                {c.art}
              </span>
              <span className={styles.tabName}>{c.name}</span>
              <span className={styles.tabMeta}>{c.meta}</span>
            </button>
          );
        })}
      </div>

      <div className={styles.reveal}>
        {courses.map((c) => (
          <article
            key={c.key}
            role="tabpanel"
            id={`panel-${c.key}`}
            aria-labelledby={`tab-${c.key}`}
            hidden={c.key !== selected}
            tabIndex={0}
            className={styles.panel}
            style={colours(c.palette)}
          >
            <div className={styles.panelText}>
              <div className={styles.panelIntro}>
                <p className={styles.kicker}>
                  <span aria-hidden className={styles.kickerDot} />
                  {c.name}
                  {stationLabel ? (
                    <>
                      <span aria-hidden className={styles.kickerSep}>
                        ·
                      </span>
                      <span className={styles.kickerSub}>{stationLabel}</span>
                    </>
                  ) : null}
                </p>
                {c.tagline.before || c.tagline.accent ? (
                  <h3 className={styles.tagline}>
                    {c.tagline.before}
                    {c.tagline.accent ? <em>{c.tagline.accent}</em> : null}
                    {c.tagline.after}
                  </h3>
                ) : (
                  <h3 className={styles.tagline}>{c.name}</h3>
                )}
                {c.description ? <p className={styles.desc}>{c.description}</p> : null}
              </div>
              {c.outcome || c.skills.length ? (
                <div className={styles.panelDetails}>
                  {c.outcome ? (
                    <div className={styles.outcome}>
                      <span className={styles.label}>{outcomeLabel}</span>
                      <p>{c.outcome}</p>
                    </div>
                  ) : null}
                  {c.skills.length ? (
                    <div className={styles.skills}>
                      <span className={styles.label}>{skillsLabel}</span>
                      <ul>
                        {c.skills.map((skill, i) => (
                          <li key={i}>
                            <span aria-hidden className={styles.check}>
                              <Check strokeWidth={3} />
                            </span>
                            <span>{skill}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className={styles.bottom}>
              <dl className={styles.facts}>
                {c.facts.map((f) => (
                  <div key={f.label}>
                    <dt>{f.label}</dt>
                    <dd>{f.value}</dd>
                  </div>
                ))}
              </dl>
              <Link className={styles.enroll} href={c.enrollHref} aria-label={c.enrollAria}>
                {c.enrollLabel}
                <ArrowRight aria-hidden strokeWidth={2.4} />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
