'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import styles from './station.module.css';

export default function CourseTabs({ children, selectedIndex, tabsLabel }: {
  children: ReactNode;
  selectedIndex: number;
  tabsLabel?: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);

  // Reveal the active tab when selection or the available width changes.
  const [edges, setEdges] = useState({ start: false, end: false });
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const update = () => {
      const max = list.scrollWidth - list.clientWidth;
      setEdges({ start: list.scrollLeft > 4, end: list.scrollLeft < max - 4 });
    };
    const reveal = () => {
      const tab = list.children[selectedIndex] as HTMLElement | undefined;
      if (tab && list.scrollWidth > list.clientWidth) {
        const left = tab.offsetLeft;
        if (left < list.scrollLeft || left + tab.offsetWidth > list.scrollLeft + list.clientWidth) {
          const padding = parseFloat(getComputedStyle(list).scrollPaddingLeft);
          list.scrollTo({ left: left - padding, behavior: 'instant' });
        }
      }
      update();
    };
    list.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(reveal);
    observer.observe(list);
    const selected = list.children[selectedIndex];
    if (selected) observer.observe(selected);
    return () => {
      list.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [selectedIndex]);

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

  return (
    <div className={styles.tabsWrap}>
      <div
        ref={listRef}
        role={tabsLabel ? 'tablist' : undefined}
        aria-label={tabsLabel}
        className={styles.tabs}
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
        {children}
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
  );
}
