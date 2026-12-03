'use client';

import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, Send, Sparkles } from 'lucide-react';
import { useFormStatus } from 'react-dom';
import Captcha from '@/components/security/Captcha';
import CourseCard, { type CourseCardData } from '@/components/holiday-camp/CourseCard';
import PreinscriptionConversion from '@/components/analytics/PreinscriptionConversion';
import { SCHOOL_SYSTEMS, schoolSystemLabel } from '@/lib/preinscription/school-systems';

// A course with the age groups the admin's price table opens it to, and
// each one's hours and price
export type CampCourseOption = CourseCardData & { groupSlugs: string[]; offers: Record<string, { hours: string; price: string }> };
export type CampGroupOption = {
  slug: string;
  label: string;
  short: string; // "6-9", for the card's circle
  minAge: number | null;
  maxAge: number | null;
};
export type CampWeekOption = { label: string; dates: string; pill: string; toBeConfirmed: boolean };

type Props = {
  locale: string;
  isFr: boolean;
  open: boolean;
  title: string;
  headline: string;
  illustration: string;
  submitAction: (formData: FormData) => void | Promise<void>;
  courses: CampCourseOption[];
  groups: CampGroupOption[];
  weeks: CampWeekOption[];
  preselectedCourse?: string;
  preselectedGroup?: string;
  sent?: string;
  error?: string;
  colors: { background: string; highlight: string };
  captchaSiteKey?: string | null;
};

type Step = 'course' | 'age' | 'week' | 'child' | 'parent' | 'review';
const STEPS: Step[] = ['course', 'age', 'week', 'child', 'parent', 'review'];

const NAVY = '#1e2a5a';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FIELD =
  'w-full rounded-2xl border-2 border-white/45 bg-white/15 px-5 py-3.5 font-[family-name:var(--font-poster)] text-lg font-semibold text-white placeholder:text-white/60 outline-none backdrop-blur-sm transition focus:border-white focus:bg-white/25';

function SubmitPill({ children, pill, pendingLabel }: { children: ReactNode; pill: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex items-center gap-4 rounded-full py-2 pl-7 pr-2 text-lg font-extrabold shadow-[0_8px_18px_-8px_rgba(15,23,42,0.5)] transition hover:brightness-105 disabled:cursor-wait disabled:opacity-80 sm:text-xl"
      style={{ background: pill, color: NAVY }}
    >
      {pending ? pendingLabel : children}
      <span className="flex h-10 w-10 items-center justify-center rounded-full text-white" style={{ backgroundColor: NAVY }}>
        <Send className="h-5 w-5" aria-hidden="true" />
      </span>
    </button>
  );
}

// The holiday camp page's poster, which is also its form: picking a course
// turns the left side into the next question (age group, week, the child,
// the parent), each in the poster's style. The illustration stays put.
export default function CampHero(props: Props) {
  const { locale, isFr, open, title, headline, illustration, submitAction, courses, groups, weeks, colors } = props;

  const startCourse = courses.find((c) => c.id === props.preselectedCourse);
  const startGroup =
    groups.find((g) => g.slug === props.preselectedGroup && (!startCourse || startCourse.groupSlugs.includes(g.slug)))?.slug ??
    (startCourse?.groupSlugs.length === 1 ? startCourse.groupSlugs[0] : '');

  // The age question only exists when the admin opened the course to more
  // than one age group; with a single one it is picked for the parent
  const onlyGroup = (c?: CampCourseOption) => (c?.groupSlugs.length === 1 ? c.groupSlugs[0] : '');
  const [step, setStep] = useState<Step>(startCourse ? (onlyGroup(startCourse) ? 'week' : 'age') : 'course');
  const [course, setCourse] = useState(startCourse?.id ?? '');
  const [ageGroup, setAgeGroup] = useState(startGroup);
  const [week, setWeek] = useState(weeks.length === 1 ? '0' : '');
  const [values, setValues] = useState({
    childFullName: '',
    childAge: '',
    institution: '',
    schoolSystem: '',
    parentFullName: '',
    parentPhone: '',
    parentEmail: '',
    parentPhone2: '',
  });
  const [message, setMessage] = useState('');
  const topRef = useRef<HTMLDivElement>(null);

  const chosenCourse = courses.find((c) => c.id === course);
  const chosenGroup = groups.find((g) => g.slug === ageGroup);
  const chosenOffer = chosenCourse?.offers[ageGroup];
  const chosenWeek = weeks[Number(week)];
  // A link from one age group's sheet: only the courses open to it
  const shownCourses = startGroup && !startCourse ? courses.filter((c) => c.groupSlugs.includes(startGroup)) : courses;
  const courseGroups = groups.filter((g) => chosenCourse?.groupSlugs.includes(g.slug));

  const pill = `linear-gradient(180deg, color-mix(in srgb, ${colors.highlight} 75%, white), ${colors.highlight})`;
  const titleShadow = `0 3px 0 color-mix(in srgb, ${colors.background} 55%, #0b1437), 0 8px 18px rgba(15,23,42,0.35)`;
  const yellowText = {
    backgroundImage: `linear-gradient(180deg, color-mix(in srgb, ${colors.highlight} 70%, white), ${colors.highlight} 45%, color-mix(in srgb, ${colors.highlight} 65%, #ea580c))`,
    filter: `drop-shadow(0 3px 0 color-mix(in srgb, ${colors.highlight} 45%, #7c2d12)) drop-shadow(0 8px 14px rgba(15,23,42,0.3))`,
  };

  const go = (next: Step) => {
    setMessage('');
    setStep(next);
    // Keep the question in view on phones, where the page is long
    if (window.innerWidth < 1024) topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const back = () => {
    const prev = STEPS[STEPS.indexOf(step) - 1];
    if (prev) go(prev === 'age' && onlyGroup(chosenCourse) ? 'course' : prev);
  };

  const pickCourse = (id: string) => {
    const picked = courses.find((c) => c.id === id);
    if (!picked) return;
    setCourse(id);
    const single = onlyGroup(picked);
    if (single) {
      setAgeGroup(single);
      go('week');
    } else {
      if (!picked.groupSlugs.includes(ageGroup)) setAgeGroup('');
      go('age');
    }
  };

  const update = (field: keyof typeof values, value: string) => {
    setMessage('');
    setValues((current) => ({ ...current, [field]: value }));
  };

  const fail = (text: string) => {
    setMessage(text);
    return false;
  };

  const checkChild = () => {
    if (!values.childFullName.trim()) return fail(isFr ? "Indiquez le nom de l'enfant." : "Enter the child's full name.");
    const age = Number(values.childAge);
    if (!values.childAge || age < 1 || age > 25) return fail(isFr ? "L'âge doit être compris entre 1 et 25 ans." : 'Age must be between 1 and 25.');
    if (!values.institution.trim()) return fail(isFr ? "Indiquez l'établissement." : 'Enter the school.');
    return true;
  };
  const checkParent = () => {
    if (!values.parentFullName.trim()) return fail(isFr ? 'Indiquez votre nom complet.' : 'Enter your full name.');
    if (!values.parentPhone.trim()) return fail(isFr ? 'Indiquez votre numéro de téléphone.' : 'Enter your phone number.');
    if (!EMAIL_PATTERN.test(values.parentEmail.trim())) return fail(isFr ? 'Indiquez une adresse e-mail valide.' : 'Enter a valid email address.');
    return true;
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (step !== 'review' || !course || !ageGroup || !week || !checkChild() || !checkParent()) event.preventDefault();
  };

  const age = Number(values.childAge);
  const ageOutside = Boolean(
    chosenGroup && values.childAge && chosenGroup.minAge !== null && chosenGroup.maxAge !== null && (age < chosenGroup.minAge || age > chosenGroup.maxAge),
  );

  const questions: Record<Step, string> = {
    course: headline,
    age: isFr ? 'Quel âge a votre enfant ?' : 'How old is your child?',
    week: isFr ? 'Quelle semaine ?' : 'Which week?',
    child: isFr ? 'Parlez-nous de lui' : 'Tell us about your child',
    parent: isFr ? 'Comment vous joindre ?' : 'How can we reach you?',
    review: isFr ? 'Tout est bon ?' : 'All good?',
  };

  const continuePill = (onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-4 rounded-full py-2 pl-7 pr-2 text-lg font-extrabold shadow-[0_8px_18px_-8px_rgba(15,23,42,0.5)] transition hover:brightness-105 sm:text-xl"
      style={{ background: pill, color: NAVY }}
    >
      {isFr ? 'Continuer' : 'Continue'}
      <span className="flex h-10 w-10 items-center justify-center rounded-full text-white" style={{ backgroundColor: NAVY }}>
        <ArrowRight className="h-5 w-5" aria-hidden="true" />
      </span>
    </button>
  );

  const fieldLabel = (text: string, optional?: boolean) => (
    <span className="mb-2 block text-sm font-bold uppercase tracking-[0.15em] text-white/90">
      {text}
      {optional ? <span className="ml-1 font-semibold normal-case tracking-normal text-white/70">{isFr ? '(facultatif)' : '(optional)'}</span> : null}
    </span>
  );

  // What has been picked so far, as small chips to jump back to
  const chips = step !== 'course' && (
    <div className="mt-5 flex flex-wrap gap-2">
      {chosenCourse ? (
        <button
          type="button"
          onClick={() => go('course')}
          className="flex items-center gap-2 rounded-full border-2 border-white/80 py-1 pl-1 pr-3.5 text-sm font-bold text-white shadow-sm transition hover:brightness-110"
          style={{ background: `linear-gradient(90deg, ${chosenCourse.from}, ${chosenCourse.to})` }}
        >
          {chosenCourse.icon ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={chosenCourse.icon} alt="" className="h-7 w-7 rounded-full object-cover" />
          ) : null}
          {chosenCourse.title}
        </button>
      ) : null}
      {chosenGroup && STEPS.indexOf(step) > STEPS.indexOf('age') ? (
        <button
          type="button"
          onClick={() => go(onlyGroup(chosenCourse) ? 'course' : 'age')}
          className="rounded-full border-2 border-white/70 bg-white/15 px-3.5 py-1.5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/25"
        >
          {chosenGroup.label}
        </button>
      ) : null}
      {chosenWeek && STEPS.indexOf(step) > STEPS.indexOf('week') ? (
        <button
          type="button"
          onClick={() => go('week')}
          className="rounded-full px-3.5 py-1.5 text-sm font-extrabold shadow-sm"
          style={{ background: pill, color: NAVY }}
        >
          {chosenWeek.pill}
        </button>
      ) : null}
    </div>
  );

  const reviewRows: [string, string][] = [
    [isFr ? 'Cours' : 'Course', chosenCourse?.title ?? ''],
    [isFr ? 'Âge' : 'Age group', chosenGroup?.label ?? ''],
    [isFr ? 'Semaine' : 'Week', chosenWeek ? `${chosenWeek.label} · ${chosenWeek.dates}${chosenWeek.toBeConfirmed ? (isFr ? ' (à confirmer)' : ' (to be confirmed)') : ''}` : ''],
    [isFr ? 'Horaires' : 'Hours', chosenOffer?.hours ?? ''],
    [isFr ? 'Tarif' : 'Price', chosenOffer?.price ?? ''],
    [isFr ? 'Enfant' : 'Child', `${values.childFullName}, ${values.childAge} ${isFr ? 'ans' : 'years old'}`],
    [isFr ? 'École' : 'School', values.institution],
    ...(values.schoolSystem
      ? ([[isFr ? 'Système' : 'System', schoolSystemLabel(values.schoolSystem, isFr ? 'fr' : 'en') ?? '']] as [string, string][])
      : []),
    [isFr ? 'Parent' : 'Parent', values.parentFullName],
    [isFr ? 'Téléphone' : 'Phone', [values.parentPhone, values.parentPhone2].filter((p) => p.trim()).join(' / ')],
    ['E-mail', values.parentEmail],
  ];

  return (
    <div
      id="inscription"
      className="relative mx-auto grid max-w-7xl scroll-mt-4 items-center gap-6 px-6 pb-16 pt-32 font-[family-name:var(--font-poster)] md:px-10 md:pt-40 lg:min-h-[100svh] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:px-16 lg:pb-20"
    >
      <style>{`
        @keyframes camp-step { from { opacity: 0; transform: translateX(28px); } to { opacity: 1; transform: none; } }
        .camp-step { animation: camp-step 420ms cubic-bezier(.2,.8,.2,1); }
        @media (prefers-reduced-motion: reduce) { .camp-step { animation: none; } }
      `}</style>

      <div ref={topRef} className="min-w-0 scroll-mt-28">
        <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.3em] text-white/95 sm:text-sm">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors.highlight }} />
          Braintrain Academy <span className="opacity-70">·</span> Sousse
        </p>

        {!open || props.sent ? (
          <>
            <h1
              className="mt-6 text-[2.6rem] font-extrabold leading-[1.02] tracking-[-0.02em] sm:text-6xl lg:text-[3.2rem] xl:text-[3.75rem]"
              style={{ textShadow: titleShadow }}
            >
              {props.sent ? (isFr ? 'Demande bien reçue !' : 'Request received!') : isFr ? 'Stage de vacances' : 'Holiday camp'}
            </h1>
            {props.sent ? <PreinscriptionConversion submissionId={props.sent} /> : null}
            <p className="mt-5 max-w-xl text-lg font-semibold leading-relaxed text-white/95">
              {props.sent
                ? isFr
                  ? `Merci ! Notre équipe vous appelle très bientôt pour confirmer la place de votre enfant au stage « ${title} ».`
                  : `Thank you! Our team will call you very soon to confirm your child's place at “${title}”.`
                : isFr
                  ? "Aucun stage n'est ouvert pour le moment. Laissez-nous vos coordonnées et nous vous préviendrons du prochain."
                  : 'No holiday camp is open right now. Leave us your details and we will let you know about the next one.'}
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <a
                href={props.sent ? `/${locale}/stage` : `/${locale}/preinscription`}
                className="inline-flex items-center gap-4 rounded-full py-2 pl-7 pr-2 text-lg font-extrabold shadow-md"
                style={{ background: pill, color: NAVY }}
              >
                {props.sent ? (isFr ? 'Inscrire un autre enfant' : 'Register another child') : isFr ? 'Préinscription' : 'Pre-registration'}
                <span className="flex h-10 w-10 items-center justify-center rounded-full text-white" style={{ backgroundColor: NAVY }}>
                  {props.sent ? <Sparkles className="h-5 w-5" aria-hidden="true" /> : <ArrowRight className="h-5 w-5" aria-hidden="true" />}
                </span>
              </a>
            </div>
          </>
        ) : (
          <form action={submitAction} onSubmit={onSubmit}>
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="course" value={course} />
            <input type="hidden" name="ageGroup" value={ageGroup} />
            <input type="hidden" name="week" value={week} />

            {/* The title stays; after the first choice it steps back for the question */}
            <h1
              className={`font-extrabold leading-[1.02] tracking-[-0.02em] transition-all duration-500 ${
                step === 'course' ? 'mt-6 text-[2.6rem] sm:text-6xl lg:text-[3.2rem] xl:text-[3.75rem]' : 'mt-4 text-2xl sm:text-3xl'
              }`}
              style={{ textShadow: titleShadow }}
            >
              {title}
            </h1>
            {chips}
            <p
              key={`q-${step}`}
              className={`camp-step mt-2 bg-clip-text font-extrabold leading-[1.05] tracking-[-0.02em] text-transparent ${
                step === 'course' ? 'text-[2.6rem] sm:text-6xl lg:text-[3.2rem] xl:text-[3.75rem]' : 'mt-5 text-4xl sm:text-5xl'
              }`}
              style={yellowText}
            >
              {questions[step]}
            </p>

            <div key={step} className="camp-step mt-8 max-w-xl">
              {step === 'course' ? (
                <>
                  <div className="grid gap-4">
                    {shownCourses.map((c) => (
                      <button key={c.id} type="button" onClick={() => pickCourse(c.id)} className="block w-full transition hover:-translate-y-0.5 hover:brightness-105">
                        <CourseCard course={c} highlight={colors.highlight} selected={course === c.id} />
                      </button>
                    ))}
                  </div>
                </>
              ) : null}

              {step === 'age' && chosenCourse ? (
                <div className="grid gap-4">
                  {courseGroups.map((g) => (
                    <button
                      key={g.slug}
                      type="button"
                      onClick={() => {
                        setAgeGroup(g.slug);
                        go('week');
                      }}
                      className="block w-full transition hover:-translate-y-0.5 hover:brightness-105"
                    >
                      <CourseCard
                        course={{ ...chosenCourse, title: g.label, subtitle: `${chosenCourse.offers[g.slug]?.hours} · ${chosenCourse.offers[g.slug]?.price}` }}
                        badge={g.short}
                        highlight={colors.highlight}
                        selected={ageGroup === g.slug}
                      />
                    </button>
                  ))}
                </div>
              ) : null}

              {step === 'week' && chosenCourse ? (
                <div className="grid gap-4">
                  {weeks.map((w, i) => (
                    <button
                      key={w.dates}
                      type="button"
                      onClick={() => {
                        setWeek(String(i));
                        go('child');
                      }}
                      className="block w-full transition hover:-translate-y-0.5 hover:brightness-105"
                    >
                      <CourseCard
                        course={{ ...chosenCourse, title: w.pill, subtitle: w.toBeConfirmed ? `${w.label} · ${isFr ? 'à confirmer' : 'to be confirmed'}` : w.label }}
                        badge={String(i + 1)}
                        highlight={colors.highlight}
                        selected={week === String(i)}
                      />
                    </button>
                  ))}
                </div>
              ) : null}

              {/* Text steps: kept in the page (hidden) so their fields are sent */}
              <div hidden={step !== 'child'} className="space-y-5">
                <label className="block">
                  {fieldLabel(isFr ? 'Nom et prénom' : 'Full name')}
                  <input name="childFullName" value={values.childFullName} onChange={(e) => update('childFullName', e.target.value)} autoComplete="off" className={FIELD} />
                </label>
                <div className="grid gap-5 sm:grid-cols-[8rem_1fr]">
                  <label className="block">
                    {fieldLabel(isFr ? 'Âge' : 'Age')}
                    <input name="childAge" type="number" min="1" max="25" inputMode="numeric" value={values.childAge} onChange={(e) => update('childAge', e.target.value)} className={FIELD} />
                  </label>
                  <label className="block">
                    {fieldLabel(isFr ? 'École' : 'School')}
                    <input name="institution" value={values.institution} onChange={(e) => update('institution', e.target.value)} className={FIELD} />
                  </label>
                </div>
                {ageOutside ? (
                  <p className="text-sm font-bold" style={{ color: colors.highlight }}>
                    {isFr
                      ? `Cet âge ne correspond pas au groupe ${chosenGroup?.label} : envoyez quand même, l'équipe vous conseillera.`
                      : `This age is outside the ${chosenGroup?.label} group: send it anyway and the team will advise you.`}
                  </p>
                ) : null}
                <label className="block">
                  {fieldLabel(isFr ? 'Système éducatif' : 'School system', true)}
                  <span className="relative block">
                    <select
                      name="schoolSystem"
                      value={values.schoolSystem}
                      onChange={(e) => update('schoolSystem', e.target.value)}
                      className={`${FIELD} cursor-pointer appearance-none pr-12 [&>option]:text-ink`}
                    >
                      <option value="">{isFr ? 'Choisir' : 'Choose'}</option>
                      {SCHOOL_SYSTEMS.map((system) => (
                        <option key={system.code} value={system.code}>
                          {isFr ? system.fr : system.en}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white" aria-hidden="true" />
                  </span>
                </label>
              </div>

              <div hidden={step !== 'parent'} className="space-y-5">
                <label className="block">
                  {fieldLabel(isFr ? 'Votre nom et prénom' : 'Your full name')}
                  <input name="parentFullName" value={values.parentFullName} onChange={(e) => update('parentFullName', e.target.value)} autoComplete="name" className={FIELD} />
                </label>
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="block">
                    {fieldLabel(isFr ? 'Téléphone' : 'Phone')}
                    <input name="parentPhone" type="tel" autoComplete="tel" inputMode="tel" value={values.parentPhone} onChange={(e) => update('parentPhone', e.target.value)} className={FIELD} />
                  </label>
                  <label className="block">
                    {fieldLabel(isFr ? 'Autre numéro' : 'Other number', true)}
                    <input name="parentPhone2" type="tel" inputMode="tel" value={values.parentPhone2} onChange={(e) => update('parentPhone2', e.target.value)} className={FIELD} />
                  </label>
                </div>
                <label className="block">
                  {fieldLabel('E-mail')}
                  <input name="parentEmail" type="email" autoComplete="email" inputMode="email" value={values.parentEmail} onChange={(e) => update('parentEmail', e.target.value)} className={FIELD} />
                </label>
              </div>

              {step === 'review' ? (
                <dl className="divide-y divide-white/20 rounded-[1.5rem] border-2 border-white/40 bg-white/15 px-5 backdrop-blur-md">
                  {reviewRows.map(([name, value]) => (
                    <div key={name} className="flex items-baseline justify-between gap-4 py-2.5">
                      <dt className="text-xs font-bold uppercase tracking-[0.15em] text-white/80">{name}</dt>
                      <dd className="text-right font-bold text-white">{value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}

              {message || props.error ? (
                <p role="alert" className="mt-5 inline-block rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-red-600 shadow">
                  {message ||
                    (props.error === 'captcha'
                      ? isFr
                        ? "Nous n'avons pas pu vérifier que vous n'êtes pas un robot. Rechargez la page et réessayez."
                        : 'We could not check that you are not a robot. Reload the page and try again.'
                      : isFr
                        ? 'Il manque une information, réessayez.'
                        : 'Something is missing, please try again.')}
                </p>
              ) : null}

              <Captcha siteKey={props.captchaSiteKey ?? null} action="holiday-camp" locale={locale} className="mt-5" />

              {step !== 'course' ? (
                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={back}
                    className="inline-flex items-center gap-2 rounded-full border-2 border-white/70 px-5 py-2.5 font-bold text-white transition hover:bg-white/15"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    {isFr ? 'Retour' : 'Back'}
                  </button>
                  {step === 'child' ? continuePill(() => checkChild() && go('parent')) : null}
                  {step === 'parent' ? continuePill(() => checkParent() && go('review')) : null}
                  {step === 'review' ? (
                    <SubmitPill pill={pill} pendingLabel={isFr ? 'Envoi...' : 'Sending...'}>
                      {isFr ? 'Envoyer ma demande' : 'Send my request'}
                    </SubmitPill>
                  ) : null}
                </div>
              ) : null}
            </div>
          </form>
        )}
      </div>

      {illustration ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={illustration}
          alt=""
          className={`mx-auto w-full max-w-sm drop-shadow-[0_20px_30px_rgba(15,23,42,0.25)] sm:max-w-md lg:sticky lg:top-28 lg:block lg:max-w-none ${
            step === 'course' || !open || props.sent ? '' : 'hidden'
          }`}
        />
      ) : null}
    </div>
  );
}
