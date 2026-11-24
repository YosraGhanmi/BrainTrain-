import { getTranslations } from 'next-intl/server';
import { loginTeacher } from '@/lib/portal-auth/actions';
import PasswordInput from '@/components/portal/PasswordInput';
import BrandedAuthPanel from '@/components/portal/BrandedAuthPanel';
import PendingSubmitButton from '@/components/portal/PendingSubmitButton';
import Captcha from '@/components/security/Captcha';
import { captchaSiteKey } from '@/lib/captcha/turnstile';
import { lockoutMinutes } from '@/lib/auth/lockout-minutes';
import type { AppLocale } from '@/i18n/routing';

// Reads the session cookie / URL parameters on every request
export const dynamic = 'force-dynamic';

export default async function TeacherLoginPage(
  props: {
    params: Promise<{ locale: AppLocale }>;
    searchParams: Promise<{ error?: string; wait?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const t = await getTranslations({ locale: params.locale, namespace: 'teacherPortal.login' });
  return (
    <BrandedAuthPanel
      eyebrow={t('eyebrow')}
      title={t('signIn')}
      backHref="/"
      backLabel={t('returnToWebsite')}
      heading={[t('welcome'), t('welcomeAccent')]}
      tagline={t('tagline')}
    >
      <form action={loginTeacher} className="mt-12 space-y-7">
        <input type="hidden" name="locale" value={params.locale} />

        <div className="space-y-2">
          <label htmlFor="teacher-login-email" className="text-sm font-semibold uppercase tracking-[0.2em] text-stone">
            {t('email')}
          </label>
          <input
            id="teacher-login-email"
            name="email"
            type="email"
            required
            autoFocus
            className="w-full rounded-xl border border-ink/10 bg-slate-50 px-5 py-4 text-base text-ink outline-none transition focus:border-accent"
            placeholder="you@braintrain.tn"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-semibold uppercase tracking-[0.2em] text-stone">{t('password')}</label>
          <PasswordInput name="password" autoComplete="current-password" />
        </div>

        <Captcha siteKey={captchaSiteKey()} action="teacher-login" locale={params.locale} />

        {searchParams.error === 'throttled' ? (
          <p className="text-sm font-semibold text-red-600">{t('lockedOut', { minutes: lockoutMinutes(searchParams.wait) })}</p>
        ) : searchParams.error === 'captcha' ? (
          <p className="text-sm font-semibold text-red-600">{t('captchaFailed')}</p>
        ) : searchParams.error === 'frozen' ? (
          <p className="text-sm font-semibold text-red-600">{t('accountSuspended')}</p>
        ) : searchParams.error ? (
          <p className="text-sm font-semibold text-red-600">{t('incorrectCredentials')}</p>
        ) : null}

        <PendingSubmitButton
          className="w-full rounded-full bg-[#0b1a3a] px-6 py-4 text-base font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-accent"
        >
          {t('logIn')}
        </PendingSubmitButton>
      </form>

      <p className="mt-6 text-center text-sm text-stone">{t('accountsCreatedByStaff')}</p>
    </BrandedAuthPanel>
  );
}
