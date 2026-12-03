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

// ---- Age groups ----------------------------------------------------------

type Bundle = { ageGroupSlug: string; price: number; startTime: string; endTime: string; programme: { fr: string; en: string }[] };

export function BundleRows({ bundles, ageGroups, color }: { bundles: Bundle[]; ageGroups: { slug: string; label: string }[]; color: string }) {
  const { rows, add, remove } = useRows(bundles);
  return (
    <div>
      <input type="hidden" name="bundleRows" value={rows.length} />
      <div className="grid gap-4 lg:grid-cols-2">
        {rows.map(({ key, data }, i) => {
          const k = `bundle_${i}`;
          return (
            <div key={key} className="overflow-hidden rounded-xl border border-ink/10 bg-white">
              <div className="flex items-end gap-3 border-b border-ink/5 px-4 py-3" style={{ background: `color-mix(in srgb, ${color} 10%, white)` }}>
                <Label text="Age group" className="flex-1">
                  <select name={`${k}_group`} defaultValue={data?.ageGroupSlug ?? ''} className={`${input} font-semibold`}>
                    <option value="">Choose an age group</option>
                    {ageGroups.map((g) => (
                      <option key={g.slug} value={g.slug}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                </Label>
                <Bin onClick={() => remove(key)} label="Remove this age group" />
              </div>
              <div className="grid grid-cols-3 gap-3 p-4">
                <Label text="Price (DT)">
                  <input type="number" min={0} step="1" name={`${k}_price`} defaultValue={data?.price ?? ''} className={input} />
                </Label>
                <Label text="Starts">
                  <input type="time" name={`${k}_start`} defaultValue={data?.startTime ?? '08:30'} className={input} />
                </Label>
                <Label text="Ends">
                  <input type="time" name={`${k}_end`} defaultValue={data?.endTime ?? '12:30'} className={input} />
                </Label>
                <Label text="Programme (French), one per line" className="col-span-3 sm:col-span-3 lg:col-span-3">
                  <textarea
                    name={`${k}_programme_fr`}
                    rows={4}
                    defaultValue={data?.programme.map((p) => p.fr).join('\n') ?? ''}
                    placeholder={'Spike Essential\nWeDo 2.0'}
                    className={`${input} resize-y`}
                  />
                </Label>
                <Label text="Programme (English), one per line" className="col-span-3">
                  <textarea
                    name={`${k}_programme_en`}
                    rows={4}
                    defaultValue={data?.programme.map((p) => p.en).join('\n') ?? ''}
                    placeholder={'Spike Essential\nWeDo 2.0'}
                    className={`${input} resize-y`}
                  />
                </Label>
              </div>
            </div>
          );
        })}
      </div>
      <AddButton onClick={add} color={color}>
        Add an age group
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
