import type { Metadata } from 'next';
import Navbar from '@/components/navbar/Navbar';
import Footer from '@/components/footer/Footer';
import CampDecor from '@/components/holiday-camp/CampDecor';
import CampHero from '@/components/holiday-camp/CampHero';
import { posterFont } from '@/components/holiday-camp/font';
import { submitCampRegistration } from '@/lib/holiday-camp/actions';
import { captchaSiteKey } from '@/lib/captcha/turnstile';
import { readContent } from '@/lib/content/store';
import {
  COURSE_COLORS,
  campColors,
  campCourses,
  campIsOpen,
  formatCampHours,
  formatCampWeek,
  formatCampWeekShort,
  pick,
} from '@/lib/content/holiday-camp';
import type { AppLocale } from '@/i18n/routing';
import { absoluteUrl, localeAlternates } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(props: { params: Promise<{ locale: AppLocale }> }): Promise<Metadata> {
  const { locale } = await props.params;
  const camp = (await readContent()).holidayCamp;
  const name = camp.enabled ? pick(camp.title, locale) : locale === 'fr' ? 'Stage de vacances' : 'Holiday camp';
  const title = `${name} | Braintrain Academy`;
  const description = camp.enabled ? `${pick(camp.popupMessage, locale)}. ${pick(camp.intro, locale)}` : name;
  const url = absoluteUrl(locale, '/stage');
  return {
    title,
    description,
    alternates: { canonical: url, languages: localeAlternates('/stage') },
    openGraph: { title, description, url, type: 'website', ...(camp.illustration ? { images: [camp.illustration] } : {}) },
  };
}

// The holiday camp's page: the poster, which is the sign-up form itself
export default async function HolidayCampPage(props: {
  params: Promise<{ locale: AppLocale }>;
  searchParams: Promise<{ sent?: string; error?: string; group?: string; course?: string }>;
}) {
  const { locale } = await props.params;
  const searchParams = await props.searchParams;
  const isFr = locale === 'fr';
  const content = await readContent();
  const camp = content.holidayCamp;
  const colors = campColors(camp);

  const offered = campCourses(camp, content.ageGroups);
  const courses = offered.map(({ course, offers }) => ({
    id: course.id,
    title: pick(course.title, locale),
    subtitle: pick(course.subtitle, locale),
    icon: course.icon,
    ...COURSE_COLORS[course.color],
    groupSlugs: offers.map((o) => o.ageGroup.slug),
    offers: Object.fromEntries(
      offers.map(({ offer, ageGroup }) => [ageGroup.slug, { hours: formatCampHours(offer, locale), price: `${offer.price} DT` }]),
    ),
  }));
  // The site's age groups that appear in the price table
  const groups = content.ageGroups
    .filter((ageGroup) => offered.some((c) => c.offers.some((o) => o.ageGroup.slug === ageGroup.slug)))
    .map((ageGroup) => ({
      slug: ageGroup.slug,
      label: pick(ageGroup.label, locale),
      short: ageGroup.minAge !== null && ageGroup.maxAge !== null ? `${ageGroup.minAge}-${ageGroup.maxAge}` : ageGroup.slug,
      minAge: ageGroup.minAge,
      maxAge: ageGroup.maxAge,
    }));
  const weeks = camp.weeks.map((week) => ({
    label: pick(week.label, locale),
    dates: formatCampWeek(week, locale),
    pill: formatCampWeekShort(week, locale),
    toBeConfirmed: week.toBeConfirmed,
  }));

  return (
    <div className={`${posterFont.variable} flex min-h-screen flex-col bg-surface text-ink`}>
      <Navbar overHero lightLogo />
      <main className="relative flex-1 overflow-hidden text-white">
        <CampDecor season={camp.season} background={colors.background} />
        <CampHero
          locale={locale}
          isFr={isFr}
          open={campIsOpen(camp, content.ageGroups)}
          title={pick(camp.title, locale)}
          headline={pick(camp.popupMessage, locale)}
          illustration={camp.illustration}
          submitAction={submitCampRegistration}
          courses={courses}
          groups={groups}
          weeks={weeks}
          preselectedCourse={searchParams.course}
          preselectedGroup={searchParams.group}
          sent={searchParams.sent}
          error={searchParams.error}
          colors={colors}
          captchaSiteKey={captchaSiteKey()}
        />
      </main>
      <Footer />
    </div>
  );
}
