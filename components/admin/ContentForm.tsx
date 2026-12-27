'use client';

import { useEffect, useLayoutEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ChevronDown, Save, X } from 'lucide-react';
import FormProgress from '@/components/FormProgress';
import { stepIsValid } from '@/components/admin/FormSteps';
import AdminBackground from '@/components/admin/AdminBackground';
import PendingSubmitButton from '@/components/portal/PendingSubmitButton';
import type { LocalizedString } from '@/lib/content/types';

export const fieldClass = 'block w-full min-w-0 rounded-xl border border-ink/10 bg-slate-50 px-4 py-3.5 text-base font-normal text-ink outline-none transition focus:border-accent focus:bg-white focus:ring-2 focus:ring-accent/15';
export const labelClass = 'block min-w-0 space-y-2 text-sm font-semibold text-navy';
export const pairClass = 'grid gap-4 sm:grid-cols-2';

export function TextPair({ name, label, value, rows, required = false, maxLength }: {
  name: string;
  label: string;
  value: LocalizedString;
  rows?: number;
  required?: boolean;
  maxLength?: number;
}) {
  return (
    <div className={pairClass}>
      {(['en', 'fr'] as const).map((lang) => {
        const language = lang === 'en' ? 'English' : 'Français';
        const props = {
          name: `${name}_${lang}`,
          defaultValue: value[lang],
          lang,
          maxLength,
          'aria-required': required && lang === 'en' ? true : undefined,
          className: fieldClass,
          'aria-label': `${label} (${language})`,
        };
        return (
          <label key={lang} className={labelClass}>
            <span className="flex flex-wrap items-center justify-between gap-1">
              <span>{label}{required && lang === 'en' ? ' *' : ''}</span>
              <span className={`text-xs font-bold ${lang === 'en' ? 'text-brand-blue' : 'text-brand-violet'}`}>{language}</span>
            </span>
            {rows ? <textarea rows={rows} {...props} /> : <input type="text" {...props} />}
          </label>
        );
      })}
    </div>
  );
}

const colours = {
  violet: 'border-[#a78bfa] bg-[#f5f2ff] text-[#6d4fe0]',
  blue: 'border-[#7dd3fc] bg-[#edf7ff] text-[#2163c9]',
  orange: 'border-[#fdba74] bg-[#fff5e9] text-[#b8530c]',
  green: 'border-[#86efac] bg-[#effcf5] text-[#12805d]',
  pink: 'border-[#f9a8d4] bg-[#fff2f8] text-[#b03477]',
};

export function FormSection({
  title,
  icon,
  colour,
  initiallyOpen = false,
  plain = false,
  children,
}: {
  title: string;
  icon: ReactNode;
  colour: keyof typeof colours;
  initiallyOpen?: boolean;
  plain?: boolean;
  children: ReactNode;
}) {
  if (plain) {
    return (
      <section className="space-y-5">
        <h2 className="text-lg font-bold text-ink">{title}</h2>
        {children}
      </section>
    );
  }

  return (
    <details open={initiallyOpen} className={`group overflow-hidden rounded-2xl border-t-4 shadow-soft ${colours[colour]}`}>
      <summary className="flex min-h-20 cursor-pointer list-none items-center gap-3 px-4 py-3 transition hover:bg-white/40 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 sm:px-6 [&::-webkit-details-marker]:hidden">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm" aria-hidden>
          {icon}
        </span>
        <span className="flex-1 text-lg font-bold text-navy">{title}</span>
        <ChevronDown className="size-6 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-5 bg-white p-4 sm:p-6">{children}</div>
    </details>
  );
}

export type EditorModal = {
  close: () => void;
  saved: () => void;
};

export default function ContentForm({
  action,
  modal,
  title,
  children,
  steps,
  busy = false,
  changed = false,
  submitLabel = 'Save',
  validate,
}: {
  action: (data: FormData, inPlace?: boolean) => Promise<string | void>;
  modal?: EditorModal;
  title: string;
  children?: ReactNode;
  steps?: { title: string; content: ReactNode }[];
  busy?: boolean;
  changed?: boolean;
  submitLabel?: string;
  validate?: (form: HTMLFormElement, reveal: (field: HTMLElement) => void) => string | undefined;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stepRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const lastStep = !steps || step === steps.length - 1;
  const [saving, startSaving] = useTransition();
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const unsaved = dirty || changed || busy;

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  function canLeave() {
    return !saving && (!unsaved || window.confirm('Leave without saving? Your changes will be lost.'));
  }

  function close() {
    if (canLeave()) modal?.close();
  }

  function confirmNavigation(event: React.MouseEvent<HTMLFormElement>) {
    const anchor = (event.target as HTMLElement).closest('a');
    if (!anchor || anchor.target === '_blank') return;
    if (!canLeave()) event.preventDefault();
  }

  function revealField(field: HTMLElement) {
    const section = field.closest('details');
    if (section) section.open = true;
    field.focus();
  }

  function moveTo(index: number) {
    setError('');
    setStep(index);
    stepRef.current?.scrollTo({ top: 0 });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    const message = validate?.(event.currentTarget, revealField);
    setError(message ?? '');
    if (message || modal || !lastStep) event.preventDefault();
    if (message || saving) return;
    if (steps && !stepIsValid(stepRef.current?.querySelector('[data-step]:not([hidden])') ?? null)) {
      event.preventDefault();
      return;
    }
    if (!lastStep) {
      moveTo(step + 1);
      return;
    }
    if (!modal) return;
    const data = new FormData(event.currentTarget);
    startSaving(async () => {
      try {
        const failure = await action(data, true);
        if (failure) setError(failure);
        // Close with the refreshed course data so a quick reopen sees the saved values.
        else startSaving(modal.saved);
      } catch {
        setError('Could not save your changes. Please try again.');
      }
    });
  }

  const submitButton = (
    <PendingSubmitButton
      disabled={busy || saving}
      pendingLabel="Saving…"
      className={`inline-flex min-h-12 items-center justify-center gap-2 px-6 font-bold text-white transition ${steps ? 'ml-auto rounded-full bg-ink hover:bg-accent' : 'rounded-xl bg-brand-violet shadow-md hover:bg-accent2'}`}
    >
      {lastStep ? (
        <><Save className="size-5" aria-hidden /> {saving ? 'Saving…' : submitLabel}</>
      ) : (
        <>Next <ArrowRight className="size-5" aria-hidden /></>
      )}
    </PendingSubmitButton>
  );

  const form = (
    <form
      action={modal ? undefined : async (data) => { await action(data); }}
      onChange={() => setDirty(true)}
      onClickCapture={confirmNavigation}
      onSubmit={submit}
      noValidate={Boolean(steps)}
      onInvalidCapture={(event) => {
        revealField(event.target as HTMLElement);
        setError('Fill in the marked fields before saving.');
      }}
      className={`flex flex-col text-ink ${steps ? 'bg-white' : 'bg-gradient-to-br from-[#bcd4ff] via-[#cddaff] to-[#a9c6ff]'} ${modal ? 'h-full max-h-[92dvh]' : 'fixed inset-0 z-40'}`}
    >
      {!modal && !steps && <AdminBackground />}
      <header className={`relative z-10 shrink-0 bg-white ${steps ? 'border-b border-ink/10' : 'shadow-sm'}`}>
        <div className={`mx-auto flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6 ${steps ? 'max-w-3xl' : 'max-w-5xl'}`}>
          {modal ? (
            <button type="button" onClick={close} disabled={saving} aria-label="Close editor" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-brand-violet hover:bg-indigo-100">
              <X className="size-5" />
            </button>
          ) : (
            <Link
              href="/admin/courses"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-50 px-3 text-sm font-bold text-brand-violet hover:bg-indigo-100"
            >
              <ArrowLeft className="size-4" /> Courses
            </Link>
          )}
          <h1 id="editor-title" className="min-w-0 flex-1 truncate text-base font-bold text-navy sm:text-xl" title={title}>{title}</h1>
          {!steps && (
            <div className="ml-auto flex items-center gap-3">
              <span className={`text-xs font-semibold ${unsaved ? 'text-amber-700' : 'text-emerald-700'}`} aria-live="polite">
                {busy ? 'Preparing video…' : unsaved ? 'Unsaved changes' : 'Everything is saved'}
              </span>
              {submitButton}
            </div>
          )}
        </div>
        {error && <p role="alert" className="bg-red-50 px-4 py-2 text-center text-sm font-medium text-red-700">{error}</p>}
      </header>
      <div ref={stepRef} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {steps ? (
          <div className="mx-auto max-w-3xl p-5 sm:p-8">
            <FormProgress
              steps={steps.map(({ title }) => title)}
              step={step + 1}
              onSelect={(number) => moveTo(number - 1)}
              disabled={saving}
            />
            <div className="mt-7 border-t border-ink/10 pt-7">
              {steps.map(({ title, content }, index) => (
                <div key={title} data-step={index} hidden={index !== step} className="space-y-5">
                  {content}
                </div>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-6">
              {step > 0 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => moveTo(step - 1)}
                  className="inline-flex min-h-12 items-center gap-2 rounded-full border border-ink/15 px-5 font-bold hover:text-accent"
                >
                  <ArrowLeft className="size-4" /> Back
                </button>
              )}
              {submitButton}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-5xl space-y-4 px-4 py-5 sm:px-6">{children}</div>
        )}
      </div>
    </form>
  );

  if (!modal) return form;
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="editor-title"
      className={`m-auto max-h-[92dvh] w-[96vw] overflow-hidden rounded-3xl bg-white p-0 shadow-2xl backdrop:bg-navy/30 sm:w-[90vw] ${steps ? 'max-w-3xl' : 'h-[92dvh] max-w-5xl'}`}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      {form}
    </dialog>
  );
}
