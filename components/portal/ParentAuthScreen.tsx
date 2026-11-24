'use client';

import { useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { loginParent, registerParent } from '@/lib/portal-auth/actions';
import PasswordInput from '@/components/portal/PasswordInput';
import PendingSubmitButton from '@/components/portal/PendingSubmitButton';
import Captcha from '@/components/security/Captcha';
import type { AppLocale } from '@/i18n/routing';

type Mode = 'login' | 'signup';

// The navy panel is one fixed-shape parallelogram (width 90% of the
// container, clip-path never changes) that is only ever moved via its `left`
// offset — never re-clipped or resized — so its diagonal edge holds the same
// angle throughout the slide instead of warping or flattening mid-transition.
// The two resting positions were solved so each end is flush against its
// screen edge with no gap: docked right, its right side overshoots past 100%
// (clipped by the container's overflow-hidden); docked left, its left side
// overshoots past 0% the same way.
const BLADE_LEFT: Record<Mode, string> = { login: '41%', signup: '-31%' };
const BLADE_CLIP = 'polygon(20% 0, 100% 0, 80% 100%, 0% 100%)';

// From that geometry, the white area beside the docked blade is never
// narrower than 41% of the screen (its narrow end is at the bottom for login,
// the top for sign-up). Each form column is sized to exactly that strip, with
// percentage margins, so at any width the form keeps the same clearance from
// the diagonal instead of sliding under it once half the screen gets narrow.
// Columns scroll rather than clip when the window is shorter than the form.

export default function ParentAuthScreen({
  locale,
  initialMode,
  loginError,
  loginSaved,
  registerError,
  returnTo = null,
  lockoutMinutes = 15,
  captchaSiteKey = null,
}: {
  locale: AppLocale;
  initialMode: Mode;
  loginError?: string;
  loginSaved?: string;
  registerError?: string;
  // Public page the visitor came from (already validated), for the back link
  returnTo?: string | null;
  // Minutes left when loginError is "throttled"
  lockoutMinutes?: number;
  captchaSiteKey?: string | null;
}) {
  const t = useTranslations('parentPortal.auth');
  const [mode, setMode] = useState<Mode>(initialMode);
  const animatingRef = useRef(false);

  const bladeRef = useRef<HTMLDivElement>(null);
  const loginPanelRef = useRef<HTMLDivElement>(null);
  const signupPanelRef = useRef<HTMLDivElement>(null);
  const loginBladeTextRef = useRef<HTMLDivElement>(null);
  const signupBladeTextRef = useRef<HTMLDivElement>(null);

  // The steady-state (non-animating) visibility of each panel/text/blade is
  // derived straight from `mode` in render, not set imperatively in an
  // effect — an effect only runs after the browser's first paint, which for
  // the server-rendered HTML left a frame (visible as a flash on navigation)
  // where both forms and both blade texts were sitting on top of each other
  // at full opacity before JS corrected it. Deriving from render means the
  // very first paint (SSR included) already has the right one hidden.
  const loginActive = mode === 'login';

  const animateTo = (target: Mode) => {
    if (target === mode || animatingRef.current) return;
    animatingRef.current = true;

    const leavingPanel = mode === 'login' ? loginPanelRef.current : signupPanelRef.current;
    const enteringPanel = target === 'login' ? loginPanelRef.current : signupPanelRef.current;
    const leavingText = mode === 'login' ? loginBladeTextRef.current : signupBladeTextRef.current;
    const enteringText = target === 'login' ? loginBladeTextRef.current : signupBladeTextRef.current;
    const enteringFields = enteringPanel?.querySelectorAll('[data-field]') ?? [];

    const tl = gsap.timeline({
      defaults: { ease: 'expo.inOut' },
      onComplete: () => {
        setMode(target);
        animatingRef.current = false;
      },
    });

    tl.set(enteringPanel, { pointerEvents: 'none' }, 0)
      .to(leavingPanel, { opacity: 0, y: -14, duration: 0.35, ease: 'power2.out' }, 0)
      .set(leavingPanel, { pointerEvents: 'none' }, 0.35)
      // The blade — the single "physical" element in this whole transition —
      // gets the full 0.9-1.2s cinematic travel; everything else is timed
      // relative to it rather than the reverse.
      .to(bladeRef.current, { left: BLADE_LEFT[target], duration: 1.05 }, 0.05)
      .to(leavingText, { opacity: 0, y: -10, duration: 0.3 }, 0.15)
      .fromTo(enteringText, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4 }, 0.55)
      .fromTo(
        enteringPanel,
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out', onStart: () => gsap.set(enteringPanel, { pointerEvents: 'auto' }) },
        0.65
      )
      .fromTo(
        enteringFields,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.4, stagger: 0.05, ease: 'power2.out' },
        0.72
      );
  };

  return (
    <div className="relative isolate min-h-screen w-full overflow-hidden bg-white">
      <Link
        href={returnTo ?? '/'}
        className="absolute left-4 top-4 z-30 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-stone transition hover:text-ink xs:left-6 xs:top-6"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t('backToWebsite')}
      </Link>

      {/* Login form — pinned to the left half, never moves */}
      <div
        ref={loginPanelRef}
        className="absolute inset-y-0 left-0 z-20 flex w-full flex-col overflow-y-auto px-6 py-20 sm:px-16 sm:py-10 lg:w-[41%] lg:pl-[5%] lg:pr-[4%] short:py-6 shorter:py-4"
        style={{ opacity: loginActive ? 1 : 0, pointerEvents: loginActive ? 'auto' : 'none' }}
      >
        <div className="my-auto w-full max-w-md">
          <span className="block text-sm font-bold uppercase tracking-[0.3em] text-stone">{t('brand')}</span>
          <h1 className="mt-4 inline-block border-b-4 border-[#ff8c42] pb-3 font-display text-4xl font-bold text-ink sm:text-5xl lg:text-6xl short:mt-2 short:text-5xl shorter:text-4xl">{t('signIn')}</h1>

          <form action={loginParent} className="mt-12 space-y-7 short:mt-8 short:space-y-5 shorter:mt-6 shorter:space-y-4">
            <input type="hidden" name="locale" value={locale} />
            {returnTo ? <input type="hidden" name="from" value={returnTo} /> : null}

            <div data-field className="space-y-2 short:space-y-1.5 shorter:space-y-1">
              <label htmlFor="parent-login-email" className="text-sm font-semibold uppercase tracking-[0.2em] text-stone">
                {t('email')}
              </label>
              <input
                id="parent-login-email"
                name="email"
                type="email"
                required
                className="w-full rounded-xl border border-ink/10 bg-slate-50 px-5 py-4 text-base text-ink outline-none transition focus:border-accent"
                placeholder="you@example.com"
              />
            </div>

            <div data-field className="space-y-2 short:space-y-1.5 shorter:space-y-1">
              <label className="text-sm font-semibold uppercase tracking-[0.2em] text-stone">{t('password')}</label>
              <PasswordInput name="password" autoComplete="current-password" />
            </div>

            {loginSaved === 'reset' ? (
              <p data-field className="text-sm font-semibold text-emerald-600">
                {t('passwordReset')}
              </p>
            ) : loginSaved === 'password-changed' ? (
              <p data-field className="text-sm font-semibold text-emerald-600">
                {t('passwordChanged')}
              </p>
            ) : null}
            <Captcha siteKey={captchaSiteKey} action="parent-login" locale={locale} />

            {loginError === 'throttled' ? (
              <p data-field className="text-sm font-semibold text-red-600">
                {t('lockedOut', { minutes: lockoutMinutes })}
              </p>
            ) : loginError === 'captcha' ? (
              <p data-field className="text-sm font-semibold text-red-600">
                {t('captchaFailed')}
              </p>
            ) : loginError === 'frozen' ? (
              <p data-field className="text-sm font-semibold text-red-600">
                {t('accountSuspended')}
              </p>
            ) : loginError === 'pending' ? (
              <p data-field className="text-sm font-semibold text-amber-700">
                {t('accountPending')}
              </p>
            ) : loginError === 'rejected' ? (
              <p data-field className="text-sm font-semibold text-red-600">
                {t('accountRejected')}
              </p>
            ) : loginError ? (
              <p data-field className="text-sm font-semibold text-red-600">
                {t('incorrectCredentials')}
              </p>
            ) : null}

            <PendingSubmitButton
              data-field
              className="w-full rounded-full bg-[#0b1a3a] px-6 py-4 text-base font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-accent"
            >
              {t('logIn')}
            </PendingSubmitButton>
          </form>

          <div data-field className="mt-6 flex items-center justify-between text-sm">
            <Link href="/parent-portal/forgot-password" className="font-semibold text-stone hover:text-ink">
              {t('forgotPassword')}
            </Link>
            <button type="button" onClick={() => animateTo('signup')} className="font-semibold text-accent hover:underline">
              {t('createAccount')}
            </button>
          </div>
        </div>
      </div>

      {/* Sign-up form — pinned to the right half, never moves */}
      <div
        ref={signupPanelRef}
        className="absolute inset-y-0 right-0 z-20 flex w-full flex-col overflow-y-auto px-6 py-20 sm:px-16 sm:py-10 lg:w-[41%] lg:pl-[4%] lg:pr-[5%] short:py-6 shorter:py-4"
        style={{ opacity: loginActive ? 0 : 1, pointerEvents: loginActive ? 'none' : 'auto' }}
      >
        <div className="my-auto ml-auto w-full max-w-md">
          <span className="block text-sm font-bold uppercase tracking-[0.3em] text-stone">{t('brand')}</span>
          <h1 className="mt-4 inline-block border-b-4 border-[#ff8c42] pb-3 font-display text-4xl font-bold text-ink sm:text-5xl lg:text-6xl short:mt-2 short:text-5xl shorter:text-4xl">{t('signUp')}</h1>

          <form action={registerParent} className="mt-10 space-y-5 short:mt-6 short:space-y-3 shorter:mt-5 shorter:space-y-2.5">
            <input type="hidden" name="locale" value={locale} />
            {returnTo ? <input type="hidden" name="from" value={returnTo} /> : null}

            <div data-field className="space-y-2 short:space-y-1.5 shorter:space-y-1">
              <label className="text-sm font-semibold uppercase tracking-[0.2em] text-stone">{t('fullName')}</label>
              <input
                name="fullName"
                required
                className="w-full rounded-xl border border-ink/10 bg-slate-50 px-5 py-3.5 text-base text-ink outline-none transition focus:border-accent shorter:py-2.5"
              />
            </div>

            <div data-field className="space-y-2 short:space-y-1.5 shorter:space-y-1">
              <label className="text-sm font-semibold uppercase tracking-[0.2em] text-stone">{t('email')}</label>
              <input
                name="email"
                type="email"
                required
                className="w-full rounded-xl border border-ink/10 bg-slate-50 px-5 py-3.5 text-base text-ink outline-none transition focus:border-accent shorter:py-2.5"
                placeholder="you@example.com"
              />
            </div>

            {/* Not in the original field list, but required — phone is a
                unique account identifier used for SMS password resets. */}
            <div data-field className="space-y-2 short:space-y-1.5 shorter:space-y-1">
              <label className="text-sm font-semibold uppercase tracking-[0.2em] text-stone">{t('phoneNumber')}</label>
              <input
                name="phone"
                type="tel"
                required
                className="w-full rounded-xl border border-ink/10 bg-slate-50 px-5 py-3.5 text-base text-ink outline-none transition focus:border-accent shorter:py-2.5"
                placeholder="+216 ..."
              />
            </div>

            <div data-field className="space-y-2 short:space-y-1.5 shorter:space-y-1">
              <label className="text-sm font-semibold uppercase tracking-[0.2em] text-stone">{t('password')}</label>
              <PasswordInput name="password" autoComplete="new-password" inputClassName="shorter:py-2.5" />
            </div>

            <div data-field className="space-y-2 short:space-y-1.5 shorter:space-y-1">
              <label className="text-sm font-semibold uppercase tracking-[0.2em] text-stone">{t('confirmPassword')}</label>
              <PasswordInput name="confirmPassword" autoComplete="new-password" inputClassName="shorter:py-2.5" />
            </div>

            <Captcha siteKey={captchaSiteKey} action="parent-register" locale={locale} />

            {registerError === 'throttled' ? (
              <p data-field className="text-sm font-semibold text-red-600">
                {t('tooManyAttempts')}
              </p>
            ) : registerError === 'captcha' ? (
              <p data-field className="text-sm font-semibold text-red-600">
                {t('captchaFailed')}
              </p>
            ) : registerError === 'exists' ? (
              <p data-field className="text-sm font-semibold text-red-600">
                {t('accountExists')}
              </p>
            ) : registerError ? (
              <p data-field className="text-sm font-semibold text-red-600">
                {t('checkForm')}
              </p>
            ) : null}

            <PendingSubmitButton
              data-field
              className="w-full rounded-full bg-[#0b1a3a] px-6 py-3.5 text-base font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-accent short:py-3 shorter:py-2.5"
            >
              {t('createAccountButton')}
            </PendingSubmitButton>
          </form>

          <p data-field className="mt-6 text-center text-sm text-stone short:mt-4">
            {t('alreadyHaveAccount')}{' '}
            <button type="button" onClick={() => animateTo('login')} className="font-semibold text-accent hover:underline">
              {t('signIn')}
            </button>
          </p>
        </div>
      </div>

      {/* The sliding navy blade */}
      <div
        ref={bladeRef}
        className="absolute inset-y-0 z-10 hidden w-[90%] bg-[#0b1a3a] text-center lg:block"
        style={{ clipPath: BLADE_CLIP, willChange: 'left', left: BLADE_LEFT[mode] }}
      >
        {/* The blade's own box is 90% wide and overshoots off-screen on one
            side in each docked state (see BLADE_LEFT/BLADE_CLIP comment
            above), so its geometric center isn't the visible navy area's
            center — each text block gets its own hand-tuned anchor instead
            of a shared flex-center. */}
        {/* Outer div: static positioning only (left/top/-50%,-50% centering),
            never touched by GSAP. Inner div: the only thing GSAP animates
            (opacity/y) — keeping the two apart means GSAP's `y` tween can't
            clobber the percentage-based centering transform on the outer
            one (GSAP owns whatever `transform` it animates outright, so
            mixing an animated `y` onto an element that also needs a fixed
            translate(-50%,-50%) for positioning is a recipe for the two
            fighting over the same CSS property). */}
        <div className="absolute w-[320px] max-w-[85vw] px-6 lg:w-[360px] xl:w-[440px] 2xl:w-[640px]" style={{ left: '38%', top: '36%', transform: 'translate(-50%, -50%)' }}>
          <div ref={loginBladeTextRef} style={{ opacity: loginActive ? 1 : 0 }}>
            <span className="text-base font-bold uppercase tracking-[0.3em] text-[#ff8c42]">BrainTrain</span>
            <h2 className="mt-6 font-display text-4xl font-bold leading-[0.95] text-white lg:text-5xl xl:text-6xl 2xl:text-7xl">
              {t('welcomeBack')} <span className="text-[#ff8c42]">{t('welcomeBackAccent')}</span>
            </h2>
          </div>
        </div>
        <div className="absolute w-[320px] max-w-[85vw] px-6 lg:w-[360px] xl:w-[440px] 2xl:w-[640px]" style={{ left: '62%', top: '36%', transform: 'translate(-50%, -50%)' }}>
          <div ref={signupBladeTextRef} style={{ opacity: loginActive ? 0 : 1 }}>
            <span className="text-sm font-bold uppercase tracking-[0.3em] text-[#ff8c42]">BrainTrain</span>
            <h2 className="mt-5 font-display text-4xl font-bold leading-[0.95] text-white lg:text-5xl xl:text-6xl 2xl:text-7xl">
              {t('joinThe')}
              <br />
              <span className="text-[#ff8c42]">{t('joinTheAccent')}</span>
            </h2>
            <p className="mt-8 text-base leading-relaxed text-white/60 xl:text-lg">{t('joinSubtext')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
