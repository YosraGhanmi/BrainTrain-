'use client';

import { useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronDown, Clock3, School, Send, Users, Wallet } from 'lucide-react';
import PendingSubmitButton from '@/components/portal/PendingSubmitButton';
import Captcha from '@/components/security/Captcha';
import { SCHOOL_SYSTEMS, schoolSystemLabel } from '@/lib/preinscription/school-systems';

// One age group of the camp, with everything its bundle includes
export type CampGroupOption = {
  slug: string;
  label: string;
  minAge: number | null;
  maxAge: number | null;
  hours: string;
  price: string;
  programme: string[];
};
export type CampWeekOption = { label: string; dates: string; toBeConfirmed: boolean };

type Props = {
  locale: string;
  isFr: boolean;
  submitAction: (formData: FormData) => void | Promise<void>;
  groups: CampGroupOption[];
  weeks: CampWeekOption[];
  // From the booklet's age group pages
  preselectedGroup?: string;
  captchaSiteKey?: string | null;
};

type Values = {
  ageGroup: string;
  week: string;
  childFullName: string;
  childAge: string;
  institution: string;
  schoolSystem: string;
  parentFullName: string;
  parentPhone: string;
  parentEmail: string;
  parentPhone2: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// True when an age falls within a group's range (a group without a range
// takes any age)
const fits = (group: Pick<CampGroupOption, 'minAge' | 'maxAge'>, age: number) =>
  (group.minAge === null || age >= group.minAge) && (group.maxAge === null || age <= group.maxAge);

// "4 à 18 ans" / "4 to 18": the youngest to the oldest age the camp takes
function ageSpan(groups: CampGroupOption[], isFr: boolean): string {
  const mins = groups.map((g) => g.minAge).filter((n): n is number => n !== null);
  const maxs = groups.map((g) => g.maxAge).filter((n): n is number => n !== null);
  if (!mins.length || !maxs.length) return '';
  return isFr ? `${Math.min(...mins)} à ${Math.max(...maxs)} ans` : `${Math.min(...mins)} to ${Math.max(...maxs)}`;
}
const INPUT_CLASS =
  'w-full rounded-xl border border-ink/10 bg-slate-50 px-4 py-3.5 outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/10';

// The holiday camp's request form, the same as the main pre-registration
// form: the parent picks the age group (its programme and price show), the
// week, then gives the child's and their own details.
export default function CampForm({ locale, isFr, submitAction, groups, weeks, preselectedGroup = '', captchaSiteKey = null }: Props) {
  const [step, setStep] = useState(1);
  const [values, setValues] = useState<Values>({
    ageGroup: groups.some((g) => g.slug === preselectedGroup) ? preselectedGroup : groups.length === 1 ? groups[0].slug : '',
    week: weeks.length === 1 ? '0' : '',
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
  // When the age doesn't fit the chosen group: the group it does fit, to
  // switch to in one click
  const [suggested, setSuggested] = useState<CampGroupOption | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const optional = isFr ? '(facultatif)' : '(optional)';

  const group = groups.find((g) => g.slug === values.ageGroup);
  const week = weeks[Number(values.week)];

  const update = (field: keyof Values, value: string) => {
    setMessage('');
    setSuggested(null);
    setValues((current) => ({ ...current, [field]: value }));
  };

  const showFieldError = (fieldName: keyof Values, text: string) => {
    const field = formRef.current?.querySelector<HTMLInputElement>(`[name="${fieldName}"]`);
    if (field && field.type !== 'radio') {
      field.setCustomValidity(text);
      field.reportValidity();
      field.setCustomValidity('');
      field.focus();
    } else {
      setMessage(text);
    }
    return false;
  };

  const validateCurrentStep = () => {
    if (step === 1) {
      if (!values.ageGroup) return showFieldError('ageGroup', isFr ? "Choisissez le groupe d'âge." : 'Choose the age group.');
      if (!values.week) return showFieldError('week', isFr ? 'Choisissez le groupe (la semaine).' : 'Choose the group (the week).');
    }
    if (step === 2) {
      if (!values.childFullName.trim()) return showFieldError('childFullName', isFr ? "Indiquez le nom de l'enfant." : "Enter the child's full name.");
      if (!values.childAge || Number(values.childAge) < 1 || Number(values.childAge) > 25) {
        return showFieldError('childAge', isFr ? "L'âge doit être compris entre 1 et 25 ans." : 'Age must be between 1 and 25.');
      }
      if (!values.institution.trim()) return showFieldError('institution', isFr ? "Indiquez l'établissement." : 'Enter the institution.');
      // The child's age must fit the age group picked in step 1
      const age = Number(values.childAge);
      if (group && !fits(group, age)) {
        const right = groups.find((g) => fits(g, age)) ?? null;
        setSuggested(right);
        setMessage(
          isFr
            ? `Votre enfant a ${age} ans, mais le groupe choisi est « ${group.label} ». ${
                right ? `Il correspond au groupe « ${right.label} ».` : `Ce camp accueille les enfants de ${ageSpan(groups, isFr)}.`
              }`
            : `Your child is ${age}, but the chosen group is "${group.label}". ${
                right ? `They belong in the "${right.label}" group.` : `This camp is for children aged ${ageSpan(groups, isFr)}.`
              }`,
        );
        formRef.current?.querySelector<HTMLInputElement>('[name="childAge"]')?.focus();
        return false;
      }
    }
    if (step === 3) {
      if (!values.parentFullName.trim()) return showFieldError('parentFullName', isFr ? 'Indiquez votre nom complet.' : 'Enter your full name.');
      if (!values.parentPhone.trim()) return showFieldError('parentPhone', isFr ? 'Indiquez votre numéro de téléphone.' : 'Enter your phone number.');
      if (!EMAIL_PATTERN.test(values.parentEmail.trim())) {
        return showFieldError('parentEmail', isFr ? 'Indiquez une adresse e-mail valide.' : 'Enter a valid email address.');
      }
    }
    return true;
  };

  const handleNext = () => {
    if (validateCurrentStep()) setStep((current) => Math.min(current + 1, 4));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (!validateCurrentStep()) event.preventDefault();
  };

  const steps = [
    { number: 1, title: isFr ? 'Le camp' : 'The camp' },
    { number: 2, title: isFr ? "L'enfant" : 'The child' },
    { number: 3, title: isFr ? 'Le parent' : 'The parent' },
    { number: 4, title: isFr ? 'Vérification' : 'Review' },
  ];
  const currentStep = steps[step - 1];

  const reviewRows: [string, string][] = [
    [isFr ? "Groupe d'âge" : 'Age group', group?.label ?? ''],
    [isFr ? 'Semaine' : 'Week', week ? `${week.label} · ${week.dates}${week.toBeConfirmed ? (isFr ? ' (à confirmer)' : ' (to be confirmed)') : ''}` : ''],
    [isFr ? 'Horaires' : 'Hours', group?.hours ?? ''],
    [isFr ? 'Tarif' : 'Price', group?.price ?? ''],
    [isFr ? "Nom de l'enfant" : "Child's name", values.childFullName],
    [isFr ? 'Âge' : 'Age', values.childAge],
    [isFr ? 'Établissement' : 'Institution', values.institution],
    ...(values.schoolSystem
      ? ([[isFr ? 'Système éducatif' : 'School system', schoolSystemLabel(values.schoolSystem, isFr ? 'fr' : 'en') ?? '']] as [string, string][])
      : []),
    [isFr ? 'Parent' : 'Parent', values.parentFullName],
    [isFr ? 'Téléphone' : 'Phone', values.parentPhone],
    ...(values.parentPhone2.trim() ? ([[isFr ? 'Autre téléphone' : 'Other phone', values.parentPhone2]] as [string, string][]) : []),
    ['E-mail', values.parentEmail],
  ];

  return (
    <form ref={formRef} action={submitAction} onSubmit={handleSubmit} className="mt-8 rounded-[2rem] border border-ink/10 bg-white p-6 shadow-soft sm:p-8">
      <input type="hidden" name="locale" value={locale} />

      <nav aria-label={isFr ? 'Étapes du formulaire' : 'Form steps'}>
        <ol className="flex items-center justify-between gap-2">
          {steps.map((item) => {
            const complete = step > item.number;
            const active = step === item.number;
            return (
              <li key={item.number} className="min-w-0">
                <button
                  type="button"
                  onClick={() => item.number < step && setStep(item.number)}
                  disabled={item.number > step}
                  className={`flex min-w-0 items-center gap-2.5 rounded-full py-1 pr-2 text-left transition sm:gap-3 ${complete ? 'cursor-pointer hover:opacity-80' : 'cursor-default'}`}
                  aria-current={active ? 'step' : undefined}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-colors duration-300 ${
                      active || complete ? 'bg-brand-violet text-white' : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {complete ? <Check className="h-4 w-4" aria-hidden="true" /> : item.number}
                  </span>
                  <span
                    className={`truncate text-sm font-semibold transition-colors ${active ? 'text-ink' : complete ? 'hidden text-stone sm:inline' : 'hidden text-slate-400 sm:inline'}`}
                  >
                    {item.title}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        <div
          className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={step}
          aria-label={isFr ? 'Progression' : 'Progress'}
        >
          <div className="h-full rounded-full bg-brand-violet transition-[width] duration-500 ease-out" style={{ width: `${(step / steps.length) * 100}%` }} />
        </div>
        <p className="mt-3 text-xs font-bold uppercase tracking-[0.15em] text-slate-400">
          {isFr ? 'Étape' : 'Step'} {step} / {steps.length} : {currentStep.title}
        </p>
      </nav>

      <div className="mt-8 border-t border-ink/10 pt-8">
        <fieldset hidden={step !== 1} className="space-y-5">
          <legend className="font-display text-xl font-semibold text-ink">{isFr ? 'Le groupe de votre enfant' : "Your child's group"}</legend>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-ink">{isFr ? "Groupe d'âge" : 'Age group'}</span>
            <span className="relative block">
              <Users className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" aria-hidden="true" />
              <select
                name="ageGroup"
                value={values.ageGroup}
                onChange={(event) => update('ageGroup', event.target.value)}
                className={`${INPUT_CLASS} cursor-pointer appearance-none pl-11 pr-11 ${values.ageGroup ? 'text-ink' : 'text-stone'}`}
              >
                <option value="" disabled hidden>
                  {isFr ? "Choisir l'âge de l'enfant" : "Choose the child's age"}
                </option>
                {groups.map((g) => (
                  <option key={g.slug} value={g.slug}>
                    {g.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" aria-hidden="true" />
            </span>
          </label>

          {group ? (
            <div className="rounded-2xl border border-ink/10 bg-slate-50 p-5">
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-stone">
                {isFr ? 'Programme' : 'Programme'} · {group.label}
              </p>
              <ul className="mt-3 flex flex-wrap gap-2">
                {group.programme.map((item) => (
                  <li key={item} className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-ink shadow-sm">
                    <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink">
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 className="h-4 w-4 text-stone" aria-hidden="true" />
                  {group.hours}
                </span>
                <span className="inline-flex items-center gap-1.5 font-bold">
                  <Wallet className="h-4 w-4 text-stone" aria-hidden="true" />
                  {group.price}
                </span>
              </p>
            </div>
          ) : null}

          <fieldset>
            <legend className="mb-2 block text-sm font-semibold text-ink">{isFr ? 'Groupe (semaine)' : 'Group (week)'}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {weeks.map((w, i) => (
                <label
                  key={i}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink/10 bg-slate-50 px-4 py-3.5 transition has-[:checked]:border-accent has-[:checked]:bg-accent/5"
                >
                  <input
                    type="radio"
                    name="week"
                    value={String(i)}
                    checked={values.week === String(i)}
                    onChange={(event) => update('week', event.target.value)}
                    className="mt-1 h-4 w-4 accent-accent"
                  />
                  <span>
                    <span className="block text-sm font-bold text-ink">{w.label}</span>
                    <span className="flex items-center gap-1.5 text-sm text-stone">
                      <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                      {w.dates}
                    </span>
                    {w.toBeConfirmed ? <span className="mt-1 block text-xs font-semibold text-amber-700">{isFr ? 'À confirmer' : 'To be confirmed'}</span> : null}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </fieldset>

        <fieldset hidden={step !== 2} className="space-y-5">
          <legend className="font-display text-xl font-semibold text-ink">{isFr ? 'À propos de votre enfant' : 'About your child'}</legend>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-ink">{isFr ? "Nom et prénom de l'enfant" : "Child's full name"}</span>
            <input name="childFullName" value={values.childFullName} onChange={(event) => update('childFullName', event.target.value)} className={INPUT_CLASS} />
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-ink">{isFr ? 'Âge' : 'Age'}</span>
              <input
                name="childAge"
                type="number"
                min="1"
                max="25"
                inputMode="numeric"
                value={values.childAge}
                onChange={(event) => update('childAge', event.target.value)}
                className={INPUT_CLASS}
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-ink">{isFr ? 'Établissement' : 'Institution'}</span>
              <input
                name="institution"
                autoComplete="organization"
                value={values.institution}
                onChange={(event) => update('institution', event.target.value)}
                className={INPUT_CLASS}
              />
            </label>
          </div>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-ink">
              {isFr ? "Système éducatif de l'enfant" : "Child's school system"} <span className="font-normal text-stone">{optional}</span>
            </span>
            <span className="relative block">
              <School className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" aria-hidden="true" />
              <select
                name="schoolSystem"
                value={values.schoolSystem}
                onChange={(event) => update('schoolSystem', event.target.value)}
                className={`${INPUT_CLASS} cursor-pointer appearance-none pl-11 pr-11 ${values.schoolSystem ? 'text-ink' : 'text-stone'}`}
              >
                <option value="">{isFr ? 'Choisir (facultatif)' : 'Choose (optional)'}</option>
                {SCHOOL_SYSTEMS.map((system) => (
                  <option key={system.code} value={system.code}>
                    {isFr ? system.fr : system.en}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone" aria-hidden="true" />
            </span>
          </label>
        </fieldset>

        <fieldset hidden={step !== 3} className="space-y-5">
          <legend className="font-display text-xl font-semibold text-ink">{isFr ? 'Comment vous contacter' : 'How we can reach you'}</legend>
          <p className="text-sm leading-relaxed text-stone">
            {isFr ? 'Notre équipe utilisera ces coordonnées pour vous rappeler.' : 'Our team will use these details to call you back.'}
          </p>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-ink">{isFr ? 'Nom et prénom du parent' : "Parent's full name"}</span>
            <input
              name="parentFullName"
              value={values.parentFullName}
              onChange={(event) => update('parentFullName', event.target.value)}
              autoComplete="name"
              className={INPUT_CLASS}
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-ink">{isFr ? 'Adresse e-mail' : 'Email address'}</span>
            <input
              name="parentEmail"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={values.parentEmail}
              onChange={(event) => update('parentEmail', event.target.value)}
              className={INPUT_CLASS}
            />
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-ink">{isFr ? 'Numéro de téléphone' : 'Phone number'}</span>
              <input
                name="parentPhone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                value={values.parentPhone}
                onChange={(event) => update('parentPhone', event.target.value)}
                className={INPUT_CLASS}
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-ink">
                {isFr ? 'Autre numéro' : 'Other phone number'} <span className="font-normal text-stone">{optional}</span>
              </span>
              <input
                name="parentPhone2"
                type="tel"
                inputMode="tel"
                value={values.parentPhone2}
                onChange={(event) => update('parentPhone2', event.target.value)}
                className={INPUT_CLASS}
              />
            </label>
          </div>
        </fieldset>

        <fieldset hidden={step !== 4} className="space-y-5">
          <legend className="font-display text-xl font-semibold text-ink">{isFr ? 'Vérifiez vos informations' : 'Review your information'}</legend>
          <p className="text-sm leading-relaxed text-stone">
            {isFr ? "Tout est correct ? Envoyez votre demande à l'équipe BrainTrain." : 'Everything look right? Send your request to the BrainTrain team.'}
          </p>
          <div className="divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-slate-50">
            {reviewRows.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <span className="text-xs font-bold uppercase tracking-wide text-stone">{label}</span>
                <span className="break-words text-sm font-semibold text-ink sm:text-right">{value}</span>
              </div>
            ))}
          </div>
        </fieldset>
      </div>

      {message ? (
        <div role="alert" className="mt-6 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-700">
          <p>{message}</p>
          {suggested ? (
            <button
              type="button"
              onClick={() => {
                setValues((current) => ({ ...current, ageGroup: suggested.slug }));
                setMessage('');
                setSuggested(null);
              }}
              className="mt-3 inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-violet-700"
            >
              {isFr ? `Passer au groupe ${suggested.label}` : `Switch to ${suggested.label}`}
            </button>
          ) : null}
        </div>
      ) : null}

      <Captcha siteKey={captchaSiteKey ?? null} action="holiday-camp" locale={locale} className="mt-6" />

      <div className="mt-9 flex flex-col-reverse gap-3 border-t border-ink/10 pt-7 sm:flex-row sm:items-center sm:justify-between">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => setStep((current) => current - 1)}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-ink/15 px-6 py-3.5 text-sm font-bold uppercase tracking-wide text-ink transition hover:border-accent hover:text-accent focus:outline-none focus:ring-4 focus:ring-accent/20"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {isFr ? 'Retour' : 'Back'}
          </button>
        ) : null}

        {step < 4 ? (
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-ink px-7 py-3.5 text-sm font-bold uppercase tracking-wide text-white transition hover:bg-accent focus:outline-none focus:ring-4 focus:ring-accent/20 sm:ml-auto"
          >
            {isFr ? 'Continuer' : 'Continue'}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <PendingSubmitButton
            pendingLabel={isFr ? 'Envoi...' : 'Sending...'}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-orange-500 px-7 py-3.5 text-sm font-bold uppercase tracking-wide text-white transition hover:bg-orange-600 focus:outline-none focus:ring-4 focus:ring-orange-200 sm:ml-auto"
          >
            {isFr ? 'Envoyer ma demande' : 'Send my request'}
            <Send className="h-4 w-4" aria-hidden="true" />
          </PendingSubmitButton>
        )}
      </div>
    </form>
  );
}
