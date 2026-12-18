'use client';

import { useState } from 'react';
import { Plus, Sun, X } from 'lucide-react';
import { upsertCourse, deleteCourse } from '@/lib/admin/actions';
import CourseVideoField from '@/components/admin/CourseVideoField';
import DeleteIconButton from '@/components/admin/DeleteIconButton';
import CourseIconPreview from '@/components/admin/CourseIconPreview';
import PendingSubmitButton from '@/components/portal/PendingSubmitButton';
import { getIcon, HIGHLIGHT_ICON_NAMES } from '@/lib/content/icons';
import type { AgeGroupEntry, CourseEntry } from '@/lib/content/types';

const NEW_KEY = '__new__';
const NEW_SUMMER_KEY = '__new_summer__';

type CourseOverride = { MONTHLY?: number; QUARTERLY?: number; YEARLY?: number; SEASON?: number; currency: string };

const priceInputClassName =
  'w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone">{label}</span>
      {children}
    </label>
  );
}

const HIGHLIGHT_SLOTS = [0, 1, 2];

// Everything shown on the public course page beyond the title and
// description. All optional: empty fields are hidden on the page.
function CoursePageFields({ course }: { course: CourseEntry }) {
  return (
    <div className="space-y-4 rounded-xl border border-ink/10 bg-slate-50 p-4 sm:col-span-2">
      <div>
        <p className="text-sm font-semibold text-ink">Course page</p>
        <p className="mt-1 text-xs text-stone">Optional. Empty fields are hidden on the public course page.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Tagline (English, *stars* highlight words)">
          <input
            name="tagline_en"
            defaultValue={course.tagline.en}
            placeholder="Understanding emotions... *through play.*"
            className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
          />
        </Field>
        <Field label="Tagline (French, *étoiles* = mots surlignés)">
          <input
            name="tagline_fr"
            defaultValue={course.tagline.fr}
            placeholder="Apprendre à comprendre ses émotions... *en jouant.*"
            className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
          />
        </Field>
      </div>

      {HIGHLIGHT_SLOTS.map((i) => {
        const highlight = course.highlights[i];
        return (
          <div key={i} className="grid grid-cols-1 gap-3 rounded-xl border border-ink/10 bg-white/60 p-3 sm:grid-cols-[9rem_1fr_1fr]">
            <Field label={`Floating label ${i + 1} (around the sprite) icon`}>
              <select name={`highlight${i}_icon`} defaultValue={highlight?.icon ?? 'Lightbulb'} className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30">
                {HIGHLIGHT_ICON_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>
            <div className="space-y-2">
              <Field label="Title (English)">
                <input name={`highlight${i}_title_en`} defaultValue={highlight?.title.en ?? ''} className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30" />
              </Field>
              <Field label="Short text (English)">
                <input name={`highlight${i}_text_en`} defaultValue={highlight?.text.en ?? ''} className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30" />
              </Field>
            </div>
            <div className="space-y-2">
              <Field label="Title (French)">
                <input name={`highlight${i}_title_fr`} defaultValue={highlight?.title.fr ?? ''} className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30" />
              </Field>
              <Field label="Short text (French)">
                <input name={`highlight${i}_text_fr`} defaultValue={highlight?.text.fr ?? ''} className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30" />
              </Field>
            </div>
          </div>
        );
      })}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="End-of-year outcome (English)">
          <textarea
            name="outcome_en"
            defaultValue={course.outcome.en}
            placeholder="Your child will be able to..."
            rows={3}
            className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30 resize-none"
          />
        </Field>
        <Field label="End-of-year outcome (French)">
          <textarea
            name="outcome_fr"
            defaultValue={course.outcome.fr}
            placeholder="Votre enfant sera capable de..."
            rows={3}
            className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30 resize-none"
          />
        </Field>
        <Field label="Skills checklist (English, one per line)">
          <textarea
            name="skills_en"
            defaultValue={course.skills.map((skill) => skill.en).join('\n')}
            rows={5}
            className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30 resize-none"
          />
        </Field>
        <Field label="Skills checklist (French, one per line, same order)">
          <textarea
            name="skills_fr"
            defaultValue={course.skills.map((skill) => skill.fr).join('\n')}
            rows={5}
            className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30 resize-none"
          />
        </Field>
      </div>

      <Field label="Tools and kits (comma separated, e.g. Thymio, Scratch, Python)">
        <input name="tools" defaultValue={course.tools.join(', ')} className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30" />
      </Field>
    </div>
  );
}

function CourseFormFields({
  course,
  ageGroups,
  isNew,
  override,
}: {
  course: CourseEntry;
  ageGroups: AgeGroupEntry[];
  isNew: boolean;
  override?: CourseOverride;
}) {
  const [summer, setSummer] = useState(Boolean(course.summer));
  // Save waits while a video is being prepared or uploaded
  const [videoBusy, setVideoBusy] = useState(false);
  const ageGroupLabel = ageGroups.find((g) => g.slug === course.ageGroupSlug)?.label.en ?? 'this age group';
  return (
    <form action={upsertCourse} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <input type="hidden" name="existingSlug" value={isNew ? '' : course.slug} />

      <Field label="Course title (English)">
        <input
          name="title_en"
          defaultValue={course.title.en}
          placeholder="Course title (English)"
          required
          className="w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
        />
      </Field>

      <Field label="Course title (French)">
        <input
          name="title_fr"
          defaultValue={course.title.fr}
          placeholder="Course title (French)"
          className="w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
        />
      </Field>

      <div className="sm:col-span-2">
        <Field label="Age group (this exact course, content, sessions and price, only applies to this age group)">
          <select
            name="ageGroupSlug"
            defaultValue={course.ageGroupSlug || ageGroups[0]?.slug}
            required
            className="w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
          >
            {ageGroups.map((group) => (
              <option key={group.slug} value={group.slug}>
                {group.label.en}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Sessions (number of sessions in the course)">
        <input
          name="sessions"
          type="number"
          min={0}
          defaultValue={course.sessions}
          placeholder="Sessions"
          className="w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
        />
      </Field>

      <Field label="Session length in hours (empty = standard length from the Pricing page)">
        <input
          name="sessionHours"
          type="number"
          min={0.5}
          step="0.5"
          defaultValue={course.sessionHours ?? ''}
          placeholder="e.g. 2 or 1.5"
          className="w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
        />
      </Field>

      <div className="sm:col-span-2 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
        <label className="flex items-center gap-2 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            name="summer"
            checked={summer}
            onChange={(e) => setSummer(e.target.checked)}
            className="h-4 w-4 rounded border-ink/20 accent-accent"
          />
          Summer school course
        </label>
        <p className="mt-1 text-xs text-stone">
          Only shown on the site and in the parent portal while the summer school is open, and billed monthly or for the
          whole season. Groups and season dates are on the <a href="/admin/summer-school" className="underline">Summer school</a> page.
        </p>
      </div>

      {summer ? (
        <div className="sm:col-span-2 rounded-xl border border-ink/10 bg-slate-50 p-4">
          <p className="text-sm font-semibold text-ink">Summer prices</p>
          <input type="hidden" name="pricingCurrency" value={override?.currency ?? 'TND'} />
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Monthly (TND)">
              <input name="amount_MONTHLY" type="number" min={0} step="0.01" required defaultValue={override?.MONTHLY ?? ''} className={priceInputClassName} />
            </Field>
            <Field label="Full season (TND)">
              <input name="amount_SEASON" type="number" min={0} step="0.01" required defaultValue={override?.SEASON ?? ''} className={priceInputClassName} />
            </Field>
          </div>
        </div>
      ) : (
        <div className="sm:col-span-2 rounded-xl border border-ink/10 bg-slate-50 p-4">
          {/* input/label/p/fields-div are flat siblings (not nested inside each
              other) so Tailwind's peer-checked sibling selector can reach past
              the label and helper text down to the fields div below. */}
          <input
            id="useDefaultPricing"
            type="checkbox"
            name="useDefaultPricing"
            defaultChecked={!override}
            className="peer mr-2 h-4 w-4 rounded border-ink/20 align-middle accent-accent"
          />
          <label htmlFor="useDefaultPricing" className="align-middle text-sm font-semibold text-ink">
            Use {ageGroupLabel}&apos;s default pricing
          </label>
          <p className="mt-1 text-xs text-stone">
            Defaults are set per age group on the <a href="/admin/pricing" className="underline">Pricing</a> page. Uncheck to set a
            different monthly / 3-months / full-year price just for this course.
          </p>
          <input type="hidden" name="pricingCurrency" value={override?.currency ?? 'TND'} />

          <div className="mt-3 grid grid-cols-1 gap-3 peer-checked:hidden sm:grid-cols-3">
            <Field label="Monthly (TND)">
              <input
                name="amount_MONTHLY"
                type="number"
                min={0}
                step="0.01"
                defaultValue={override?.MONTHLY ?? ''}
                className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
              />
            </Field>
            <Field label="3 months (TND)">
              <input
                name="amount_QUARTERLY"
                type="number"
                min={0}
                step="0.01"
                defaultValue={override?.QUARTERLY ?? ''}
                className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
              />
            </Field>
            <Field label="Full year (TND)">
              <input
                name="amount_YEARLY"
                type="number"
                min={0}
                step="0.01"
                defaultValue={override?.YEARLY ?? ''}
                className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
              />
            </Field>
          </div>
        </div>
      )}

      <Field label="Card label (English, over the picture, empty hides it)">
        <input
          name="category_en"
          defaultValue={course.category.en}
          placeholder="Emotions"
          className="w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
        />
      </Field>
      <Field label="Card label (French)">
        <input
          name="category_fr"
          defaultValue={course.category.fr}
          placeholder="Émotions"
          className="w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
        />
      </Field>
      <Field label="Card summary (English, one short line)">
        <input
          name="summary_en"
          defaultValue={course.summary.en}
          placeholder="Learn to recognize and express emotions."
          className="w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
        />
      </Field>
      <Field label="Card summary (French)">
        <input
          name="summary_fr"
          defaultValue={course.summary.fr}
          placeholder="Apprendre à reconnaître et exprimer ses émotions."
          className="w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
        />
      </Field>

      <Field label="Description (English)">
        <textarea
          name="description_en"
          defaultValue={course.description.en}
          placeholder="Description (English)"
          rows={4}
          className="w-full resize-none rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
        />
      </Field>

      <Field label="Description (French)">
        <textarea
          name="description_fr"
          defaultValue={course.description.fr}
          placeholder="Description (French)"
          rows={4}
          className="w-full resize-none rounded-xl border border-ink/10 bg-slate-50 px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
        />
      </Field>

      <CoursePageFields course={course} />

      <div className="space-y-4 rounded-xl border border-ink/10 bg-slate-50 p-4 sm:col-span-2">
        <div>
          <p className="text-sm font-semibold text-ink">Search engines</p>
          <p className="mt-1 text-xs text-stone">
            Title and description Google shows for the course page. Empty uses the course title and description.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Page title (English, about 60 characters)">
            <input
              name="seoTitle_en"
              defaultValue={course.seoTitle.en}
              className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
            />
          </Field>
          <Field label="Page title (French)">
            <input
              name="seoTitle_fr"
              defaultValue={course.seoTitle.fr}
              className="w-full rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
            />
          </Field>
          <Field label="Meta description (English, about 155 characters)">
            <textarea
              name="seoDescription_en"
              defaultValue={course.seoDescription.en}
              rows={3}
              className="w-full resize-none rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
            />
          </Field>
          <Field label="Meta description (French)">
            <textarea
              name="seoDescription_fr"
              defaultValue={course.seoDescription.fr}
              rows={3}
              className="w-full resize-none rounded-xl border border-ink/10 bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-ink/30"
            />
          </Field>
        </div>
      </div>

      <div className="sm:col-span-2">
        <CourseVideoField
          videoFile={course.videoFile}
          videoPoster={course.videoPoster}
          videoPortrait={course.videoPortrait}
          videoUrl={course.videoUrl}
          onBusyChange={setVideoBusy}
        />
      </div>

      <div className="sm:col-span-2">
        <CourseIconPreview initialIcon={course.icon} initialColor={course.color} image={course.image} />
      </div>

      <div className="sm:col-span-2">
        <Field label="Card picture (replaces the drawing on the age group's course cards, wide images work best, optional)">
          <div className="flex items-center gap-4">
            {course.image ? (
              <img src={course.image} alt="" className="h-16 w-16 rounded-xl border border-ink/10 object-cover" />
            ) : null}
            <input name="image" type="file" accept="image/*" className="block flex-1 text-sm text-ink" />
          </div>
        </Field>
      </div>

      <div className="flex justify-end sm:col-span-2">
        <PendingSubmitButton
          disabled={videoBusy}
          className="rounded-full bg-ink px-5 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-stone/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isNew ? 'Add course' : 'Save'}
        </PendingSubmitButton>
      </div>
    </form>
  );
}

function CourseSquare({
  course,
  accentColor,
  onOpen,
}: {
  course: CourseEntry;
  accentColor: string;
  onOpen: () => void;
}) {
  const Icon = getIcon(course.icon);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onOpen}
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
      </button>
      <div className="absolute right-2 top-2">
        <DeleteIconButton action={deleteCourse.bind(null, course.slug)} />
      </div>
    </div>
  );
}

export default function CoursesManager({
  ageGroups,
  groupedCourses,
  summerCourses,
  blank,
  courseOverrides,
  initialOpenKey = null,
}: {
  ageGroups: AgeGroupEntry[];
  groupedCourses: { group: AgeGroupEntry; color: string; courses: CourseEntry[] }[];
  summerCourses: { group: AgeGroupEntry; courses: CourseEntry[] }[];
  blank: CourseEntry;
  courseOverrides: Record<string, CourseOverride>;
  // Opens a course's form straight away ("?edit=slug", "?new=summer" links
  // from the Summer school page)
  initialOpenKey?: string | null;
}) {
  const [openKey, setOpenKey] = useState<string | null>(initialOpenKey);

  const allCourses = [...groupedCourses.flatMap((g) => g.courses), ...summerCourses.flatMap((g) => g.courses)];
  const openCourse =
    openKey === NEW_KEY
      ? blank
      : openKey === NEW_SUMMER_KEY
        ? { ...blank, summer: true }
        : allCourses.find((c) => c.slug === openKey) ?? null;
  const isNew = openKey === NEW_KEY || openKey === NEW_SUMMER_KEY;

  return (
    <>
      <div className="mt-8 space-y-10">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
          <button
            type="button"
            onClick={() => setOpenKey(NEW_KEY)}
            className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/20 text-sm font-semibold text-stone transition hover:border-accent/50 hover:text-accent"
          >
            <Plus className="h-6 w-6" />
            New course
          </button>
          <button
            type="button"
            onClick={() => setOpenKey(NEW_SUMMER_KEY)}
            className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-amber-300 text-sm font-semibold text-amber-700 transition hover:border-amber-500"
          >
            <Sun className="h-6 w-6" />
            New summer course
          </button>
        </div>

        {groupedCourses.map(({ group, color, courses }) => {
          if (courses.length === 0) return null;
          return (
            <div key={group.slug}>
              <h2
                className="mb-3 inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-ink"
                style={{ backgroundColor: `${color}40` }}
              >
                {group.label.en}
              </h2>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
                {courses.map((course) => (
                  <CourseSquare key={course.slug} course={course} accentColor={color} onOpen={() => setOpenKey(course.slug)} />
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
                <CourseSquare key={course.slug} course={course} accentColor="#f59e0b" onOpen={() => setOpenKey(course.slug)} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {openCourse ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-3 sm:p-4"
          onClick={() => setOpenKey(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <h3 className="font-display text-lg font-semibold text-ink">
                {isNew ? (openCourse.summer ? 'New summer course' : 'New course') : openCourse.title.en || 'Untitled course'}
              </h3>
              <button
                type="button"
                onClick={() => setOpenKey(null)}
                aria-label="Close"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-stone transition hover:bg-slate-100 hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <CourseFormFields
              key={openKey}
              course={openCourse}
              ageGroups={ageGroups}
              isNew={isNew}
              override={isNew ? undefined : courseOverrides[openCourse.slug]}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
