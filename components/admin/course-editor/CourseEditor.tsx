'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { BookOpen, CalendarDays, CheckCircle2, Coins, Palette, PanelsTopLeft, Plus, X } from 'lucide-react';
import ContentForm, { FormSection, TextPair, fieldClass, labelClass, pairClass, type EditorModal } from '@/components/admin/ContentForm';
import { upsertCourse } from '@/lib/admin/actions';
import { ICONS } from '@/lib/content/icons';
import { skillLines, type CourseOverride } from '@/lib/course-editor';
import type { AgeGroupEntry, CourseEntry, LocalizedString } from '@/lib/content/types';

function Skills({ initial, onChange }: { initial: LocalizedString[]; onChange: () => void }) {
  const [skills, setSkills] = useState(() => initial.map((skill, id) => ({ ...skill, id })));
  const nextId = useRef(initial.length);
  const focus = useRef<number | null>(null);

  function add(index: number) {
    const id = nextId.current++;
    focus.current = id;
    setSkills((current) => [...current.slice(0, index), { id, en: '', fr: '' }, ...current.slice(index)]);
    onChange();
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-stone">Add one skill per row. A missing translation uses the other language.</p>
      <input type="hidden" name="skills_en" value={skillLines(skills, 'en')} />
      <input type="hidden" name="skills_fr" value={skillLines(skills, 'fr')} />
      {skills.map((skill, index) => (
        <div key={skill.id} className="flex items-center gap-2">
          <div className={`min-w-0 flex-1 ${pairClass}`}>
            {(['en', 'fr'] as const).map((lang) => (
              <input
                key={lang}
                ref={(input) => {
                  if (input && lang === 'en' && focus.current === skill.id) {
                    input.focus();
                    focus.current = null;
                  }
                }}
                aria-label={`Skill ${index + 1} (${lang === 'en' ? 'English' : 'Français'})`}
                placeholder={lang === 'en' ? 'English' : 'Français'}
                lang={lang}
                className={fieldClass}
                value={skill[lang]}
                onChange={(e) => {
                  const value = e.target.value;
                  setSkills((current) => current.map((item) => item.id === skill.id ? { ...item, [lang]: value } : item));
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    add(index + 1);
                  }
                }}
              />
            ))}
          </div>
          <button
            type="button"
            aria-label={`Remove ${skill.en || skill.fr || 'skill ' + (index + 1)}`}
            className="rounded-xl bg-red-50 p-3 text-red-600 hover:bg-red-100"
            onClick={() => {
              setSkills((current) => current.filter((item) => item.id !== skill.id));
              onChange();
            }}
          >
            <X className="size-5" />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => add(skills.length)} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-50 px-5 text-base font-bold text-emerald-700 hover:bg-emerald-100">
        <Plus className="size-5" /> Add a skill
      </button>
    </div>
  );
}

export default function CourseEditor({
  course,
  isNew,
  ageGroups,
  override,
  standardSessionHours,
  modal,
}: {
  course: CourseEntry;
  isNew: boolean;
  ageGroups: AgeGroupEntry[];
  override?: CourseOverride;
  standardSessionHours: number;
  modal?: EditorModal;
}) {
  const [ageGroupSlug, setAgeGroupSlug] = useState(course.ageGroupSlug);
  const [summer, setSummer] = useState(Boolean(course.summer));
  const [defaultPricing, setDefaultPricing] = useState(!override);
  const [skillsChanged, setSkillsChanged] = useState(false);
  const group = ageGroups.find((g) => g.slug === ageGroupSlug);
  const station = !summer && group?.singlePage;
  const currency = override?.currency ?? 'TND';
  const prices = [
    ['MONTHLY', 'Monthly'],
    ['QUARTERLY', '3 months'],
    ['YEARLY', 'Full year'],
    ['SEASON', 'Full season'],
  ] as const;

  function validate(form: HTMLFormElement, reveal: (field: HTMLElement) => void) {
    const title = form.elements.namedItem('title_en') as HTMLInputElement;
    if (!title.value.trim()) {
      reveal(title);
      return 'Give the course a title in English before saving.';
    }
  }

  const titleFields = <TextPair name="title" label="Course title" value={course.title} required />;

  const scheduleFields = (
    <>
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
        <label className={labelClass}>
          <span>Age group</span>
          <select name="ageGroupSlug" aria-label="Age group" value={ageGroupSlug} onChange={(e) => setAgeGroupSlug(e.target.value)} required className={fieldClass}>
            {ageGroups.map((item) => <option key={item.slug} value={item.slug}>{item.label.en}</option>)}
          </select>
        </label>
        <label className={labelClass}>
          <span>Sessions</span>
          <input name="sessions" type="number" min={0} defaultValue={course.sessions} className={fieldClass} />
        </label>
        <label className={labelClass}>
          <span>Hours each</span>
          <input name="sessionHours" type="number" min={0.5} step="0.5" defaultValue={course.sessionHours} placeholder={`${standardSessionHours} (standard)`} className={fieldClass} />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input name="summer" type="checkbox" checked={summer} onChange={(e) => setSummer(e.target.checked)} className="size-5 accent-accent" />
        Summer school course
      </label>
      {summer && <p className="text-sm text-stone">Availability and dates are managed under Summer school.</p>}
    </>
  );

  const description = (
    <FormSection title="Course details" icon={<BookOpen className="size-6" />} colour="violet" plain={isNew} initiallyOpen>
      {!isNew && titleFields}
      <TextPair name="tagline" label="Tagline" value={course.tagline} rows={2} />
      <TextPair name="description" label="Description" value={course.description} rows={4} />
      {station ? (
        <>
          <TextPair
            name="technologies"
            label="Technologies"
            value={{
              en: skillLines(course.technologies ?? [], 'en'),
              fr: skillLines(course.technologies ?? [], 'fr'),
            }}
            rows={6}
          />
          <p className="text-sm text-stone">Enter one technology per line. Keep the translations on matching lines.</p>
        </>
      ) : (
        <TextPair name="outcome" label={summer ? 'End-of-course outcome' : 'End-of-year outcome'} value={course.outcome} rows={3} />
      )}
    </FormSection>
  );

  const skills = (
    <FormSection title="Skills" icon={<CheckCircle2 className="size-6" />} colour="green" plain={isNew}>
      <Skills initial={course.skills} onChange={() => setSkillsChanged(true)} />
    </FormSection>
  );

  const settings = (
    <>
      <FormSection title="Prices" icon={<Coins className="size-6" />} colour="orange" plain={isNew} initiallyOpen={summer}>
        <input type="hidden" name="pricingCurrency" value={currency} />
        {!summer && (
          <div>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="useDefaultPricing" checked={defaultPricing} onChange={(e) => setDefaultPricing(e.target.checked)} className="size-5 accent-accent" />
              Use default prices for {group?.label.en}
            </label>
            <p className="mt-2 text-sm text-stone">Manage group rates under <Link className="underline" href="/admin/pricing">Pricing</Link>.</p>
          </div>
        )}
        <div className={`gap-4 ${summer ? 'grid sm:grid-cols-2' : defaultPricing ? 'hidden' : 'grid sm:grid-cols-3'}`}>
          {prices.map(([plan, label]) => {
            const active = plan === 'MONTHLY' || (plan === 'SEASON') === summer;
            return (
              <label key={plan} className={active ? labelClass : 'hidden'}>
                <span>{label} ({currency})</span>
                <input
                  name={`amount_${plan}`}
                  type="number"
                  min={0}
                  step="0.01"
                  required={active && summer}
                  disabled={!active || (!summer && defaultPricing)}
                  defaultValue={override?.[plan]}
                  className={fieldClass}
                />
              </label>
            );
          })}
        </div>
      </FormSection>

      <FormSection title="Icon and colour" icon={<Palette className="size-6" />} colour="violet" plain={isNew}>
        <div className={pairClass}>
          <label className={labelClass}>
            <span>Icon</span>
            <select name="icon" defaultValue={course.icon} className={fieldClass}>
              {!ICONS[course.icon] && <option value={course.icon}>{course.icon}</option>}
              {Object.keys(ICONS).map((icon) => <option key={icon} value={icon}>{icon}</option>)}
            </select>
          </label>
          <label className={labelClass}>
            <span>Colour</span>
            <input name="color" type="color" defaultValue={course.color} className="block h-12 w-24 cursor-pointer rounded-xl border border-indigo-100 bg-white p-1" />
          </label>
        </div>
      </FormSection>

      <FormSection title="More settings" icon={<PanelsTopLeft className="size-6" />} colour="blue">
        {station && <p className="text-sm text-stone">For courses with their own page.</p>}
        <TextPair name="category" label="Category" value={course.category} />
        <TextPair name="summary" label="Short summary" value={course.summary} rows={2} />
        <label className={labelClass}>
          <span>Course picture</span>
          <input type="file" name="image" accept="image/*" className="block max-w-full text-sm font-normal file:mr-3 file:cursor-pointer file:rounded-xl file:border-0 file:bg-blue-50 file:px-4 file:py-3 file:font-semibold file:text-brand-blue" />
        </label>
        <label className={labelClass}>
          <span>Tools and kits (comma separated)</span>
          <input name="tools" defaultValue={course.tools.join(', ')} className={fieldClass} />
        </label>
        {[0, 1, 2].map((index) => {
          const highlight = course.highlights[index];
          const label = `Floating label ${index + 1}`;
          return (
            <div key={index} className="grid gap-4 sm:grid-cols-[1fr_3fr]">
              <label className={labelClass}>
                <span>{label} icon</span>
                <select name={`highlight${index}_icon`} defaultValue={highlight?.icon ?? 'Lightbulb'} className={fieldClass}>
                  {Object.keys(ICONS).map((icon) => <option key={icon}>{icon}</option>)}
                </select>
              </label>
              <TextPair name={`highlight${index}_title`} label={label} value={highlight?.title ?? { en: '', fr: '' }} />
              <input type="hidden" name={`highlight${index}_text_en`} value={highlight?.text.en ?? ''} />
              <input type="hidden" name={`highlight${index}_text_fr`} value={highlight?.text.fr ?? ''} />
            </div>
          );
        })}
        <h3 className="border-t border-indigo-100 pt-5 text-base font-bold text-navy">Google search</h3>
        <TextPair name="seoTitle" label="Page title" value={course.seoTitle} />
        <TextPair name="seoDescription" label="Search description" value={course.seoDescription} rows={3} />
      </FormSection>
    </>
  );

  return (
    <ContentForm
      action={upsertCourse}
      modal={modal}
      title={isNew ? (summer ? 'New summer course' : 'New course') : course.title.en || 'Untitled course'}
      submitLabel={isNew ? 'Add course' : 'Save'}
      changed={skillsChanged}
      validate={validate}
      steps={isNew ? [
        {
          title: 'Basics',
          content: (
            <>
              <h2 className="text-xl font-bold text-ink">Course details</h2>
              {titleFields}
              {scheduleFields}
            </>
          ),
        },
        { title: 'Content', content: <>{description}{skills}</> },
        { title: 'Prices & style', content: settings },
      ] : undefined}
    >
      <input type="hidden" name="existingSlug" value={course.slug} />
      {isNew ? null : (
        <>
          {description}
          <FormSection title="Age group and sessions" icon={<CalendarDays className="size-6" />} colour="blue">
            {scheduleFields}
          </FormSection>
          {skills}
          {settings}
        </>
      )}
    </ContentForm>
  );
}
