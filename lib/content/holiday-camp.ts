import type { AgeGroupEntry, HolidayCamp, HolidayCampBundle, HolidayCampSeason, HolidayCampWeek, LocalizedString } from './types';
import type { AppLocale } from '@/i18n/routing';

export const CAMP_SEASONS: { value: HolidayCampSeason; label: string; fr: string }[] = [
  { value: 'winter', label: 'Winter', fr: 'Hiver' },
  { value: 'spring', label: 'Spring', fr: 'Printemps' },
  { value: 'summer', label: 'Summer', fr: 'Été' },
  { value: 'autumn', label: 'Autumn', fr: 'Automne' },
];

// Each season's own look: the page and popup background, and the colour of
// the headline and buttons. The admin can override both.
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
const bundle = (ageGroupSlug: string, price: number, programme: LocalizedString[], startTime = '08:30', endTime = '12:30'): HolidayCampBundle => ({
  ageGroupSlug,
  price,
  startTime,
  endTime,
  programme,
});

// The winter 2026 booklet, so the page starts filled in
export const DEFAULT_HOLIDAY_CAMP: HolidayCamp = {
  enabled: false,
  season: 'winter',
  title: L("Vacances d'hiver", 'Winter holidays'),
  popupMessage: L('Inscriptions ouvertes', 'Registration open'),
  intro: L(
    "Cinq matinées pour construire, programmer et inventer. L'équipe vous rappelle pour confirmer la place.",
    'Five mornings of building, coding and inventing. The team calls you back to confirm the place.',
  ),
  illustration: '/holiday-camp/winter-illustration.png',
  weeks: [
    { label: L('Groupe 1', 'Group 1'), startDate: '2026-12-14', endDate: '2026-12-18', toBeConfirmed: false },
    { label: L('Groupe 2', 'Group 2'), startDate: '2026-12-21', endDate: '2026-12-25', toBeConfirmed: true },
  ],
  bundles: [
    bundle('4-5', 190, [L('Tiny Bot', 'Tiny Bot'), L('Big Lego', 'Big Lego'), L('Énergie renouvelable', 'Renewable energy')]),
    bundle('6-9', 200, [
      L('Spike Essential', 'Spike Essential'),
      L('WeDo 2.0', 'WeDo 2.0'),
      L('Programmation Scratch', 'Scratch coding'),
      L('Circuit électronique', 'Electronic circuits'),
    ]),
    bundle('10-13', 200, [
      L('Robotique Spike Prime', 'Spike Prime robotics'),
      L('Électronique Arduino', 'Arduino electronics'),
      L('Programmation', 'Coding'),
      L('Conception & impression 3D', '3D design & printing'),
    ]),
    bundle(
      '14-18',
      210,
      [
        L('Programmation Python', 'Python programming'),
        L('Variables, conditions & boucles', 'Variables, conditions & loops'),
        L('Mini-projet', 'Mini-project'),
      ],
      '09:00',
    ),
  ],
  colors: { background: '', highlight: '' },
};

// ---- Reading what is stored -------------------------------------------------

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

function text(value: unknown, fallback: LocalizedString = { en: '', fr: '' }): LocalizedString {
  if (value && typeof value === 'object') {
    const v = value as Partial<LocalizedString>;
    return { fr: typeof v.fr === 'string' ? v.fr : '', en: typeof v.en === 'string' ? v.en : '' };
  }
  return fallback;
}

function readWeek(raw: any): HolidayCampWeek | null {
  if (!raw || !ISO_DATE.test(raw.startDate) || !ISO_DATE.test(raw.endDate)) return null;
  return { label: text(raw.label), startDate: raw.startDate, endDate: raw.endDate, toBeConfirmed: raw.toBeConfirmed === true };
}

function readBundle(raw: any): HolidayCampBundle | null {
  if (!raw || typeof raw.ageGroupSlug !== 'string' || !raw.ageGroupSlug) return null;
  return {
    ageGroupSlug: raw.ageGroupSlug,
    price: typeof raw.price === 'number' && Number.isFinite(raw.price) && raw.price >= 0 ? raw.price : 0,
    startTime: TIME.test(raw.startTime) ? raw.startTime : '08:30',
    endTime: TIME.test(raw.endTime) ? raw.endTime : '12:30',
    programme: Array.isArray(raw.programme) ? raw.programme.map((p: unknown) => text(p)).filter((p: LocalizedString) => p.fr || p.en) : [],
  };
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
    // Camps saved before bundles (with courses and a price table) start
    // again from the booklet's age groups
    bundles: Array.isArray(r.bundles)
      ? r.bundles.map(readBundle).filter((b: HolidayCampBundle | null): b is HolidayCampBundle => b !== null)
      : d.bundles,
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

// The camp's age groups, in the site's order, each with its bundle. A bundle
// whose age group was deleted is dropped.
export function campBundles(camp: HolidayCamp, ageGroups: AgeGroupEntry[]): { bundle: HolidayCampBundle; ageGroup: AgeGroupEntry }[] {
  return ageGroups.flatMap((ageGroup) => {
    const found = camp.bundles.find((b) => b.ageGroupSlug === ageGroup.slug);
    return found ? [{ bundle: found, ageGroup }] : [];
  });
}

// True when the camp is switched on and has something to sign up for
export function campIsOpen(camp: HolidayCamp, ageGroups: AgeGroupEntry[]): boolean {
  return camp.enabled && camp.weeks.length > 0 && campBundles(camp, ageGroups).length > 0;
}

const DATE_LOCALE: Record<AppLocale, string> = { en: 'en-GB', fr: 'fr-FR' };
const isoDay = (value: string) => new Date(`${value}T00:00:00`);

// "Du 14 au 18 décembre" / "14 to 18 December"
export function formatCampWeekShort(week: Pick<HolidayCampWeek, 'startDate' | 'endDate'>, locale: AppLocale): string {
  const start = isoDay(week.startDate);
  const end = isoDay(week.endDate);
  const fmt = (date: Date, options: Intl.DateTimeFormatOptions) => date.toLocaleDateString(DATE_LOCALE[locale], options);
  const sameMonth = start.getMonth() === end.getMonth();
  const from = fmt(start, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'long' });
  const to = fmt(end, { day: 'numeric', month: 'long' });
  return locale === 'fr' ? `Du ${from} au ${to}` : `${from} to ${to}`;
}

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
export function formatCampHours(times: Pick<HolidayCampBundle, 'startTime' | 'endTime'>, locale: AppLocale): string {
  const fmt = (time: string) => {
    const [h, m] = time.split(':');
    const hours = String(Number(h));
    if (locale === 'fr') return m === '00' ? `${hours}h` : `${hours}h${m}`;
    return `${hours}:${m}`;
  };
  return `${fmt(times.startTime)} ${locale === 'fr' ? 'à' : 'to'} ${fmt(times.endTime)}`;
}

// Changes whenever the admin opens a new camp, so a visitor who closed last
// season's popup still sees this one
export function campPopupKey(camp: HolidayCamp): string {
  return `${camp.season}-${camp.weeks[0]?.startDate ?? ''}-${camp.title.fr || camp.title.en}`;
}
