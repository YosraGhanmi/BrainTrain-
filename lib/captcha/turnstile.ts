import { clientIp } from '@/lib/auth/rate-limit';

// Cloudflare Turnstile, the invisible "are you a person" check on the public
// forms and the sign-in pages. Most visitors never see anything; a box only
// appears when Cloudflare is unsure. Free, and it sets no advertising
// cookies, unlike reCAPTCHA.
//
// Switched on by setting both keys in the environment (Cloudflare dashboard >
// Turnstile > add the site, mode "Invisible"). Without them the forms work as
// before, which keeps local development and the e2e tests simple.

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

// The hidden field the widget adds to its form
export const CAPTCHA_FIELD = 'cf-turnstile-response';

// What each form tells Cloudflare it is. The server checks it, so a token
// earned on the contact form can't be spent on a sign-in.
export type CaptchaAction =
  | 'admin-login'
  | 'reception-login'
  | 'teacher-login'
  | 'parent-login'
  | 'parent-register'
  | 'password-reset'
  | 'preinscription'
  | 'holiday-camp'
  | 'contact';

function keys(): { siteKey: string; secretKey: string } | null {
  const siteKey = process.env.TURNSTILE_SITE_KEY?.trim();
  const secretKey = process.env.TURNSTILE_SECRET_KEY?.trim();
  return siteKey && secretKey ? { siteKey, secretKey } : null;
}

let warned = false;

// For the pages: the public key the widget needs, or null when the check is off
export function captchaSiteKey(): string | null {
  return keys()?.siteKey ?? null;
}

// True when the form was sent by a person (or when the check is switched off).
// Anything else fails: a missing or reused token, a token from another form,
// and Cloudflare not answering.
export async function captchaPasses(formData: FormData, action: CaptchaAction): Promise<boolean> {
  return verifyCaptchaToken(formData.get(CAPTCHA_FIELD), action);
}

export async function verifyCaptchaToken(token: unknown, action: CaptchaAction): Promise<boolean> {
  const configured = keys();
  if (!configured) {
    if (process.env.NODE_ENV === 'production' && !warned) {
      warned = true;
      console.warn('[captcha] TURNSTILE_SITE_KEY / TURNSTILE_SECRET_KEY are not set: forms are not protected by a captcha.');
    }
    return true;
  }
  if (typeof token !== 'string' || !token || token.length > 2048) return false;

  const body = new URLSearchParams({ secret: configured.secretKey, response: token });
  const ip = await clientIp();
  if (ip !== 'unknown') body.set('remoteip', ip);

  try {
    const response = await fetch(VERIFY_URL, {
      method: 'POST',
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return false;
    const result = (await response.json()) as {
      success?: boolean;
      action?: string;
      metadata?: { result_with_testing_key?: boolean };
    };
    // Cloudflare's public test keys answer without the action
    const actionMatches = result.action === action || result.metadata?.result_with_testing_key === true;
    return result.success === true && actionMatches;
  } catch {
    return false;
  }
}
