'use client';

import { Check } from 'lucide-react';

export default function FormProgress({ steps, step, onSelect, isFr = false, disabled = false }: {
  steps: string[];
  step: number;
  onSelect: (step: number) => void;
  isFr?: boolean;
  disabled?: boolean;
}) {
  return (
    <nav aria-label={isFr ? 'Étapes du formulaire' : 'Form steps'}>
      <ol className="flex items-center justify-between gap-2">
        {steps.map((title, index) => {
          const number = index + 1;
          const complete = step > number;
          const active = step === number;
          return (
            <li key={number} className="min-w-0">
              <button
                type="button"
                onClick={() => number < step && onSelect(number)}
                disabled={number > step || disabled}
                aria-label={title}
                className={`flex min-w-0 items-center gap-2.5 rounded-full py-1 pr-2 text-left transition sm:gap-3 ${complete ? 'cursor-pointer hover:opacity-80' : 'cursor-default'}`}
                aria-current={active ? 'step' : undefined}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-colors duration-300 ${
                    active || complete ? 'bg-brand-violet text-white' : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {complete ? <Check className="h-4 w-4" aria-hidden="true" /> : number}
                </span>
                {/* On phones only the current step is named; the caption
                    under the bar names it too */}
                <span
                  className={`truncate text-sm font-semibold transition-colors ${active ? 'text-ink' : complete ? 'hidden text-stone sm:inline' : 'hidden text-slate-400 sm:inline'}`}
                >
                  {title}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={step}
        aria-label={isFr ? 'Progression' : 'Progress'}
      >
        <div className="h-full rounded-full bg-brand-violet transition-[width] duration-500 ease-out" style={{ width: `${(step / steps.length) * 100}%` }} />
      </div>
      <p aria-live="polite" className="mt-3 text-xs font-bold uppercase tracking-[0.15em] text-slate-400">
        {isFr ? 'Étape' : 'Step'} {step} / {steps.length} — {steps[step - 1]}
      </p>
    </nav>
  );
}
