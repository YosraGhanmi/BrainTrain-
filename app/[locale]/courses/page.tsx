import type { Metadata } from 'next';
import Navbar from '@/components/navbar/Navbar';
import Footer from '@/components/footer/Footer';
import AgeGroupCoverflow from '@/components/carousel/AgeGroupCoverflow';
import CoursesStory from '@/components/courses/CoursesStory';
import type { PickerGroup } from '@/components/courses/HeroAgeParts';
import { readContent } from '@/lib/content/store';
import { splitStage } from '@/lib/content/station';
import type { AppLocale } from '@/i18n/routing';
import { absoluteUrl, localeAlternates } from '@/lib/seo';

export const revalidate = 300;

// The picker's card colours, one per age group in order
const PICKER_COLORS = ['#ff8c42', '#2ec4b6', '#3d7fff', '#8b6cff'];

const METADATA_BY_LOCALE: Record<string, Metadata> = {
  en: {
    title: 'Courses by Age Group | Braintrain Academy',
    description: 'Explore Braintrain Academy courses grouped by age, from 4 to 18 years old.',
  },
  fr: {
    title: 'Cours par tranche d\'âge | Braintrain Academy',
    description: 'Découvrez les cours Braintrain Academy regroupés par âge, de 4 à 18 ans.',
  },
};

export async function generateMetadata(props: { params: Promise<{ locale: AppLocale }> }): Promise<Metadata> {
  const params = await props.params;
  const base = METADATA_BY_LOCALE[params.locale] ?? METADATA_BY_LOCALE.en;
  const url = absoluteUrl(params.locale, '/courses');
  return {
    ...base,
    alternates: { canonical: url, languages: localeAlternates('/courses') },
    openGraph: { title: base.title as string, description: base.description as string, url, type: 'website' },
  };
}

export default async function CoursesPage(props: { params: Promise<{ locale: AppLocale }> }) {
  const params = await props.params;
  const locale = params.locale;
  const content = await readContent();
  const text = (value: { en: string; fr: string }) => value[locale] || value.en;
  // Icons must stay raw string names here (not resolved LucideIcon
  // components): AgeGroupCoverflow is a client component and a resolved
  // component reference can't cross the server/client boundary as a prop.
  const ageGroups = content.ageGroups.map((g) => ({
    slug: g.slug,
    label: text(g.label),
    stage: text(g.stage),
    description: text(g.description),
    icon: g.icon,
    image: g.image,
  }));

  // The picker beside the opening: each age group's station ("Station 2")
  // on its photo, then its ages and its name ("Create")
  const groups: PickerGroup[] = ageGroups.map((g, i) => ({
    slug: g.slug,
    label: g.label,
    ...splitStage(g.stage),
    image: g.image,
    color: PICKER_COLORS[i % PICKER_COLORS.length],
  }));
  const ageLabels = Object.fromEntries(ageGroups.map((g) => [g.slug, g.label]));

  // The opening's info line: the neighbourhood and city, and the phone
  const { address, phone, whatsapp } = content.contact;
  const neighbourhood = address.street.split(',').pop()?.trim() ?? '';
  const place = [neighbourhood, address.city].filter(Boolean).join(', ');

  const story = content.coursesStory;
  const pickHeading = text(story.pickHeading);
  const pickIntro = text(story.pickIntro);

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <Navbar />
      <main className="flex-1">
        <CoursesStory story={story} groups={groups} ageLabels={ageLabels} contact={{ whatsapp, phone, place }} locale={locale} />

        {/* 5. The age group carousel. The #choisir anchor is on the picker
            beside the opening, the first one a visitor reaches. */}
        <section aria-labelledby={pickHeading ? 'groupes-titre' : undefined} className="px-6 pb-24 pt-20 md:px-10 lg:px-16 lg:pt-28">
          <div className="mx-auto max-w-6xl">
            {pickHeading ? (
              <h2 id="groupes-titre" className="text-center font-display text-3xl font-semibold leading-tight tracking-tight text-navy sm:text-4xl">
                {pickHeading}
              </h2>
            ) : null}
            {pickIntro ? <p className="mt-4 text-center text-lg text-stone">{pickIntro}</p> : null}

            <div className="mt-14">
              <AgeGroupCoverflow ageGroups={ageGroups} />
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
