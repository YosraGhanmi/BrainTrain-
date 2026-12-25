'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight } from 'lucide-react';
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
  outcomeLabel,
  skillsLabel,
}: {
  courses: ExplorerCourse[];
  tabsLabel: string;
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

  // When the tabs scroll sideways (tablets, phones): which ends have more
  // tabs past them, for the arrow buttons
  const [edges, setEdges] = useState({ start: false, end: false });
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const update = () => {
      const max = list.scrollWidth - list.clientWidth;
      setEdges({ start: list.scrollLeft > 4, end: list.scrollLeft < max - 4 });
    };
    update();
    list.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(list);
    return () => {
      list.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, []);

  const nudge = (direction: 1 | -1) => {
    const list = listRef.current;
    list?.scrollBy({
      left: direction * list.clientWidth * 0.7,
      behavior: 'smooth',
    });
  };

  // A mouse can drag the row too (touch scrolls it natively). A drag that
  // moved is not a click on the tab under it.
  const drag = useRef<{
    id: number;
    x: number;
    left: number;
    moved: boolean;
  } | null>(null);
  const dragged = useRef(false);
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const list = listRef.current;
    dragged.current = false;
    if (!list || e.pointerType !== 'mouse' || e.button !== 0 || list.scrollWidth <= list.clientWidth) return;
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      left: list.scrollLeft,
      moved: false,
    };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const list = listRef.current;
    const d = drag.current;
    if (!list || !d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 5) {
      d.moved = true;
      list.setPointerCapture(e.pointerId);
      list.dataset.dragging = '';
    }
    if (d.moved) list.scrollLeft = d.left - dx;
  };
  const endDrag = () => {
    if (drag.current?.moved) {
      dragged.current = true;
      delete listRef.current?.dataset.dragging;
    }
    drag.current = null;
  };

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
      <div className={`${styles.tabsWrap} ${styles.reveal}`}>
        <div
          ref={listRef}
          role="tablist"
          aria-label={tabsLabel}
          className={styles.tabs}
          style={{ '--tabs': courses.length } as React.CSSProperties}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClickCapture={(e) => {
            if (!dragged.current) return;
            dragged.current = false;
            e.preventDefault();
            e.stopPropagation();
          }}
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
        {/* Arrows for when the row scrolls: a pointer shortcut, the tab list
          itself already answers the arrow keys */}
        <button
          type="button"
          aria-hidden
          tabIndex={-1}
          className={`${styles.tabsNudge} ${styles.tabsPrev}`}
          data-show={edges.start || undefined}
          onClick={() => nudge(-1)}
        >
          <ChevronLeft strokeWidth={2.4} />
        </button>
        <button
          type="button"
          aria-hidden
          tabIndex={-1}
          className={`${styles.tabsNudge} ${styles.tabsNext}`}
          data-show={edges.end || undefined}
          onClick={() => nudge(1)}
        >
          <ChevronRight strokeWidth={2.4} />
        </button>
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
