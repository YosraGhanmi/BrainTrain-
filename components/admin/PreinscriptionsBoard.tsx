'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BookOpen, Filter, Search, Snowflake, Sun, X } from 'lucide-react';

export type BoardKind = 'courses' | 'camps' | 'summer';

export type BoardRow = {
  id: string;
  kind: BoardKind;
  childFullName: string;
  childAge: number;
  institution: string;
  schoolSystem: string; // label, '' when not given
  parentFullName: string;
  parentPhone: string;
  parentPhone2: string;
  parentEmail: string;
  course: string; // '' when not given
  camp: string;
  week: string;
  createdAt: number; // ms
  submitted: string; // "03/12/2026"
};

const WIDGETS: { kind: BoardKind; label: string; hint: string; Icon: typeof BookOpen; from: string; to: string }[] = [
  { kind: 'courses', label: 'Courses', hint: 'School-year pre-registrations', Icon: BookOpen, from: '#4f46e5', to: '#818cf8' },
  { kind: 'camps', label: 'Holiday camps', hint: 'Requests from the camp page', Icon: Snowflake, from: '#0284c7', to: '#38bdf8' },
  { kind: 'summer', label: 'Summer school', hint: 'Summer course requests', Icon: Sun, from: '#ea580c', to: '#fbbf24' },
];

// Soft chip colours, picked from the text so the same course always gets the
// same colour
const CHIPS = [
  'bg-indigo-100 text-indigo-800',
  'bg-sky-100 text-sky-800',
  'bg-emerald-100 text-emerald-800',
  'bg-amber-100 text-amber-800',
  'bg-rose-100 text-rose-800',
  'bg-violet-100 text-violet-800',
  'bg-teal-100 text-teal-800',
  'bg-orange-100 text-orange-800',
];
function chip(value: string): string {
  let hash = 0;
  for (const ch of value) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return CHIPS[hash % CHIPS.length];
}

function Chip({ value }: { value: string }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${chip(value)}`}>{value}</span>;
}

type FilterKind = 'values' | 'text' | 'date';
type Column = {
  key: string;
  label: string;
  value: (row: BoardRow) => string;
  render: (row: BoardRow) => ReactNode;
  filter: FilterKind;
};

const DATE_RANGES = [
  { key: '1', label: 'Today', days: 1 },
  { key: '7', label: 'Last 7 days', days: 7 },
  { key: '30', label: 'Last 30 days', days: 30 },
];

const muted = (text: string) => <span className="text-stone">{text}</span>;

const COLUMNS: Record<string, Column> = {
  child: {
    key: 'child',
    label: 'Child',
    value: (r) => r.childFullName,
    render: (r) => <span className="font-semibold text-ink">{r.childFullName}</span>,
    filter: 'text',
  },
  course: {
    key: 'course',
    label: 'Course',
    value: (r) => r.course || 'Not specified',
    render: (r) => (r.course ? <Chip value={r.course} /> : muted('Not specified')),
    filter: 'values',
  },
  camp: {
    key: 'camp',
    label: 'Camp',
    value: (r) => r.camp,
    render: (r) => <span className="inline-block whitespace-nowrap rounded-full bg-sky-600 px-2.5 py-0.5 text-xs font-bold text-white">{r.camp}</span>,
    filter: 'values',
  },
  week: {
    key: 'week',
    label: 'Week',
    value: (r) => r.week,
    render: (r) => <span className="text-xs font-semibold text-ink">{r.week}</span>,
    filter: 'values',
  },
  age: {
    key: 'age',
    label: 'Age',
    value: (r) => String(r.childAge),
    render: (r) => (
      <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-slate-100 px-2 text-xs font-bold text-ink">{r.childAge}</span>
    ),
    filter: 'values',
  },
  institution: {
    key: 'institution',
    label: 'Institution',
    value: (r) => r.institution,
    render: (r) => <span className="text-stone">{r.institution}</span>,
    filter: 'values',
  },
  school: {
    key: 'school',
    label: 'School system',
    value: (r) => r.schoolSystem || 'Not specified',
    render: (r) => (r.schoolSystem ? <Chip value={r.schoolSystem} /> : muted('Not specified')),
    filter: 'values',
  },
  parent: {
    key: 'parent',
    label: 'Parent',
    value: (r) => r.parentFullName,
    render: (r) => <span className="text-ink">{r.parentFullName}</span>,
    filter: 'text',
  },
  contact: {
    key: 'contact',
    label: 'Contact',
    value: (r) => [r.parentPhone, r.parentPhone2, r.parentEmail].join(' '),
    render: (r) => (
      <span className="block text-stone">
        <a href={`tel:${r.parentPhone}`} className="block hover:text-ink">
          {r.parentPhone}
        </a>
        {r.parentPhone2 ? (
          <a href={`tel:${r.parentPhone2}`} className="block hover:text-ink">
            {r.parentPhone2}
          </a>
        ) : null}
        {r.parentEmail ? (
          <a href={`mailto:${r.parentEmail}`} className="block whitespace-nowrap text-accent hover:underline">
            {r.parentEmail}
          </a>
        ) : null}
      </span>
    ),
    filter: 'text',
  },
  submitted: {
    key: 'submitted',
    label: 'Submitted',
    value: (r) => r.submitted,
    render: (r) => <span className="whitespace-nowrap text-stone">{r.submitted}</span>,
    filter: 'date',
  },
};

const VIEW_COLUMNS: Record<BoardKind, string[]> = {
  courses: ['child', 'course', 'age', 'institution', 'school', 'parent', 'contact', 'submitted'],
  camps: ['child', 'camp', 'course', 'week', 'age', 'institution', 'parent', 'contact', 'submitted'],
  summer: ['child', 'course', 'age', 'institution', 'school', 'parent', 'contact', 'submitted'],
};

type Filters = { values: Record<string, string[]>; text: Record<string, string>; days: string };
const NO_FILTERS: Filters = { values: {}, text: {}, days: '' };

const DAY = 24 * 60 * 60 * 1000;

// The admin's pre-registration list: three coloured cards switch between the
// school-year courses, the holiday camps and the summer school; each column
// filters itself from its header
export default function PreinscriptionsBoard({ rows, initialKind }: { rows: BoardRow[]; initialKind: BoardKind }) {
  const [kind, setKind] = useState<BoardKind>(initialKind);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [open, setOpen] = useState<{ key: string; top: number; left: number } | null>(null);
  const [now] = useState(() => Date.now());
  const popRef = useRef<HTMLDivElement>(null);

  const ofKind = useMemo(() => rows.filter((r) => r.kind === kind), [rows, kind]);
  const columns = VIEW_COLUMNS[kind].map((key) => COLUMNS[key]);

  const shown = ofKind.filter((row) =>
    columns.every((col) => {
      if (col.filter === 'values') {
        const picked = filters.values[col.key];
        return !picked?.length || picked.includes(col.value(row));
      }
      if (col.filter === 'text') {
        const q = filters.text[col.key]?.trim().toLowerCase();
        return !q || col.value(row).toLowerCase().includes(q);
      }
      const range = DATE_RANGES.find((d) => d.key === filters.days);
      return !range || now - row.createdAt < range.days * DAY;
    }),
  );

  const active = (key: string) => {
    const col = COLUMNS[key];
    if (col.filter === 'values') return (filters.values[key]?.length ?? 0) > 0;
    if (col.filter === 'text') return Boolean(filters.text[key]?.trim());
    return Boolean(filters.days);
  };
  const anyActive = columns.some((c) => active(c.key));

  const switchKind = (next: BoardKind) => {
    setKind(next);
    setFilters(NO_FILTERS);
    setOpen(null);
    const url = new URL(window.location.href);
    url.searchParams.set('show', next);
    window.history.replaceState(null, '', url);
  };

  // The filter box sits on the page, not inside the table, so the table's
  // sideways scroll can't clip it
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      // Clicks and scrolling inside the box itself keep it open
      if (event.target instanceof Node && popRef.current?.contains(event.target)) return;
      setOpen(null);
    };
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(null);
    document.addEventListener('mousedown', close);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const openFilter = (key: string, button: HTMLElement) => {
    if (open?.key === key) return setOpen(null);
    const rect = button.getBoundingClientRect();
    setOpen({ key, top: rect.bottom + 6, left: Math.max(8, Math.min(rect.left, window.innerWidth - 288)) });
  };

  const openCol = open ? COLUMNS[open.key] : null;
  // The values a column can be filtered on, with how many rows have each
  const options = useMemo(() => {
    if (!openCol || openCol.filter !== 'values') return [];
    const counts = new Map<string, number>();
    for (const row of ofKind) counts.set(openCol.value(row), (counts.get(openCol.value(row)) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0], 'fr', { numeric: true }));
  }, [openCol, ofKind]);

  const toggleValue = (key: string, value: string) =>
    setFilters((f) => {
      const current = f.values[key] ?? [];
      const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
      return { ...f, values: { ...f.values, [key]: next } };
    });

  return (
    <div>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {WIDGETS.map(({ kind: k, label, hint, Icon, from, to }) => {
          const count = rows.filter((r) => r.kind === k).length;
          const recent = rows.filter((r) => r.kind === k && now - r.createdAt < 7 * DAY).length;
          const selected = kind === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => switchKind(k)}
              aria-pressed={selected}
              className={`relative overflow-hidden rounded-2xl p-5 text-left transition duration-200 ${
                selected
                  ? 'text-white shadow-[0_18px_40px_-18px_rgba(15,23,42,0.6)] ring-2 ring-white/60'
                  : 'border border-ink/10 bg-white text-ink shadow-soft hover:-translate-y-0.5'
              }`}
              style={selected ? { background: `linear-gradient(135deg, ${from}, ${to})` } : undefined}
            >
              {selected ? <span className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-white/15" /> : null}
              <span className="relative flex items-start justify-between gap-3">
                <span>
                  <span className={`block text-xs font-bold uppercase tracking-[0.18em] ${selected ? 'text-white/85' : 'text-stone'}`}>{label}</span>
                  <span className="mt-2 block font-display text-4xl font-bold leading-none">{count}</span>
                  <span className={`mt-2 block text-xs ${selected ? 'text-white/85' : 'text-stone'}`}>
                    {recent ? `+${recent} this week` : hint}
                  </span>
                </span>
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${selected ? 'bg-white/20 text-white' : 'text-white'}`}
                  style={selected ? undefined : { background: `linear-gradient(135deg, ${from}, ${to})` }}
                >
                  <Icon className="h-5 w-5" />
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex min-h-8 flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-stone">
          <span className="font-semibold text-ink">{shown.length}</span> of {ofKind.length} shown
        </p>
        {anyActive ? (
          <button
            type="button"
            onClick={() => setFilters(NO_FILTERS)}
            className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-accent"
          >
            <X className="h-3.5 w-3.5" />
            Clear filters
          </button>
        ) : null}
      </div>

      <div className="mt-3 overflow-x-auto rounded-2xl border border-ink/10 bg-white shadow-soft">
        <table className="w-full min-w-[1100px] text-left text-sm">
          <thead className="border-b border-ink/10 bg-slate-50/80 text-xs font-bold uppercase tracking-wide text-stone">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className="px-4 py-2.5">
                  <button
                    type="button"
                    onClick={(e) => openFilter(col.key, e.currentTarget)}
                    className={`group inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 uppercase tracking-wide transition ${
                      active(col.key) ? 'bg-accent text-white' : 'hover:bg-slate-200/70 hover:text-ink'
                    }`}
                  >
                    {col.label}
                    <Filter className={`h-3.5 w-3.5 ${active(col.key) ? '' : 'opacity-40 group-hover:opacity-100'}`} />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-5 py-10 text-center text-stone">
                  {ofKind.length === 0 ? 'Nothing here yet.' : 'No request matches these filters.'}
                </td>
              </tr>
            ) : (
              shown.map((row) => (
                <tr key={row.id} className="border-b border-ink/5 transition last:border-0 hover:bg-slate-50/70">
                  {columns.map((col) => (
                    <td key={col.key} className="px-5 py-3.5 align-middle">
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {open && openCol ? (
        <div
          ref={popRef}
          role="dialog"
          aria-label={`Filter ${openCol.label}`}
          className="fixed z-50 w-72 rounded-2xl border border-ink/10 bg-white p-3 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.45)]"
          style={{ top: open.top, left: open.left }}
        >
          <p className="px-1 pb-2 text-xs font-bold uppercase tracking-wide text-stone">{openCol.label}</p>
          {openCol.filter === 'text' ? (
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" />
              <input
                autoFocus
                value={filters.text[openCol.key] ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, text: { ...f.text, [openCol.key]: e.target.value } }))}
                placeholder="Search..."
                className="w-full rounded-xl border border-ink/10 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-accent"
              />
            </label>
          ) : openCol.filter === 'date' ? (
            <div className="grid gap-1">
              {[{ key: '', label: 'Any time' }, ...DATE_RANGES].map((range) => (
                <button
                  key={range.key}
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, days: range.key }))}
                  className={`rounded-lg px-3 py-2 text-left text-sm transition ${
                    filters.days === range.key ? 'bg-accent font-semibold text-white' : 'text-ink hover:bg-slate-100'
                  }`}
                >
                  {range.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="max-h-72 space-y-0.5 overflow-y-auto">
              {options.map(([value, count]) => {
                const checked = filters.values[openCol.key]?.includes(value) ?? false;
                return (
                  <label key={value} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm text-ink hover:bg-slate-100">
                    <input type="checkbox" checked={checked} onChange={() => toggleValue(openCol.key, value)} className="h-4 w-4 accent-accent" />
                    <span className="min-w-0 flex-1 truncate">{value}</span>
                    <span className="text-xs text-stone">{count}</span>
                  </label>
                );
              })}
            </div>
          )}
          {active(openCol.key) ? (
            <button
              type="button"
              onClick={() =>
                setFilters((f) => ({
                  values: { ...f.values, [openCol.key]: [] },
                  text: { ...f.text, [openCol.key]: '' },
                  days: openCol.filter === 'date' ? '' : f.days,
                }))
              }
              className="mt-2 w-full rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-accent hover:bg-accent/10"
            >
              Clear this filter
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
