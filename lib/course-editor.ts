import type { AgeGroupEntry, CourseEntry } from './content/types';
import type { DbPricingRule, PlanType } from './db/pricing';

export type CourseOverride = Partial<Record<PlanType, number>> & { currency: string };

export function courseOverrides(rules: DbPricingRule[]) {
  const overrides: Record<string, CourseOverride> = Object.create(null);
  for (const rule of rules) {
    if (!rule.courseSlug) continue;
    const override = overrides[rule.courseSlug] ??= { currency: rule.currency };
    override[rule.planType] = rule.amount;
  }
  return { ...overrides };
}

export function newCourse(ageGroups: AgeGroupEntry[], summer: boolean, ageGroup?: string): CourseEntry {
  return {
    slug: '',
    title: { en: '', fr: '' },
    icon: 'Bot',
    color: '#3d7fff',
    description: { en: '', fr: '' },
    sessions: 0,
    price: 0,
    ageGroupSlug: ageGroups.find((g) => g.slug === ageGroup)?.slug ?? ageGroups[0]?.slug ?? '',
    category: { en: '', fr: '' },
    summary: { en: '', fr: '' },
    tagline: { en: '', fr: '' },
    highlights: [],
    outcome: { en: '', fr: '' },
    skills: [],
    technologies: [],
    tools: [],
    seoTitle: { en: '', fr: '' },
    seoDescription: { en: '', fr: '' },
    summer: summer || undefined,
  };
}

// Skills are typed in pairs (English and French) in the course editor but
// saved as one field per language, one skill per line, paired by line. A
// skill missing in one language borrows the other's words so the lines stay
// paired; a skill empty in both is dropped.
export function skillLines(skills: { en: string; fr: string }[], lang: 'en' | 'fr'): string {
  const other = lang === 'en' ? 'fr' : 'en';
  return skills
    .filter((s) => s.en.trim() || s.fr.trim())
    .map((s) => (s[lang].trim() || s[other].trim()).replace(/\s+/g, ' '))
    .join('\n');
}
