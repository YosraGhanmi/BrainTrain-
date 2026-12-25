import type { LucideIcon } from 'lucide-react';
import { readContent } from './content/store';
import { getIcon } from './content/icons';
import { offeredCourses } from './content/summer';
import type { AppLocale } from '@/i18n/routing';

export type CurriculumPhase = {
  title: string;
  points: string[];
};

export type CourseHighlight = { icon: string; title: string; text: string };

export type Course = {
  slug: string;
  title: string;
  icon: LucideIcon;
  color: string;
  description: string;
  sessions: number;
  price: number;
  ageGroupSlug: string;
  category: string;
  summary: string;
  videoUrl?: string;
  videoFile?: string;
  videoPoster?: string;
  videoPortrait?: boolean;
  image?: string;
  curriculum?: CurriculumPhase[];
  sessionHours?: number;
  tagline: string;
  highlights: CourseHighlight[];
  outcome: string;
  skills: string[];
  tools: string[];
  seoTitle: string;
  seoDescription: string;
  summer?: boolean;
};

export type AgeGroup = {
  slug: string;
  label: string;
  description: string;
  icon: LucideIcon;
  image: string;
  stage: string;
  // Shown as one page with its courses as tabs (see components/station)
  singlePage: boolean;
};

// A "kind" of course — e.g. "Robotique" — collapsed across every age group
// that offers it, since each age group has its own independent Course entry
// (own description, sessions, price) sharing only the title/icon/color.
// `icon` stays a raw string name (not a resolved component) since CourseKind
// values get passed as props into client components — a resolved LucideIcon
// component reference can't cross the server/client boundary.
export type CourseKind = {
  slug: string;
  title: string;
  icon: string;
  color: string;
  variants: Course[];
};

const COMBINING_MARKS = new RegExp('[\\u0300-\\u036f]', 'g');

function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Content is admin-editable at runtime (see lib/content/store.ts), so these
// are read fresh on every request rather than exported as static constants.
// Summer courses are left out while the summer school is closed.

export async function getCourses(locale: AppLocale): Promise<Course[]> {
  return offeredCourses(await readContent()).map((c) => ({
    ...c,
    title: c.title[locale] || c.title.en,
    description: c.description[locale] || c.description.en,
    category: c.category[locale] || c.category.en,
    summary: c.summary[locale] || c.summary.en,
    tagline: c.tagline[locale] || c.tagline.en,
    highlights: c.highlights.map((h) => ({
      icon: h.icon,
      title: h.title[locale] || h.title.en,
      text: h.text[locale] || h.text.en,
    })),
    outcome: c.outcome[locale] || c.outcome.en,
    skills: c.skills.map((s) => s[locale] || s.en).filter(Boolean),
    seoTitle: c.seoTitle[locale] || c.seoTitle.en,
    seoDescription: c.seoDescription[locale] || c.seoDescription.en,
    icon: getIcon(c.icon),
    curriculum: c.curriculum?.map((phase) => ({
      title: phase.title[locale] || phase.title.en,
      points: phase.points.map((point) => point[locale] || point.en),
    })),
  }));
}

export async function getAgeGroups(locale: AppLocale): Promise<AgeGroup[]> {
  return (await readContent()).ageGroups.map((g) => ({
    ...g,
    label: g.label[locale] || g.label.en,
    description: g.description[locale] || g.description.en,
    stage: g.stage[locale] || g.stage.en,
    icon: getIcon(g.icon),
  }));
}

export async function getCourse(slug: string, locale: AppLocale): Promise<Course | undefined> {
  return (await getCourses(locale)).find((course) => course.slug === slug);
}

export async function getAgeGroup(slug: string, locale: AppLocale): Promise<AgeGroup | undefined> {
  return (await getAgeGroups(locale)).find((group) => group.slug === slug);
}

export async function getCoursesForAgeGroup(group: AgeGroup, locale: AppLocale): Promise<Course[]> {
  return (await getCourses(locale)).filter((c) => c.ageGroupSlug === group.slug);
}

export async function getCourseKinds(locale: AppLocale): Promise<CourseKind[]> {
  const kinds = new Map<string, CourseKind>();
  const resolved = await getCourses(locale);
  offeredCourses(await readContent()).forEach((raw, i) => {
    // Slugs are generated from the English title so they stay stable across
    // locales regardless of which language is currently being viewed.
    const slug = slugifyTitle(raw.title.en);
    const existing = kinds.get(slug);
    if (existing) {
      existing.variants.push(resolved[i]);
    } else {
      kinds.set(slug, { slug, title: resolved[i].title, icon: raw.icon, color: raw.color, variants: [resolved[i]] });
    }
  });
  return Array.from(kinds.values());
}

export async function getCourseKind(slug: string, locale: AppLocale): Promise<CourseKind | undefined> {
  return (await getCourseKinds(locale)).find((kind) => kind.slug === slug);
}
