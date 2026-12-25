'use client';

import { createElement, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { NextIntlClientProvider, type AbstractIntlMessages } from 'next-intl';
import { ArrowLeft, ChevronDown, Plus, X } from 'lucide-react';
import { upsertCourse } from '@/lib/admin/actions';
import CourseDetail, {
  HIGHLIGHT_SLOTS,
  HIGHLIGHT_TINTS,
  SKILL_ITEM_CLASS,
  SKILL_LIST_CLASS,
  SkillCheck,
  TOOL_ITEM_CLASS,
  TOOL_LIST_CLASS,
  type CourseDetailData,
  type CourseDetailLabels,
} from '@/components/course/CourseDetail';
import { TAGLINE_CLASS, TaglineText } from '@/components/course/CourseTagline';
import CourseVideoField, { type CourseVideoValue } from '@/components/admin/CourseVideoField';
import CourseIconPreview from '@/components/admin/CourseIconPreview';
import PendingSubmitButton from '@/components/portal/PendingSubmitButton';
import EditableText from '@/components/admin/course-editor/EditableText';
import { getIcon, HIGHLIGHT_ICON_NAMES } from '@/lib/content/icons';
import { parseYouTubeUrl } from '@/lib/youtube';
import { skillLines } from '@/lib/course-editor';
import type { AgeGroupEntry, CourseEntry } from '@/lib/content/types';

// The admin's course editor: the course page as visitors see it, where every
// text is typed into in place, and a sidebar for what the page doesn't show
// (age group, prices, video, course card, Google). Everything travels to
// upsertCourse in the same form fields the old pop-up used.

type Lang = 'en' | 'fr';
type Localized = { en: string; fr: string };
type Draft = {
  title: Localized;
  tagline: Localized;
  description: Localized;
  outcome: Localized;
  skills: { id: string; en: string; fr: string }[];
  tools: { id: string; text: string }[];
  // The short text isn't shown anywhere on the site; it is kept as it is
  highlights: { icon: string; title: Localized; text: Localized }[];
};
type TextKey = 'title' | 'tagline' | 'description' | 'outcome';
type SectionId = 'basics' | 'prices' | 'video' | 'card' | 'google';

export type CourseOverride = { MONTHLY?: number; QUARTERLY?: number; YEARLY?: number; SEASON?: number; currency: string };

const LANG_NAMES: Record<Lang, string> = { en: 'English', fr: 'Français' };

const inputClass =
  'w-full rounded-xl border border-ink/10 bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-accent/60 focus:ring-2 focus:ring-accent/15';

function toDraft(course: CourseEntry): Draft {
  return {
    title: { ...course.title },
    tagline: { ...course.tagline },
    description: { ...course.description },
    outcome: { ...course.outcome },
    skills: course.skills.map((skill, i) => ({ id: `skill-${i}`, en: skill.en, fr: skill.fr })),
    tools: course.tools.map((tool, i) => ({ id: `tool-${i}`, text: tool })),
    highlights: Array.from({ length: HIGHLIGHT_SLOTS }, (_, i) => {
      const h = course.highlights[i];
      return h
        ? { icon: h.icon, title: { ...h.title }, text: { ...h.text } }
        : { icon: 'Lightbulb', title: { en: '', fr: '' }, text: { en: '', fr: '' } };
    }),
  };
}

function Section({
  id,
  title,
  hint,
  swatch,
  tint,
  open,
  onToggle,
  sectionRef,
  children,
}: {
  id: SectionId;
  title: string;
  hint: string;
  swatch: string;
  tint: string;
  open: boolean;
  onToggle: (id: SectionId) => void;
  sectionRef: (el: HTMLElement | null) => void;
  children: ReactNode;
}) {
  return (
    <section ref={sectionRef} data-section={id} className={`scroll-mt-4 overflow-hidden rounded-2xl border border-ink/10 ${tint}`}>
      <button
        type="button"
        onClick={() => onToggle(id)}
        aria-expanded={open}
        aria-controls={`section-${id}`}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span className="h-3 w-3 shrink-0 rounded-[4px]" style={{ backgroundColor: swatch }} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-navy">{title}</span>
          <span className="block truncate text-xs text-stone">{hint}</span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-stone transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {/* Closed sections stay in the form, only hidden, so their fields still save */}
      <div id={`section-${id}`} className={`space-y-4 border-t border-ink/5 bg-white/70 px-4 py-4 ${open ? '' : 'hidden'}`}>
        {children}
      </div>
    </section>
  );
}

function FieldLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-stone">
      {children}
    </label>
  );
}

// The same setting in both languages, one under the other
function LangPair({
  label,
  name,
  value,
  lang,
  multiline = false,
  placeholder,
}: {
  label: string;
  name: string;
  value: Localized;
  lang: Lang;
  multiline?: boolean;
  placeholder?: Localized;
}) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <div className="space-y-2">
        {(['en', 'fr'] as const).map((l) => {
          const props = {
            name: `${name}_${l}`,
            defaultValue: value[l],
            placeholder: placeholder?.[l],
            'aria-label': `${label} (${LANG_NAMES[l]})`,
            className: `${inputClass} pl-11 ${multiline ? 'resize-none' : ''}`,
          };
          return (
            <div key={l} className="relative">
              <span
                className={`pointer-events-none absolute left-3 top-2.5 text-[10px] font-extrabold tracking-wide ${
                  l === lang ? 'text-accent' : 'text-stone/60'
                }`}
              >
                {l.toUpperCase()}
              </span>
              {multiline ? <textarea rows={3} {...props} /> : <input {...props} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function IconPicker({
  icon,
  tint,
  align,
  onPick,
}: {
  icon: string;
  tint: string;
  align: 'left' | 'right';
  onPick: (icon: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <span ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Change the icon"
        aria-expanded={open}
        className={`flex size-6 items-center justify-center rounded-full ring-accent/60 transition hover:ring-2 ${tint}`}
      >
        {createElement(getIcon(icon), { className: 'size-3.5', strokeWidth: 1.75 })}
      </button>
      {open ? (
        <span
          className={`absolute top-full z-30 mt-2 grid w-56 grid-cols-6 gap-1 rounded-2xl border border-ink/10 bg-white p-2 shadow-xl ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {HIGHLIGHT_ICON_NAMES.map((name) => {
            const Option = getIcon(name);
            return (
              <button
                key={name}
                type="button"
                title={name}
                aria-label={name}
                onClick={() => {
                  onPick(name);
                  setOpen(false);
                }}
                className={`flex size-8 items-center justify-center rounded-lg transition hover:bg-slate-100 ${
                  name === icon ? 'bg-accent/10 text-accent' : 'text-navy'
                }`}
              >
                <Option className="size-4" strokeWidth={1.75} />
              </button>
            );
          })}
        </span>
      ) : null}
    </span>
  );
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="ml-1 flex size-5 shrink-0 items-center justify-center rounded-full text-stone opacity-0 transition hover:bg-red-50 hover:text-red-600 focus:opacity-100 group-hover:opacity-100"
    >
      <X className="size-3.5" />
    </button>
  );
}

export default function CourseEditor({
  course,
  isNew,
  ageGroups,
  override,
  labels,
  previewMessages,
  summerDates,
  standardSessionHours,
  groupSize,
  familyDiscount,
  backHref,
  station,
}: {
  course: CourseEntry;
  isNew: boolean;
  ageGroups: AgeGroupEntry[];
  override?: CourseOverride;
  labels: Record<Lang, CourseDetailLabels>;
  previewMessages: Record<Lang, AbstractIntlMessages>;
  summerDates: Localized;
  standardSessionHours: number;
  groupSize: number;
  familyDiscount: { schoolYear: number; summer: number };
  backHref: string;
  // The course is a tab of its age group's one-page layout
  station?: { name: string; href: string };
}) {
  const [lang, setLang] = useState<Lang>('en');
  const [draft, setDraft] = useState<Draft>(() => toDraft(course));
  const [ageGroupSlug, setAgeGroupSlug] = useState(course.ageGroupSlug || ageGroups[0]?.slug || '');
  const [sessions, setSessions] = useState(String(course.sessions));
  const [sessionHours, setSessionHours] = useState(course.sessionHours ? String(course.sessionHours) : '');
  const [summer, setSummer] = useState(Boolean(course.summer));
  const [video, setVideo] = useState<CourseVideoValue>({
    attached: course.videoFile
      ? { videoFile: course.videoFile, videoPoster: course.videoPoster ?? '', portrait: Boolean(course.videoPortrait) }
      : null,
    link: course.videoUrl ?? '',
  });
  const [videoBusy, setVideoBusy] = useState(false);
  const [openSections, setOpenSections] = useState<Set<SectionId>>(() => new Set(['basics']));
  const [dirty, setDirty] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const sections = useRef<Partial<Record<SectionId, HTMLElement | null>>>({});
  const nextId = useRef(0);

  const newId = (prefix: string) => `${prefix}-new-${nextId.current++}`;
  const clearFocus = useCallback(() => setFocusId(null), []);

  const update = (change: (d: Draft) => Draft) => {
    setDraft(change);
    setDirty(true);
  };
  const setText = (key: TextKey, value: string) => update((d) => ({ ...d, [key]: { ...d[key], [lang]: value } }));

  const videoChanged =
    (video.attached?.videoFile ?? '') !== (course.videoFile ?? '') || (video.attached ? '' : video.link.trim()) !== (course.videoUrl ?? '').trim();
  const unsaved = dirty || videoChanged;

  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  const openSection = (id: SectionId) => {
    setOpenSections((s) => new Set(s).add(id));
    // After the section has opened
    requestAnimationFrame(() => sections.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const toggleSection = (id: SectionId) =>
    setOpenSections((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const youTube = video.attached ? null : parseYouTubeUrl(video.link);
  const badLink = !video.attached && video.link.trim() !== '' && !youTube;
  const ageGroup = ageGroups.find((g) => g.slug === ageGroupSlug);
  const hours = Number(sessionHours);

  const detail: CourseDetailData = {
    title: draft.title[lang],
    tagline: draft.tagline[lang],
    description: draft.description[lang],
    outcome: draft.outcome[lang],
    skills: [],
    tools: [],
    highlights: draft.highlights.map((h) => ({ icon: h.icon, title: h.title[lang] })),
    summer,
    summerDates: summerDates[lang],
    sessions: Math.max(0, Math.round(Number(sessions) || 0)),
    sessionHours: hours > 0 ? hours : standardSessionHours,
    groupSize,
    ageLabel: ageGroup?.label[lang] ?? '',
    familyDiscountPercent: summer ? familyDiscount.summer : familyDiscount.schoolYear,
    video: video.attached
      ? { kind: 'file', src: video.attached.videoFile, poster: video.attached.videoPoster, portrait: video.attached.portrait }
      : youTube
        ? { kind: 'youtube', id: youTube.id, short: youTube.short }
        : null,
  };

  const text = (key: TextKey, label: string, placeholder: string, display?: ReactNode) => (
    <EditableText
      key={`${key}-${lang}`}
      value={draft[key][lang]}
      onChange={(v) => setText(key, v)}
      label={`${label} (${LANG_NAMES[lang]})`}
      placeholder={placeholder}
      display={display}
    />
  );

  const addSkill = (at: number) => {
    const id = newId('skill');
    update((d) => {
      const skills = [...d.skills];
      skills.splice(at, 0, { id, en: '', fr: '' });
      return { ...d, skills };
    });
    setFocusId(id);
  };
  const removeSkill = (id: string, focusPrevious: boolean) => {
    const index = draft.skills.findIndex((s) => s.id === id);
    update((d) => ({ ...d, skills: d.skills.filter((s) => s.id !== id) }));
    if (focusPrevious && index > 0) setFocusId(draft.skills[index - 1].id);
  };
  const addTool = () => {
    const id = newId('tool');
    update((d) => ({ ...d, tools: [...d.tools, { id, text: '' }] }));
    setFocusId(id);
  };
  const removeTool = (id: string, focusPrevious: boolean) => {
    const index = draft.tools.findIndex((t) => t.id === id);
    update((d) => ({ ...d, tools: d.tools.filter((t) => t.id !== id) }));
    if (focusPrevious && index > 0) setFocusId(draft.tools[index - 1].id);
  };

  const edit = {
    title: text('title', 'Course title', lang === 'en' ? 'Course title' : 'Titre du cours'),
    tagline: (
      <p className={TAGLINE_CLASS}>
        {text(
          'tagline',
          'Tagline',
          lang === 'en' ? 'Add a tagline, *stars* highlight words' : 'Ajouter une accroche, les *étoiles* surlignent',
          <TaglineText text={draft.tagline[lang]} />,
        )}
      </p>
    ),
    description: text('description', 'Description', lang === 'en' ? 'Describe the course' : 'Décrire le cours'),
    outcome: text(
      'outcome',
      'End-of-year outcome',
      lang === 'en' ? 'What your child can do by the end' : 'Ce que votre enfant saura faire à la fin',
    ),
    tools: (
      <ul className={TOOL_LIST_CLASS}>
        {draft.tools.map((tool) => (
          <li key={tool.id} className={`group inline-flex items-center ${TOOL_ITEM_CLASS}`}>
            <EditableText
              value={tool.text}
              onChange={(v) => update((d) => ({ ...d, tools: d.tools.map((t) => (t.id === tool.id ? { ...t, text: v } : t)) }))}
              label="Tool or kit"
              placeholder="Tool"
              focusNow={focusId === tool.id}
              onFocused={clearFocus}
              onEnter={addTool}
              onEmptyBackspace={() => removeTool(tool.id, true)}
            />
            <RemoveButton label={`Remove ${tool.text || 'this tool'}`} onClick={() => removeTool(tool.id, false)} />
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={addTool}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-accent/50 px-3 py-1 text-xs font-semibold text-accent transition hover:bg-white"
          >
            <Plus className="size-3" />
            Tool or kit
          </button>
        </li>
      </ul>
    ),
    skills: (
      <ul className={SKILL_LIST_CLASS}>
        {draft.skills.map((skill, i) => (
          <li key={skill.id} className={`group ${SKILL_ITEM_CLASS}`}>
            <SkillCheck />
            <span className="min-w-0 flex-1">
              <EditableText
                key={`${skill.id}-${lang}`}
                value={skill[lang]}
                onChange={(v) =>
                  update((d) => ({ ...d, skills: d.skills.map((s) => (s.id === skill.id ? { ...s, [lang]: v } : s)) }))
                }
                label={`Skill (${LANG_NAMES[lang]})`}
                placeholder={skill[lang === 'en' ? 'fr' : 'en'] || (lang === 'en' ? 'A skill' : 'Une compétence')}
                focusNow={focusId === skill.id}
                onFocused={clearFocus}
                onEnter={() => addSkill(i + 1)}
                onEmptyBackspace={() => removeSkill(skill.id, true)}
              />
            </span>
            <RemoveButton label={`Remove ${skill[lang] || 'this skill'}`} onClick={() => removeSkill(skill.id, false)} />
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={() => addSkill(draft.skills.length)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent transition hover:text-accent2"
          >
            <Plus className="size-4" />
            {lang === 'en' ? 'Add a skill' : 'Ajouter une compétence'}
          </button>
        </li>
      </ul>
    ),
    highlight: (i: number) => ({
      icon: (
        <IconPicker
          icon={draft.highlights[i].icon}
          tint={HIGHLIGHT_TINTS[i % HIGHLIGHT_TINTS.length]}
          align={i === 1 ? 'left' : 'right'}
          onPick={(icon) => update((d) => ({ ...d, highlights: d.highlights.map((h, j) => (j === i ? { ...h, icon } : h)) }))}
        />
      ),
      title: (
        <EditableText
          key={`highlight-${i}-${lang}`}
          value={draft.highlights[i].title[lang]}
          onChange={(v) =>
            update((d) => ({
              ...d,
              highlights: d.highlights.map((h, j) => (j === i ? { ...h, title: { ...h.title, [lang]: v } } : h)),
            }))
          }
          label={`Floating label ${i + 1} (${LANG_NAMES[lang]})`}
          placeholder={lang === 'en' ? 'Floating label' : 'Étiquette'}
        />
      ),
    }),
    stageControls: (
      <button
        type="button"
        onClick={() => openSection('video')}
        className="rounded-full border border-ink/10 bg-white px-4 py-2 text-xs font-bold text-navy shadow-soft transition hover:border-accent/40 hover:text-accent"
      >
        {detail.video ? 'Change or remove the video' : 'Add a course video or a YouTube link'}
      </button>
    ),
    // Sessions, length, group size and age are all set under Course basics
    onFact: () => openSection('basics'),
  };

  return (
    <form
      action={upsertCourse}
      onChange={() => setDirty(true)}
      // A required setting left empty (summer prices) stops the save: open
      // its section so the browser can point at it, and say why
      onInvalidCapture={(e) => {
        const section = (e.target as HTMLElement).closest<HTMLElement>('section[data-section]')?.dataset.section;
        if (section) openSection(section as SectionId);
        setProblem('Fill in the fields marked in the settings, then save again.');
      }}
      onSubmit={(e) => {
        if (!draft.title.en.trim()) {
          e.preventDefault();
          setLang('en');
          setProblem('Give the course a title in English before saving.');
        } else if (badLink) {
          e.preventDefault();
          openSection('video');
          setProblem('The YouTube link is not a YouTube video link. Fix it or clear it before saving.');
        } else {
          setProblem(null);
        }
      }}
      className="fixed inset-0 z-40 flex flex-col bg-surface text-ink"
    >
      <input type="hidden" name="existingSlug" value={isNew ? '' : course.slug} />
      {(['en', 'fr'] as const).map((l) => (
        <div key={l} hidden>
          <input type="hidden" name={`title_${l}`} value={draft.title[l]} />
          <input type="hidden" name={`tagline_${l}`} value={draft.tagline[l]} />
          <input type="hidden" name={`description_${l}`} value={draft.description[l]} />
          <input type="hidden" name={`outcome_${l}`} value={draft.outcome[l]} />
          <input type="hidden" name={`skills_${l}`} value={skillLines(draft.skills, l)} />
          {draft.highlights.map((h, i) => (
            <span key={i}>
              <input type="hidden" name={`highlight${i}_title_${l}`} value={h.title[l]} />
              <input type="hidden" name={`highlight${i}_text_${l}`} value={h.text[l]} />
            </span>
          ))}
        </div>
      ))}
      {draft.highlights.map((h, i) => (
        <input key={i} type="hidden" name={`highlight${i}_icon`} value={h.icon} />
      ))}
      <input type="hidden" name="tools" value={draft.tools.map((t) => t.text.trim()).filter(Boolean).join(', ')} />

      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-ink/10 bg-white px-4 py-3 sm:px-6">
        <Link
          href={backHref}
          onClick={(e) => {
            if (unsaved && !window.confirm('Leave without saving? Your changes will be lost.')) e.preventDefault();
          }}
          className="inline-flex items-center gap-2 rounded-full px-2 py-1 text-sm font-semibold text-stone transition hover:bg-slate-100 hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          {station ? `${station.name} page` : 'Courses'}
        </Link>
        <span className="min-w-0 flex-1 truncate font-display text-base font-bold text-navy">
          {draft.title.en || (isNew ? (summer ? 'New summer course' : 'New course') : 'Untitled course')}
        </span>

        <div role="group" aria-label="Language shown" className="flex rounded-full bg-slate-100 p-1">
          {(['en', 'fr'] as const).map((l) => (
            <button
              key={l}
              type="button"
              aria-pressed={lang === l}
              onClick={() => setLang(l)}
              className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                lang === l ? 'bg-white text-navy shadow-sm' : 'text-stone hover:text-ink'
              }`}
            >
              {LANG_NAMES[l]}
            </button>
          ))}
        </div>

        <span className={`text-xs font-semibold ${unsaved || isNew ? 'text-amber-700' : 'text-emerald-700'}`} aria-live="polite">
          {videoBusy ? 'Preparing the video...' : unsaved ? 'Unsaved changes' : isNew ? 'Not added yet' : 'Everything is saved'}
        </span>
        <PendingSubmitButton
          disabled={videoBusy}
          className="rounded-full bg-ink px-5 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-stone/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isNew ? 'Add course' : 'Save'}
        </PendingSubmitButton>
      </header>

      {problem ? (
        <p role="alert" className="shrink-0 border-b border-red-100 bg-red-50 px-6 py-2 text-sm font-semibold text-red-700">
          {problem}
        </p>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:overflow-hidden">
        <div className="relative overflow-x-hidden px-6 pb-16 pt-6 md:px-10 lg:overflow-y-auto lg:px-12">
          <div className="pointer-events-none absolute -right-40 top-10 h-[36rem] w-[36rem] rounded-full bg-[#e8efff]/70 blur-3xl" />
          <p className="relative mx-auto mb-8 max-w-6xl text-xs text-stone">
            Click any text on the page to change it, in {LANG_NAMES[lang]}. The rest is in the settings
            {' '}
            <span className="hidden lg:inline">on the right</span>
            <span className="lg:hidden">below</span>.
          </p>
          {station ? (
            <p className="relative mx-auto -mt-4 mb-8 max-w-6xl rounded-xl border border-accent/20 bg-white/80 px-4 py-3 text-sm text-ink">
              On the site this course is a tab of the{' '}
              <Link href={station.href} className="font-semibold text-accent underline-offset-2 hover:underline">
                {station.name} page
              </Link>
              . The tab shows its title, tagline, description, end-of-year outcome, skills, sessions and colour. The floating
              labels and tools are not shown there, and the page&apos;s video is set on the {station.name} page.
            </p>
          ) : null}
          <NextIntlClientProvider locale={lang} messages={previewMessages[lang]} timeZone="Africa/Tunis">
            <CourseDetail course={detail} labels={labels[lang]} edit={edit} />
          </NextIntlClientProvider>
        </div>

        <aside className="space-y-3 border-t border-ink/10 bg-white px-4 py-5 lg:overflow-y-auto lg:border-l lg:border-t-0">
          <p className="px-1 text-xs font-bold uppercase tracking-[0.2em] text-stone">Settings</p>

          <Section
            id="basics"
            title="Course basics"
            hint="Age group, sessions, summer school"
            swatch="#3d7fff"
            tint="bg-[#eef4ff]"
            open={openSections.has('basics')}
            onToggle={toggleSection}
            sectionRef={(el) => {
              sections.current.basics = el;
            }}
          >
            <div>
              <FieldLabel htmlFor="ageGroupSlug">Age group</FieldLabel>
              <select
                id="ageGroupSlug"
                name="ageGroupSlug"
                value={ageGroupSlug}
                onChange={(e) => setAgeGroupSlug(e.target.value)}
                required
                className={inputClass}
              >
                {ageGroups.map((group) => (
                  <option key={group.slug} value={group.slug}>
                    {group.label.en}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-stone">This course, its content, sessions and price apply to this age group only.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="sessions">Sessions</FieldLabel>
                <input
                  id="sessions"
                  name="sessions"
                  type="number"
                  min={0}
                  value={sessions}
                  onChange={(e) => setSessions(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <FieldLabel htmlFor="sessionHours">Hours each</FieldLabel>
                <input
                  id="sessionHours"
                  name="sessionHours"
                  type="number"
                  min={0.5}
                  step="0.5"
                  value={sessionHours}
                  onChange={(e) => setSessionHours(e.target.value)}
                  placeholder={`${standardSessionHours} (standard)`}
                  className={inputClass}
                />
              </div>
            </div>
            <p className="text-xs text-stone">
              Empty hours use the standard length. The standard length and the group size are set on the{' '}
              <Link href="/admin/pricing" className="underline">
                Pricing
              </Link>{' '}
              page.
            </p>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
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
                Shown on the site and in the parent portal only while the summer school is open, and billed monthly or for the whole
                season. Groups and season dates are on the{' '}
                <Link href="/admin/summer-school" className="underline">
                  Summer school
                </Link>{' '}
                page.
              </p>
            </div>
          </Section>

          <Section
            id="prices"
            title="Prices"
            hint={summer ? 'Monthly and full season' : override ? 'Own prices for this course' : `${ageGroup?.label.en ?? 'Age group'} default prices`}
            swatch="#ff8c42"
            tint="bg-[#fff4ea]"
            open={openSections.has('prices')}
            onToggle={toggleSection}
            sectionRef={(el) => {
              sections.current.prices = el;
            }}
          >
            <input type="hidden" name="pricingCurrency" value={override?.currency ?? 'TND'} />
            {summer ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <FieldLabel htmlFor="amount_MONTHLY">Monthly (TND)</FieldLabel>
                  <input id="amount_MONTHLY" name="amount_MONTHLY" type="number" min={0} step="0.01" required defaultValue={override?.MONTHLY ?? ''} className={inputClass} />
                </div>
                <div>
                  <FieldLabel htmlFor="amount_SEASON">Full season (TND)</FieldLabel>
                  <input id="amount_SEASON" name="amount_SEASON" type="number" min={0} step="0.01" required defaultValue={override?.SEASON ?? ''} className={inputClass} />
                </div>
              </div>
            ) : (
              <div>
                {/* Flat siblings so peer-checked can hide the fields below */}
                <input
                  id="useDefaultPricing"
                  type="checkbox"
                  name="useDefaultPricing"
                  defaultChecked={!override}
                  className="peer mr-2 h-4 w-4 rounded border-ink/20 align-middle accent-accent"
                />
                <label htmlFor="useDefaultPricing" className="align-middle text-sm font-semibold text-ink">
                  Use {ageGroup?.label.en ?? 'the age group'}&apos;s default prices
                </label>
                <p className="mt-1 text-xs text-stone">
                  Defaults are set per age group on the{' '}
                  <Link href="/admin/pricing" className="underline">
                    Pricing
                  </Link>{' '}
                  page. Untick to give this course its own prices.
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2 peer-checked:hidden">
                  {(
                    [
                      ['amount_MONTHLY', 'Monthly', override?.MONTHLY],
                      ['amount_QUARTERLY', '3 months', override?.QUARTERLY],
                      ['amount_YEARLY', 'Full year', override?.YEARLY],
                    ] as const
                  ).map(([name, label, value]) => (
                    <div key={name}>
                      <FieldLabel htmlFor={name}>{label}</FieldLabel>
                      <input id={name} name={name} type="number" min={0} step="0.01" defaultValue={value ?? ''} className={inputClass} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Section>

          <Section
            id="video"
            title="Video"
            hint={video.attached ? 'Uploaded video' : youTube ? 'YouTube link' : 'None, the robot is shown'}
            swatch="#ef4444"
            tint="bg-[#fff0f0]"
            open={openSections.has('video')}
            onToggle={toggleSection}
            sectionRef={(el) => {
              sections.current.video = el;
            }}
          >
            <CourseVideoField
              videoFile={course.videoFile}
              videoPoster={course.videoPoster}
              videoPortrait={course.videoPortrait}
              videoUrl={course.videoUrl}
              onBusyChange={setVideoBusy}
              onChange={setVideo}
            />
          </Section>

          <Section
            id="card"
            title="Course card"
            hint="How the course looks in its age group's list"
            swatch="#6c5ce7"
            tint="bg-[#f3f0ff]"
            open={openSections.has('card')}
            onToggle={toggleSection}
            sectionRef={(el) => {
              sections.current.card = el;
            }}
          >
            <LangPair
              label="Label over the picture (empty hides it)"
              name="category"
              value={course.category}
              lang={lang}
              placeholder={{ en: 'Emotions', fr: 'Émotions' }}
            />
            <LangPair
              label="Short summary (one line)"
              name="summary"
              value={course.summary}
              lang={lang}
              placeholder={{ en: 'Learn to recognize and express emotions.', fr: 'Apprendre à reconnaître et exprimer ses émotions.' }}
            />
            <CourseIconPreview initialIcon={course.icon} initialColor={course.color} image={course.image} />
            <div>
              <FieldLabel htmlFor="image">Picture (replaces the drawing, wide images work best)</FieldLabel>
              <input id="image" name="image" type="file" accept="image/*" className="block w-full text-sm text-ink" />
            </div>
          </Section>

          <Section
            id="google"
            title="Google search"
            hint="Title and description in search results"
            swatch="#10b981"
            tint="bg-[#ecfaf3]"
            open={openSections.has('google')}
            onToggle={toggleSection}
            sectionRef={(el) => {
              sections.current.google = el;
            }}
          >
            <p className="text-xs text-stone">Empty uses the course title and description.</p>
            <LangPair label="Page title (about 60 characters)" name="seoTitle" value={course.seoTitle} lang={lang} />
            <LangPair label="Description (about 155 characters)" name="seoDescription" value={course.seoDescription} lang={lang} multiline />
          </Section>
        </aside>
      </div>
    </form>
  );
}
