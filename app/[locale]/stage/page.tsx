import type { Metadata } from 'next';
import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import Navbar from '@/components/navbar/Navbar';
import Footer from '@/components/footer/Footer';
import CampDecor from '@/components/holiday-camp/CampDecor';
import CampForm from '@/components/holiday-camp/CampForm';
import { posterFont } from '@/components/holiday-camp/font';
import PreinscriptionConversion from '@/components/analytics/PreinscriptionConversion';
import { submitCampRegistration } from '@/lib/holiday-camp/actions';
import { captchaSiteKey } from '@/lib/captcha/turnstile';
import { readContent } from '@/lib/content/store';
import { campBundles, campColors, campIsOpen, formatCampHours, formatCampWeek, pick } from '@/lib/content/holiday-camp';
import type { AppLocale } from '@/i18n/routing';
import { absoluteUrl, localeAlternates } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(props: { params: Promise<{ locale: AppLocale }> }): Promise<Metadata> {
  const { locale } = await props.params;
  const camp = (await readContent()).holidayCamp;
  const name = camp.enabled ? pick(camp.title, locale) : locale === 'fr' ? 'Camp de vacances' : 'Holiday camp';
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

// The holiday camp's request form: the usual pre-registration form on the
// camp poster's background
export default async function HolidayCampPage(props: {
  params: Promise<{ locale: AppLocale }>;
  searchParams: Promise<{ sent?: string; error?: string; group?: string }>;
}) {
  const { locale } = await props.params;
  const searchParams = await props.searchParams;
  const isFr = locale === 'fr';
  const content = await readContent();
  const camp = content.holidayCamp;
  const open = campIsOpen(camp, content.ageGroups);
  const colors = campColors(camp);
  const title = pick(camp.title, locale);
  const headline = pick(camp.popupMessage, locale);

  const groups = campBundles(camp, content.ageGroups).map(({ bundle, ageGroup }) => ({
    slug: ageGroup.slug,
    label: pick(ageGroup.label, locale),
    minAge: ageGroup.minAge,
    maxAge: ageGroup.maxAge,
    hours: formatCampHours(bundle, locale),
    price: `${bundle.price} DT`,
    programme: bundle.programme.map((item) => pick(item, locale)),
  }));
  const weeks = camp.weeks.map((week) => ({
    label: pick(week.label, locale),
    dates: formatCampWeek(week, locale),
    toBeConfirmed: week.toBeConfirmed,
  }));

  const titleShadow = `0 3px 0 color-mix(in srgb, ${colors.background} 55%, #0b1437), 0 8px 18px rgba(15,23,42,0.35)`;

  return (
    <div className={`${posterFont.variable} flex min-h-screen flex-col bg-surface text-ink`}>
      <Navbar overHero lightLogo />
      <main className="relative flex flex-1 overflow-hidden px-6 pb-24 pt-32 md:px-10 lg:px-16">
        <CampDecor season={camp.season} background={colors.background} />
        {camp.illustration ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={camp.illustration}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 right-0 hidden w-[24rem] drop-shadow-[0_20px_30px_rgba(15,23,42,0.25)] xl:block 2xl:w-[30rem]"
          />
        ) : null}

        <div id="inscription" className="relative mx-auto w-full max-w-3xl scroll-mt-24">
          {!open ? (
            <section className="mt-6 rounded-[2rem] border border-ink/10 bg-white px-6 py-12 text-center shadow-soft md:px-12">
              <h1 className="font-display text-2xl font-semibold text-ink md:text-3xl">
                {isFr ? "Aucun camp n'est ouvert pour le moment" : 'No holiday camp is open right now'}
              </h1>
              <p className="mx-auto mt-3 max-w-lg text-stone">
                {isFr ? 'Laissez-nous vos coordonnées et nous vous préviendrons du prochain camp.' : 'Leave us your details and we will let you know about the next camp.'}
              </p>
              <Link
                href={`/${locale}/preinscription`}
                className="mt-8 inline-flex rounded-full bg-ink px-6 py-3 text-sm font-bold uppercase tracking-wide text-white transition hover:bg-accent"
              >
                {isFr ? 'Préinscription' : 'Pre-registration'}
              </Link>
            </section>
          ) : searchParams.sent ? (
            <section className="mt-6 rounded-[2rem] border border-ink/10 bg-white px-6 py-12 text-center shadow-soft md:px-12 md:py-16">
              <PreinscriptionConversion submissionId={searchParams.sent} />
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <Sparkles className="h-8 w-8" aria-hidden="true" />
              </div>
              <h1 className="mt-7 font-display text-3xl font-semibold leading-tight text-ink md:text-5xl">
                {isFr ? 'Demande bien reçue !' : 'Request received!'}
              </h1>
              <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-stone md:text-lg">
                {isFr
                  ? `Merci ! Notre équipe vous appellera très bientôt pour confirmer la place de votre enfant au camp « ${title} ».`
                  : `Thank you! Our team will call you very soon to confirm your child's place at “${title}”.`}
              </p>
              <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
                <Link
                  href={`/${locale}/stage`}
                  className="rounded-full bg-ink px-6 py-3 text-sm font-bold uppercase tracking-wide text-white transition hover:bg-accent"
                >
                  {isFr ? 'Inscrire un autre enfant' : 'Register another child'}
                </Link>
                <Link
                  href={`/${locale}`}
                  className="rounded-full border border-ink/15 bg-white px-6 py-3 text-sm font-bold uppercase tracking-wide text-ink transition hover:border-accent hover:text-accent"
                >
                  {isFr ? 'Retour au site' : 'Back to website'}
                </Link>
              </div>
            </section>
          ) : (
            <>
              <h1
                className="mt-3 font-[family-name:var(--font-poster)] text-4xl font-extrabold leading-[1.05] tracking-[-0.02em] text-white md:text-6xl"
                style={{ textShadow: titleShadow }}
              >
                {title}
                {headline ? (
                  <span
                    className="mt-1 block bg-clip-text text-transparent"
                    style={{
                      backgroundImage: `linear-gradient(180deg, color-mix(in srgb, ${colors.highlight} 70%, white), ${colors.highlight} 45%, color-mix(in srgb, ${colors.highlight} 65%, #ea580c))`,
                      textShadow: 'none',
                      filter: `drop-shadow(0 3px 0 color-mix(in srgb, ${colors.highlight} 45%, #7c2d12))`,
                    }}
                  >
                    {headline}
                  </span>
                ) : null}
              </h1>
              {pick(camp.intro, locale) ? (
                <p className="mt-4 max-w-2xl text-base font-semibold leading-relaxed text-white/95 md:text-lg">{pick(camp.intro, locale)}</p>
              ) : null}

              {searchParams.error ? (
                <p role="alert" className="mt-6 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-700">
                  {searchParams.error === 'age'
                    ? isFr
                      ? "L'âge de l'enfant ne correspond pas au groupe d'âge choisi. Choisissez le bon groupe et réessayez."
                      : "The child's age does not match the chosen age group. Pick the right group and try again."
                    : searchParams.error === 'captcha'
                    ? isFr
                      ? "Nous n'avons pas pu vérifier que vous n'êtes pas un robot. Rechargez la page et réessayez."
                      : 'We could not check that you are not a robot. Reload the page and try again.'
                    : isFr
                      ? 'Veuillez remplir tous les champs.'
                      : 'Please fill in all fields.'}
                </p>
              ) : null}

              <CampForm
                key={searchParams.group ?? ''}
                locale={locale}
                isFr={isFr}
                submitAction={submitCampRegistration}
                groups={groups}
                weeks={weeks}
                preselectedGroup={searchParams.group}
                captchaSiteKey={captchaSiteKey()}
              />
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
