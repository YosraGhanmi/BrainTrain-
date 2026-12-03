import type { ReactNode } from 'react';
import { Snowflake } from 'lucide-react';
import { requireAdminOnly } from '@/lib/admin/guard';
import { readContent } from '@/lib/content/store';
import { saveHolidayCamp, setHolidayCampOpen } from '@/lib/admin/holiday-camp-actions';
import { CAMP_SEASONS, COURSE_COLORS, SEASON_COLORS, campColors, campIsOpen } from '@/lib/content/holiday-camp';
import { CourseRows, PriceRows, WeekRows } from '@/components/admin/holiday-camp/CampRows';
import PendingSubmitButton from '@/components/portal/PendingSubmitButton';
import type { LocalizedString } from '@/lib/content/types';

export const dynamic = 'force-dynamic';

const inputClassName =
  'w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30';
const buttonClassName =
  'rounded-full bg-ink px-5 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-accent';

function Field({ label, hint, children, className = '' }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-stone">{hint}</span> : null}
    </label>
  );
}

// Each section has its own colour so the page is easy to find your way in
const TONES = {
  camp: '#0284c7',
  illustration: '#7c3aed',
  colours: '#db2777',
  courses: '#0d9488',
  prices: '#059669',
  weeks: '#d97706',
} as const;

function Section({ title, hint, tone, children }: { title: string; hint?: ReactNode; tone: string; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-ink/10 bg-white shadow-soft">
      <div
        className="border-l-[6px] px-6 py-4"
        style={{ borderColor: tone, background: `linear-gradient(90deg, color-mix(in srgb, ${tone} 16%, white), white 85%)` }}
      >
        <h2 className="font-display text-xl font-bold" style={{ color: tone }}>
          {title}
        </h2>
        {hint ? <p className="mt-0.5 text-sm text-stone">{hint}</p> : null}
      </div>
      <div className="p-6" style={{ background: `color-mix(in srgb, ${tone} 4%, white)` }}>
        {children}
      </div>
    </section>
  );
}

// French and English versions of one text, side by side
function Bilingual({
  name,
  label,
  value,
  rows,
  hint,
  placeholder,
}: {
  name: string;
  label: string;
  value: LocalizedString;
  rows?: number;
  hint?: string;
  placeholder?: { fr: string; en: string };
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2">
      {(['fr', 'en'] as const).map((lang) => (
        <Field key={lang} label={`${label} (${lang === 'fr' ? 'French' : 'English'})`} hint={lang === 'fr' ? hint : undefined}>
          {rows ? (
            <textarea name={`${name}_${lang}`} rows={rows} defaultValue={value[lang]} placeholder={placeholder?.[lang]} className={`${inputClassName} resize-y`} />
          ) : (
            <input name={`${name}_${lang}`} defaultValue={value[lang]} placeholder={placeholder?.[lang]} className={inputClassName} />
          )}
        </Field>
      ))}
    </div>
  );
}


const ERRORS: Record<string, string> = {
  week: 'Each week needs a first and a last day, and the last day can’t be before the first.',
  hours: 'Each price row needs a start time before its end time.',
  price: 'Prices and hours must be 0 or more.',
  title: 'The camp needs a title.',
  image: 'Images must be picture files of 8 MB or less.',
};


export default async function AdminHolidayCampPage(props: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const searchParams = await props.searchParams;
  await requireAdminOnly();
  const content = await readContent();
  const camp = content.holidayCamp;
  const colors = campColors(camp);
  const custom = Boolean(camp.colors.background || camp.colors.highlight);
  const open = campIsOpen(camp, content.ageGroups);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-100 text-sky-600">
            <Snowflake className="h-6 w-6" />
          </span>
          <div>
            <h1 className="font-display text-3xl font-semibold text-ink">Holiday camps</h1>
            <p className="text-sm text-stone">The holiday camp, its own sign-up page, and the popup on the home page.</p>
          </div>
        </div>

        <form action={setHolidayCampOpen.bind(null, !camp.enabled)} className="flex items-center gap-3">
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${
              camp.enabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
            }`}
          >
            {camp.enabled ? 'On: popup and sign-up page are live' : 'Off: hidden from visitors'}
          </span>
          <PendingSubmitButton className={buttonClassName}>{camp.enabled ? 'Switch off' : 'Switch on'}</PendingSubmitButton>
        </form>
      </div>

      {searchParams.saved ? <p className="mt-4 text-sm font-semibold text-emerald-600">Saved.</p> : null}
      {searchParams.error ? (
        <p className="mt-4 text-sm font-semibold text-red-600">{ERRORS[searchParams.error] ?? 'Something went wrong.'}</p>
      ) : null}
      {camp.enabled && !open ? (
        <p className="mt-4 text-sm font-semibold text-amber-700">
          The camp is switched on but visitors can’t see it yet: it needs at least one week, and one course open to an age group that
          takes part.
        </p>
      ) : null}


      <form action={saveHolidayCamp} className="mt-6 space-y-6">
        <Section title="The camp" tone={TONES.camp}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Season" hint="Sets the decorations (snowflakes, flowers, sun, leaves) and the default colours.">
              <select name="season" defaultValue={camp.season} className={inputClassName}>
                {CAMP_SEASONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label} ({s.fr})
                  </option>
                ))}
              </select>
            </Field>
            <div />
            <Bilingual name="title" label="Title" value={camp.title} placeholder={{ fr: "Vacances d'hiver", en: 'Winter holidays' }} />
            <Bilingual
              name="popupMessage"
              label="Yellow headline"
              value={camp.popupMessage}
              placeholder={{ fr: 'Inscriptions ouvertes', en: 'Registration open' }}
              hint="The big yellow line under the title, on the page and in the home page popup."
            />
          </div>
        </Section>

        <div className="grid gap-6 xl:grid-cols-2">
          <Section title="Illustration" tone={TONES.illustration} hint="The picture on the page and in the popup, one per holiday.">
            <div className="flex flex-wrap items-center gap-6">
              {camp.illustration ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={camp.illustration} alt="" className="h-36 w-auto rounded-xl p-2" style={{ backgroundColor: colors.background }} />
              ) : (
                <span className="flex h-36 w-36 items-center justify-center rounded-xl border border-dashed border-ink/20 text-xs text-stone">No picture</span>
              )}
              <div className="space-y-3">
                <Field label="New picture" hint="A PNG with a transparent background looks best.">
                  <input type="file" name="illustrationFile" accept="image/*" className="text-sm" />
                </Field>
                {camp.illustration ? (
                  <label className="flex items-center gap-2 text-sm text-ink">
                    <input type="checkbox" name="removeIllustration" className="h-4 w-4 accent-violet-600" />
                    Remove the picture
                  </label>
                ) : null}
              </div>
            </div>
          </Section>

          <Section title="Colours" tone={TONES.colours} hint="The season sets them; pick your own if you prefer.">
            <div className="flex flex-wrap items-end gap-5">
              <label className="flex basis-full items-center gap-2 text-sm font-semibold text-ink">
                <input type="checkbox" name="customColors" defaultChecked={custom} className="h-4 w-4 accent-pink-600" />
                Use my own colours instead of the season’s
              </label>
              <Field label="Background">
                <input type="color" name="colorBackground" defaultValue={colors.background} className="h-10 w-20 cursor-pointer rounded-lg border border-ink/10" />
              </Field>
              <Field label="Headings and button">
                <input type="color" name="colorHighlight" defaultValue={colors.highlight} className="h-10 w-20 cursor-pointer rounded-lg border border-ink/10" />
              </Field>
              <div
                className="flex h-14 min-w-[10rem] items-center rounded-xl px-4 font-display text-lg font-bold"
                style={{ backgroundColor: colors.background, color: colors.highlight }}
              >
                Preview
              </div>
            </div>
            <p className="mt-3 text-xs text-stone">
              Season colours:{' '}
              {CAMP_SEASONS.map((s, i) => (
                <span key={s.value}>
                  {i ? ' · ' : ''}
                  {s.label}{' '}
                  <span className="inline-block h-3 w-3 rounded-sm align-middle" style={{ backgroundColor: SEASON_COLORS[s.value].background }} />{' '}
                  <span className="inline-block h-3 w-3 rounded-sm align-middle" style={{ backgroundColor: SEASON_COLORS[s.value].highlight }} />
                </span>
              ))}
            </p>
          </Section>
        </div>

        <Section title="Courses" tone={TONES.courses} hint="The coloured cards parents pick first on the form.">
          <CourseRows
            courses={camp.courses}
            colorOptions={Object.entries(COURSE_COLORS).map(([value, c]) => ({ value, label: c.label, from: c.from, to: c.to }))}
            color={TONES.courses}
          />
        </Section>

        <Section
          title="Prices"
          tone={TONES.prices}
          hint="One row per course and age group. A course is only offered to the age groups it has a row for; with a single row the form skips the age question. Save a new course before giving it rows."
        >
          <PriceRows
            offers={camp.offers}
            courses={camp.courses.map((c) => ({ id: c.id, label: c.title.fr || c.title.en, from: COURSE_COLORS[c.color].from, to: COURSE_COLORS[c.color].to }))}
            ageGroups={content.ageGroups.map((g) => ({ slug: g.slug, label: g.label.en }))}
            color={TONES.prices}
          />
        </Section>

        <Section title="Weeks" tone={TONES.weeks} hint="Parents pick one of these on the form.">
          <WeekRows weeks={camp.weeks} color={TONES.weeks} />
        </Section>

        <div className="sticky bottom-4 flex justify-end">
          <PendingSubmitButton className={`${buttonClassName} px-8 py-3 shadow-lg`}>Save the camp</PendingSubmitButton>
        </div>
      </form>
    </div>
  );
}
