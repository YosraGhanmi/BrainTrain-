'use client';

import { useEffect, useRef } from 'react';

// The Cloudflare Turnstile widget (see lib/captcha/turnstile.ts). Place it
// inside a <form>: it adds a hidden "cf-turnstile-response" field to it.
//
// It stays invisible unless Cloudflare wants the visitor to tick a box. If
// the form is sent before the check has finished, the submit waits for it
// and then goes through on its own, so a fast typist or a password manager
// doesn't hit an error. Renders nothing when the check is switched off.

type TurnstileApi = {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
// How long a submit waits for the check before going through anyway (the
// server then refuses it with a message, instead of the button doing nothing)
const MAX_WAIT_MS = 10_000;

let scriptLoading: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptLoading) {
    scriptLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT_SRC;
      script.async = true;
      script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile missing')));
      script.onerror = () => {
        scriptLoading = null;
        reject(new Error('turnstile blocked'));
      };
      document.head.appendChild(script);
    });
  }
  return scriptLoading;
}

type Props = {
  siteKey: string | null;
  action: string;
  locale?: string;
  className?: string;
};

export default function Captcha({ siteKey, action, locale, className = '' }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const form = box?.closest('form');
    if (!siteKey || !box || !form) return;

    let api: TurnstileApi | null = null;
    let widgetId: string | null = null;
    let token = '';
    // The check could not run (blocked script, network): let submits through
    let broken = false;
    let waiting: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const release = () => {
      if (!waiting) return;
      clearTimeout(waiting);
      waiting = null;
      form.requestSubmit();
    };

    // Capture phase, on the form itself: runs before React's submit handling,
    // so a held submit never reaches the server action
    const onSubmit = (event: SubmitEvent) => {
      if (token || broken) {
        // A token works once: ask for the next one straight away, after the
        // form data (with this token) has been read
        token = '';
        setTimeout(() => {
          if (api && widgetId) api.reset(widgetId);
        }, 0);
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!waiting) {
        waiting = setTimeout(() => {
          waiting = null;
          broken = true;
          form.requestSubmit();
        }, MAX_WAIT_MS);
      }
    };
    form.addEventListener('submit', onSubmit, true);

    loadTurnstile()
      .then((turnstile) => {
        if (cancelled) return;
        api = turnstile;
        widgetId = turnstile.render(box, {
          sitekey: siteKey,
          action,
          appearance: 'interaction-only',
          language: locale ?? 'auto',
          callback: (value: string) => {
            token = value;
            broken = false;
            release();
          },
          'expired-callback': () => {
            token = '';
          },
          'error-callback': () => {
            broken = true;
            release();
          },
        });
      })
      .catch(() => {
        broken = true;
        release();
      });

    return () => {
      cancelled = true;
      if (waiting) clearTimeout(waiting);
      form.removeEventListener('submit', onSubmit, true);
      if (api && widgetId) api.remove(widgetId);
    };
  }, [siteKey, action, locale]);

  if (!siteKey) return null;
  return <div ref={boxRef} className={`empty:hidden ${className}`} />;
}
