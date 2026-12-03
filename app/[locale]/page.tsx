import Navbar from '@/components/navbar/Navbar';
import HeroSection from '@/components/hero/HeroSection';
import PartnersSection from '@/components/partners/PartnersSection';
import QuickStats from '@/components/stats/QuickStats';
import ProgramsSection from '@/components/programs/ProgramsSection';
import StatsSection from '@/components/stats/StatsSection';
import MilestonesSection from '@/components/timeline/MilestonesSection';
import MethodSection from '@/components/method/MethodSection';
import ContactSection from '@/components/contact/ContactSection';
import { captchaSiteKey } from '@/lib/captcha/turnstile';
import FaqSection from '@/components/faq/FaqSection';
import Footer from '@/components/footer/Footer';
import { readContent } from '@/lib/content/store';
import { getRegisterHref } from '@/lib/preinscription/actions';
import HolidayCampPopup from '@/components/holiday-camp/HolidayCampPopup';
import { campColors, campIsOpen, campPopupKey, formatCampWeekShort, pick } from '@/lib/content/holiday-camp';
import { posterFont } from '@/components/holiday-camp/font';
import type { AppLocale } from '@/i18n/routing';

export const dynamic = 'force-dynamic';

export default async function Home(props: { params: Promise<{ locale: AppLocale }> }) {
  const { locale } = await props.params;
  const content = await readContent();
  const registerHref = await getRegisterHref();
  const camp = content.holidayCamp;
  const isFr = locale === 'fr';

  return (
    <div className={`${posterFont.variable} min-h-screen bg-surface text-ink`}>
      <Navbar overHero />
      <main>
        <HeroSection registerHref={registerHref} video={content.heroVideo} text={content.heroText} />
        <ProgramsSection programs={content.programs} />
        <QuickStats quickStats={content.stats} />
        <StatsSection achievementsImages={content.achievementsImages} />
        <MilestonesSection milestones={content.timeline} intro={content.timelineIntro} />
        <MethodSection method={content.method} />
        <PartnersSection logos={content.sponsors} />
        <ContactSection contact={content.contact} captchaSiteKey={captchaSiteKey()} />
        <FaqSection faq={content.faq} />
      </main>
      <Footer />
      {campIsOpen(camp, content.ageGroups) ? (
        <HolidayCampPopup
          popupKey={campPopupKey(camp)}
          season={camp.season}
          title={pick(camp.title, locale)}
          message={pick(camp.popupMessage, locale)}
          weeks={camp.weeks.map(
            (week) => `${formatCampWeekShort(week, locale)}${week.toBeConfirmed ? (isFr ? ' (à confirmer)' : ' (to be confirmed)') : ''}`,
          )}
          illustration={camp.illustration}
          href={isFr ? '/fr/stage' : '/stage'}
          colors={campColors(camp)}
          isFr={isFr}
        />
      ) : null}
    </div>
  );
}
