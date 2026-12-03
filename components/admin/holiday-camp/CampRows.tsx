'use client';

import { useRef, useState, type ReactNode } from 'react';
import { Plus, Trash2 } from 'lucide-react';

// The Holiday camps admin page's growing lists (prices, weeks, courses): a
// bin on each row and a "+" button to add as many as needed. Rows are part
// of the page's one form; their fields are numbered by position, and a
// hidden count tells the server how many there are.

const input =
  'w-full rounded-xl border border-ink/10 bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-ink/30 focus:ring-2 focus:ring-ink/5';

function useRows<T>(initial: T[]) {
  const next = useRef(initial.length);
  const [rows, setRows] = useState(() => initial.map((data, i) => ({ key: i, data: data as T | undefined })));
  return {
    rows,
    add: () => setRows((r) => [...r, { key: next.current++, data: undefined }]),
    remove: (key: number) => setRows((r) => r.filter((row) => row.key !== key)),
  };
}

function Label({ text, children, className = '' }: { text: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-stone">{text}</span>
      {children}
    </label>
  );
}

function Bin({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-red-500 transition hover:bg-red-50 hover:text-red-600"
    >
      <Trash2 className="h-[18px] w-[18px]" />
    </button>
  );
}

function AddButton({ onClick, children, color }: { onClick: () => void; children: ReactNode; color: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-4 inline-flex items-center gap-2 rounded-full border-2 border-dashed px-4 py-2 text-sm font-bold transition hover:bg-white"
      style={{ borderColor: color, color }}
    >
      <Plus className="h-4 w-4" />
      {children}
    </button>
  );
}

// ---- Prices ----------------------------------------------------------------

type Offer = { courseId: string; ageGroupSlug: string; price: number; startTime: string; endTime: string };

export function PriceRows({
  offers,
  courses,
  ageGroups,
  color,
}: {
  offers: Offer[];
  courses: { id: string; label: string; from: string; to: string }[];
  ageGroups: { slug: string; label: string }[];
  color: string;
}) {
  const { rows, add, remove } = useRows(offers);
  const [picked, setPicked] = useState<Record<number, string>>({});
  return (
    <div>
      <input type="hidden" name="offerRows" value={rows.length} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-[11px] font-bold uppercase tracking-wide text-stone">
            <tr>
              <th className="pb-2 pr-3">Course</th>
              <th className="pb-2 pr-3">Age group</th>
              <th className="pb-2 pr-3">Price (DT)</th>
              <th className="pb-2 pr-3">Starts</th>
              <th className="pb-2 pr-3">Ends</th>
              <th className="pb-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map(({ key, data }, i) => {
              const course = courses.find((c) => c.id === (picked[key] ?? data?.courseId));
              return (
                <tr key={key} className="border-t border-ink/5">
                  <td className="py-2 pr-3">
                    <span className="flex items-center gap-2.5">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full"
                        style={{ background: course ? `linear-gradient(90deg, ${course.from}, ${course.to})` : '#e2e8f0' }}
                      />
                      <select
                        name={`offer_${i}_course`}
                        defaultValue={data?.courseId ?? ''}
                        onChange={(e) => setPicked((p) => ({ ...p, [key]: e.target.value }))}
                        className={input}
                      >
                        <option value="">Choose a course</option>
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </span>
                  </td>
                  <td className="py-2 pr-3">
                    <select name={`offer_${i}_group`} defaultValue={data?.ageGroupSlug ?? ''} className={input}>
                      <option value="">Choose</option>
                      {ageGroups.map((g) => (
                        <option key={g.slug} value={g.slug}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="w-32 py-2 pr-3">
                    <input type="number" min={0} step="1" name={`offer_${i}_price`} defaultValue={data?.price ?? ''} className={input} />
                  </td>
                  <td className="w-36 py-2 pr-3">
                    <input type="time" name={`offer_${i}_start`} defaultValue={data?.startTime ?? '08:30'} className={input} />
                  </td>
                  <td className="w-36 py-2 pr-3">
                    <input type="time" name={`offer_${i}_end`} defaultValue={data?.endTime ?? '12:30'} className={input} />
                  </td>
                  <td className="w-12 py-2 text-right">
                    <Bin onClick={() => remove(key)} label="Remove this row" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <AddButton onClick={add} color={color}>
        Add a row
      </AddButton>
    </div>
  );
}

// ---- Weeks -----------------------------------------------------------------

type Week = { label: { fr: string; en: string }; startDate: string; endDate: string; toBeConfirmed: boolean };

export function WeekRows({ weeks, color }: { weeks: Week[]; color: string }) {
  const { rows, add, remove } = useRows(weeks);
  return (
    <div>
      <input type="hidden" name="weekRows" value={rows.length} />
      <div className="space-y-3">
        {rows.map(({ key, data }, i) => (
          <div key={key} className="grid grid-cols-1 items-end gap-3 rounded-xl border border-ink/5 bg-white p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto_auto]">
            <Label text="Name (French)">
              <input name={`week_${i}_label_fr`} defaultValue={data?.label.fr ?? ''} placeholder={`Groupe ${i + 1}`} className={input} />
            </Label>
            <Label text="Name (English)">
              <input name={`week_${i}_label_en`} defaultValue={data?.label.en ?? ''} placeholder={`Group ${i + 1}`} className={input} />
            </Label>
            <Label text="First day">
              <input type="date" name={`week_${i}_start`} defaultValue={data?.startDate ?? ''} className={input} />
            </Label>
            <Label text="Last day">
              <input type="date" name={`week_${i}_end`} defaultValue={data?.endDate ?? ''} className={input} />
            </Label>
            <label className="flex items-center gap-2 pb-2.5 text-sm font-semibold text-ink">
              <input type="checkbox" name={`week_${i}_tbc`} defaultChecked={data?.toBeConfirmed ?? false} className="h-4 w-4 accent-amber-500" />
              To be confirmed
            </label>
            <Bin onClick={() => remove(key)} label="Remove this week" />
          </div>
        ))}
      </div>
      <AddButton onClick={add} color={color}>
        Add a week
      </AddButton>
    </div>
  );
}

// ---- Courses ---------------------------------------------------------------

type Course = {
  id: string;
  title: { fr: string; en: string };
  subtitle: { fr: string; en: string };
  color: string;
  icon: string;
};

export function CourseRows({
  courses,
  colorOptions,
  color,
}: {
  courses: Course[];
  colorOptions: { value: string; label: string; from: string; to: string }[];
  color: string;
}) {
  const { rows, add, remove } = useRows(courses);
  const [picked, setPicked] = useState<Record<number, string>>({});
  return (
    <div>
      <input type="hidden" name="courseRows" value={rows.length} />
      <div className="grid gap-4 lg:grid-cols-2">
        {rows.map(({ key, data }, i) => {
          const k = `course_${i}`;
          const swatch = colorOptions.find((c) => c.value === (picked[key] ?? data?.color ?? 'blue')) ?? colorOptions[0];
          return (
            <div key={key} className="overflow-hidden rounded-xl border border-ink/10 bg-white">
              <input type="hidden" name={`${k}_id`} value={data?.id ?? ''} />
              <input type="hidden" name={`${k}_icon`} value={data?.icon ?? ''} />
              <div className="flex items-center gap-3 px-4 py-3 text-white" style={{ background: `linear-gradient(90deg, ${swatch.from}, ${swatch.to})` }}>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/80 bg-white/20">
                  {data?.icon ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={data.icon} alt="" className="h-full w-full object-cover" />
                  ) : null}
                </span>
                <span className="min-w-0 flex-1 truncate font-display text-lg font-bold">{data ? data.title.fr || data.title.en : 'New course'}</span>
                <button
                  type="button"
                  onClick={() => remove(key)}
                  aria-label="Delete this course"
                  title="Delete this course"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/20 transition hover:bg-white/35"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 p-4">
                <Label text="Name (French)">
                  <input name={`${k}_title_fr`} defaultValue={data?.title.fr ?? ''} placeholder="Robotique" className={input} />
                </Label>
                <Label text="Name (English)">
                  <input name={`${k}_title_en`} defaultValue={data?.title.en ?? ''} placeholder="Robotics" className={input} />
                </Label>
                <Label text="Line under (French)">
                  <input name={`${k}_subtitle_fr`} defaultValue={data?.subtitle.fr ?? ''} placeholder="Construis ton robot" className={input} />
                </Label>
                <Label text="Line under (English)">
                  <input name={`${k}_subtitle_en`} defaultValue={data?.subtitle.en ?? ''} placeholder="Build your robot" className={input} />
                </Label>
                <Label text="Colour">
                  <select
                    name={`${k}_color`}
                    defaultValue={data?.color ?? 'blue'}
                    onChange={(e) => setPicked((p) => ({ ...p, [key]: e.target.value }))}
                    className={input}
                  >
                    {colorOptions.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </Label>
                <Label text={data?.icon ? 'Replace the icon' : 'Icon'}>
                  <input type="file" name={`${k}_iconFile`} accept="image/*" className="w-full pt-2 text-xs" />
                </Label>
              </div>
            </div>
          );
        })}
      </div>
      <AddButton onClick={add} color={color}>
        Add a course
      </AddButton>
    </div>
  );
}
