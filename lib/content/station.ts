// Pure helpers for the age groups' station names, usable on the client too.

// "Station 3 · Engineer" → { station: 'Station 3', name: 'Engineer' }. A name
// without the " · " separator is all station, with no name.
export function splitStage(stage: string): { station: string; name: string } {
  const at = stage.indexOf('·');
  if (at < 0) return { station: stage.trim(), name: '' };
  return { station: stage.slice(0, at).trim(), name: stage.slice(at + 1).trim() };
}

// "10-13 years" → "10–13", for the big numbers on an age group's page
export function ageSpan(minAge: number | null, maxAge: number | null, label: string): string {
  if (minAge !== null && maxAge !== null) return `${minAge}–${maxAge}`;
  return label.replace(/\s*(years|ans)\s*$/i, '').replace('-', '–');
}

// The course's slug without its age group's ("robotique-10-13" → "robotique"),
// the key that picks its tab on a station page
export function courseKey(slug: string, ageGroupSlug: string): string {
  const suffix = `-${ageGroupSlug}`;
  return slug.endsWith(suffix) && slug.length > suffix.length ? slug.slice(0, -suffix.length) : slug;
}

const engineerOrder = ['robotique', 'programmation', 'electronique', 'impression-design-3d', 'entrepreneuriat'];

// Keep the public page, structured data and admin previews in the same order.
// New courses follow the named ones in their original order.
export function stationCourses<T extends { slug: string; ageGroupSlug: string; summer?: boolean }>(
  courses: T[],
  slug: string,
): T[] {
  const group = courses.filter((course) => course.ageGroupSlug === slug && !course.summer);
  if (slug !== '10-13') return group;
  const rank = (course: T) => {
    const index = engineerOrder.indexOf(courseKey(course.slug, slug));
    return index < 0 ? engineerOrder.length : index;
  };
  return group.sort((a, b) => rank(a) - rank(b));
}

// Where a course's own page is: in its station page's tabs when its age
// group is shown as one page (summer courses keep their own page)
export function coursePath(
  course: { slug: string; ageGroupSlug: string; summer?: boolean },
  groups: { slug: string; singlePage: boolean }[],
): string {
  const single = !course.summer && groups.some((g) => g.slug === course.ageGroupSlug && g.singlePage);
  return single
    ? `/courses/${course.ageGroupSlug}?course=${encodeURIComponent(courseKey(course.slug, course.ageGroupSlug))}#courses`
    : `/course/${course.slug}?age=${course.ageGroupSlug}`;
}

// 2 → "2h", 1.5 → "1h30"
export function formatHours(h: number): string {
  return Number.isInteger(h) ? `${h}h` : `${Math.floor(h)}h${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
}

// The session length of a station's courses for its hero: one value when
// they all agree, else the range ("1h30–2h")
export function sessionLengthSpan(courseHours: number[], standard: number): string {
  if (courseHours.length === 0) return formatHours(standard);
  const min = Math.min(...courseHours);
  const max = Math.max(...courseHours);
  return min === max ? formatHours(min) : `${formatHours(min)}–${formatHours(max)}`;
}
