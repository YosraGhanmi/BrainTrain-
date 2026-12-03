import type {
  AgeGroupEntry,
  HolidayCamp,
  HolidayCampCourse,
  HolidayCampCourseColor,
  HolidayCampOffer,
  HolidayCampSeason,
  HolidayCampWeek,
  LocalizedString,
} from './types';
import type { AppLocale } from '@/i18n/routing';

export const CAMP_SEASONS: { value: HolidayCampSeason; label: string; fr: string }[] = [
  { value: 'winter', label: 'Winter', fr: 'Hiver' },
  { value: 'spring', label: 'Spring', fr: 'Printemps' },
  { value: 'summer', label: 'Summer', fr: 'Été' },
  { value: 'autumn', label: 'Autumn', fr: 'Automne' },
];

// The course cards' colours, as on the poster: light on the left, deeper on
// the right
export const COURSE_COLORS: Record<HolidayCampCourseColor, { label: string; from: string; to: string; ring: string }> = {
  blue: { label: 'Blue', from: '#3b82f6', to: '#60a5fa', ring: '#93c5fd' },
  purple: { label: 'Purple', from: '#7c3aed', to: '#a78bfa', ring: '#c4b5fd' },
  teal: { label: 'Turquoise', from: '#06b6d4', to: '#5eead4', ring: '#99f6e4' },
  orange: { label: 'Orange', from: '#f97316', to: '#fdba74', ring: '#fed7aa' },
  pink: { label: 'Pink', from: '#db2777', to: '#f9a8d4', ring: '#fbcfe8' },
  green: { label: 'Green', from: '#16a34a', to: '#86efac', ring: '#bbf7d0' },
};
export const isCourseColor = (value: unknown): value is HolidayCampCourseColor =>
  typeof value === 'string' && value in COURSE_COLORS;

// Each season's own look: the page and popup background, and the colour of
// the big headings and the register button. The admin can override both.
export const SEASON_COLORS: Record<HolidayCampSeason, { background: string; highlight: string }> = {
  winter: { background: '#2563eb', highlight: '#fbbf24' },
  spring: { background: '#15803d', highlight: '#fde68a' },
  summer: { background: '#0e7490', highlight: '#fb923c' },
  autumn: { background: '#9a3412', highlight: '#fcd34d' },
};

const HEX = /^#[0-9a-f]{6}$/i;
export const isHexColor = (value: unknown): value is string => typeof value === 'string' && HEX.test(value);

export function campColors(camp: Pick<HolidayCamp, 'season' | 'colors'>): { background: string; highlight: string } {
  const fallback = SEASON_COLORS[camp.season];
  return {
    background: isHexColor(camp.colors.background) ? camp.colors.background : fallback.background,
    highlight: isHexColor(camp.colors.highlight) ? camp.colors.highlight : fallback.highlight,
  };
}

const L = (fr: string, en: string): LocalizedString => ({ fr, en });
const EMPTY: LocalizedString = { en: '', fr: '' };
const offer = (courseId: string, ageGroupSlug: string, price: number, startTime = '08:30', endTime = '12:30'): HolidayCampOffer => ({
  courseId,
  ageGroupSlug,
  price,
  startTime,
  endTime,
});

// The winter 2026 booklet, so the page starts filled in
export const DEFAULT_HOLIDAY_CAMP: HolidayCamp = {
  enabled: false,
  season: 'winter',
  title: L("Vacances d'hiver", 'Winter holidays'),
  popupMessage: L('Inscriptions ouvertes', 'Registration open'),
  intro: L(
    "Cinq matinées pour construire, programmer et inventer. Choisissez le cours, puis le groupe d'âge de votre enfant : l'équipe vous rappelle pour confirmer la place.",
    "Five mornings of building, coding and inventing. Pick the course, then your child's age group: the team calls you back to confirm the place.",
  ),
  illustration: '/holiday-camp/winter-illustration.png',
  weeks: [
    { label: L('Groupe 1', 'Group 1'), startDate: '2026-12-14', endDate: '2026-12-18', toBeConfirmed: false },
    { label: L('Groupe 2', 'Group 2'), startDate: '2026-12-21', endDate: '2026-12-25', toBeConfirmed: true },
  ],
  courses: [
    {
      id: 'python',
      title: L('Python', 'Python'),
      subtitle: L('Crée tes propres projets', 'Build your own projects'),
      color: 'blue',
      icon: '/holiday-camp/icon-python.png',
    },
    {
      id: 'electronique-3d',
      title: L('Électronique & 3D', 'Electronics & 3D'),
      subtitle: L('Circuits et impression 3D', 'Circuits and 3D printing'),
      color: 'purple',
      icon: '/holiday-camp/icon-electronics.png',
    },
    {
      id: 'robotique',
      title: L('Robotique', 'Robotics'),
      subtitle: L('Construis ton robot', 'Build your robot'),
      color: 'teal',
      icon: '/holiday-camp/icon-robotics.png',
    },
  ],
  // The booklet's prices and hours
  offers: [
    offer('python', '14-18', 210, '09:00'),
    offer('electronique-3d', '6-9', 200),
    offer('electronique-3d', '10-13', 200),
    offer('robotique', '4-5', 190),
    offer('robotique', '6-9', 200),
    offer('robotique', '10-13', 200),
  ],
  colors: { background: '', highlight: '' },
};

// ---- Reading what is stored -------------------------------------------------

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

function text(value: unknown, fallback: LocalizedString = EMPTY): LocalizedString {
  if (value && typeof value === 'object') {
    const v = value as Partial<LocalizedString>;
    const fr = typeof v.fr === 'string' ? v.fr : '';
    const en = typeof v.en === 'string' ? v.en : '';
    return { fr, en };
  }
  return fallback;
}

function readWeek(raw: any): HolidayCampWeek | null {
  if (!raw || !ISO_DATE.test(raw.startDate) || !ISO_DATE.test(raw.endDate)) return null;
  return { label: text(raw.label), startDate: raw.startDate, endDate: raw.endDate, toBeConfirmed: raw.toBeConfirmed === true };
}

function readCourse(raw: any): HolidayCampCourse | null {
  if (!raw || typeof raw.id !== 'string' || !raw.id) return null;
  const title = text(raw.title);
  if (!title.fr && !title.en) return null;
  return {
    id: raw.id,
    title,
    subtitle: text(raw.subtitle),
    color: isCourseColor(raw.color) ? raw.color : 'blue',
    icon: typeof raw.icon === 'string' ? raw.icon : '',
  };
}

function readOffer(raw: any): HolidayCampOffer | null {
  if (!raw || typeof raw.courseId !== 'string' || typeof raw.ageGroupSlug !== 'string') return null;
  return {
    courseId: raw.courseId,
    ageGroupSlug: raw.ageGroupSlug,
    price: typeof raw.price === 'number' && Number.isFinite(raw.price) && raw.price >= 0 ? raw.price : 0,
    startTime: TIME.test(raw.startTime) ? raw.startTime : '08:30',
    endTime: TIME.test(raw.endTime) ? raw.endTime : '12:30',
  };
}

// Camps saved before the price table: one row per course and age group it
// was open to, with that age group's price and hours
function legacyOffers(r: any): HolidayCampOffer[] | null {
  if (!Array.isArray(r.courses) || !r.courses.some((c: any) => Array.isArray(c?.ageGroupSlugs))) return null;
  const groups: any[] = Array.isArray(r.groups) ? r.groups : [];
  return r.courses.flatMap((c: any) =>
    (Array.isArray(c?.ageGroupSlugs) ? c.ageGroupSlugs : []).map((slug: string) => {
      const g = groups.find((x) => x?.ageGroupSlug === slug);
      return readOffer({ courseId: c.id, ageGroupSlug: slug, price: g?.price, startTime: g?.startTime, endTime: g?.endTime });
    }),
  ).filter(Boolean);
}

export function normalizeHolidayCamp(raw: unknown): HolidayCamp {
  if (!raw || typeof raw !== 'object') return DEFAULT_HOLIDAY_CAMP;
  const r = raw as any;
  const d = DEFAULT_HOLIDAY_CAMP;
  return {
    enabled: r.enabled === true,
    season: CAMP_SEASONS.some((s) => s.value === r.season) ? r.season : d.season,
    title: text(r.title, d.title),
    popupMessage: text(r.popupMessage, d.popupMessage),
    intro: text(r.intro, d.intro),
    illustration: typeof r.illustration === 'string' ? r.illustration : d.illustration,
    weeks: Array.isArray(r.weeks) ? r.weeks.map(readWeek).filter((w: HolidayCampWeek | null): w is HolidayCampWeek => w !== null) : d.weeks,
    courses: Array.isArray(r.courses) ? r.courses.map(readCourse).filter((c: HolidayCampCourse | null): c is HolidayCampCourse => c !== null) : d.courses,
    offers: Array.isArray(r.offers)
      ? r.offers.map(readOffer).filter((o: HolidayCampOffer | null): o is HolidayCampOffer => o !== null)
      : (legacyOffers(r) ?? d.offers),
    colors: {
      background: isHexColor(r.colors?.background) ? r.colors.background : '',
      highlight: isHexColor(r.colors?.highlight) ? r.colors.highlight : '',
    },
  };
}

// ---- For the pages ----------------------------------------------------------

export function pick(value: LocalizedString, locale: AppLocale): string {
  return (locale === 'fr' ? value.fr || value.en : value.en || value.fr) ?? '';
}

// True when the camp is switched on and has something to sign up for
export function campIsOpen(camp: HolidayCamp, ageGroups: AgeGroupEntry[]): boolean {
  return camp.enabled && camp.weeks.length > 0 && campCourses(camp, ageGroups).length > 0;
}

// The courses parents can pick, each with its rows of the price table (in
// the site's age group order). A row whose age group was deleted is dropped,
// and a course left without rows is not offered.
export function campCourses(
  camp: HolidayCamp,
  ageGroups: AgeGroupEntry[],
): { course: HolidayCampCourse; offers: { offer: HolidayCampOffer; ageGroup: AgeGroupEntry }[] }[] {
  return camp.courses
    .map((course) => ({
      course,
      offers: ageGroups.flatMap((ageGroup) => {
        const offer = camp.offers.find((o) => o.courseId === course.id && o.ageGroupSlug === ageGroup.slug);
        return offer ? [{ offer, ageGroup }] : [];
      }),
    }))
    .filter((c) => c.offers.length > 0);
}

// "Du 14 au 18 décembre" / "14 to 18 December", for the poster's date pill
export function formatCampWeekShort(week: Pick<HolidayCampWeek, 'startDate' | 'endDate'>, locale: AppLocale): string {
  const start = isoDay(week.startDate);
  const end = isoDay(week.endDate);
  const fmt = (date: Date, options: Intl.DateTimeFormatOptions) => date.toLocaleDateString(DATE_LOCALE[locale], options);
  const sameMonth = start.getMonth() === end.getMonth();
  const from = fmt(start, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'long' });
  const to = fmt(end, { day: 'numeric', month: 'long' });
  return locale === 'fr' ? `Du ${from} au ${to}` : `${from} to ${to}`;
}

const DATE_LOCALE: Record<AppLocale, string> = { en: 'en-GB', fr: 'fr-FR' };
const isoDay = (value: string) => new Date(`${value}T00:00:00`);

// "14 au 18 décembre 2026" / "14 to 18 December 2026"
export function formatCampWeek(week: Pick<HolidayCampWeek, 'startDate' | 'endDate'>, locale: AppLocale): string {
  const start = isoDay(week.startDate);
  const end = isoDay(week.endDate);
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  const sameYear = start.getFullYear() === end.getFullYear();
  const fmt = (date: Date, options: Intl.DateTimeFormatOptions) => date.toLocaleDateString(DATE_LOCALE[locale], options);
  const from = fmt(start, sameMonth ? { day: 'numeric' } : sameYear ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' });
  const to = fmt(end, { day: 'numeric', month: 'long', year: 'numeric' });
  return `${from} ${locale === 'fr' ? 'au' : 'to'} ${to}`;
}

// "8h30 à 12h30" / "8:30 to 12:30"
export function formatCampHours(group: Pick<HolidayCampOffer, 'startTime' | 'endTime'>, locale: AppLocale): string {
  const fmt = (time: string) => {
    const [h, m] = time.split(':');
    const hours = String(Number(h));
    if (locale === 'fr') return m === '00' ? `${hours}h` : `${hours}h${m}`;
    return `${hours}:${m}`;
  };
  return `${fmt(group.startTime)} ${locale === 'fr' ? 'à' : 'to'} ${fmt(group.endTime)}`;
}

// Changes whenever the admin opens a new camp, so a visitor who closed last
// season's popup still sees this one
export function campPopupKey(camp: HolidayCamp): string {
  return `${camp.season}-${camp.weeks[0]?.startDate ?? ''}-${camp.title.fr || camp.title.en}`;
}
