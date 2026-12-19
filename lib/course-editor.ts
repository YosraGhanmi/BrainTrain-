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
