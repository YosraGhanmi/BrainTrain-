import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { requestPasswordResetOtp } from '@/lib/portal-auth/actions';
import AuthCard from '@/components/portal/AuthCard';
import PendingSubmitButton from '@/components/portal/PendingSubmitButton';
import Captcha from '@/components/security/Captcha';
import { captchaSiteKey } from '@/lib/captcha/turnstile';
import type { AppLocale } from '@/i18n/routing';

// Reads the URL parameters (?error=captcha) on every request
export const dynamic = 'force-dynamic';

export default async function ForgotPasswordPage(props: {
  params: Promise<{ locale: AppLocale }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  const t = await getTranslations({ locale: params.locale, namespace: 'parentPortal.forgotPassword' });
  return (
    <AuthCard eyebrow={t('eyebrow')} title={t('title')}>
      <p className="mt-3 text-sm text-stone">{t('body')}</p>
      <form action={requestPasswordResetOtp} className="mt-8 space-y-5">
        <input type="hidden" name="locale" value={params.locale} />
        <div className="space-y-1.5">
          <label className="text-sm font-semibold text-stone">{t('phoneNumber')}</label>
          <input name="phone" type="tel" required autoFocus className="w-full rounded-xl border border-ink/10 bg-slate-50 px-5 py-3.5 outline-none focus:border-accent" placeholder="+216 ..." />
        </div>
        <Captcha siteKey={captchaSiteKey()} action="password-reset" locale={params.locale} />
        {searchParams.error === 'captcha' ? (
          <p className="text-sm font-semibold text-red-600">{t('captchaFailed')}</p>
        ) : null}
        <PendingSubmitButton className="w-full rounded-full bg-ink px-6 py-3.5 text-base font-semibold uppercase tracking-wide text-white transition hover:bg-accent">
          {t('sendResetCode')}
        </PendingSubmitButton>
      </form>
      <p className="mt-6 text-center text-sm text-stone">
        <Link href="/parent-portal/login" className="font-semibold text-accent">
          {t('backToLogin')}
        </Link>
      </p>
    </AuthCard>
  );
}
