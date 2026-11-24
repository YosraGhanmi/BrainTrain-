'use server';

import { z } from 'zod';
import { addMessage } from '@/lib/messages/store';
import { clientIp, takeAttempt, WINDOW } from '@/lib/auth/rate-limit';
import { verifyCaptchaToken } from '@/lib/captcha/turnstile';

const contactSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(1).max(4000),
});

// Open to everyone, so the sender must pass the captcha, the input is checked
// and the number of messages per address is capped. A failed captcha is
// reported, so a person can try again; anything else that doesn't pass is
// dropped quietly.
export async function submitContactMessage(data: {
  name: string;
  email: string;
  message: string;
  captcha?: string;
}): Promise<{ ok: boolean; error?: 'captcha' }> {
  if (!(await verifyCaptchaToken(data.captcha, 'contact'))) return { ok: false, error: 'captcha' };
  const parsed = contactSchema.safeParse(data);
  if (!parsed.success) return { ok: true };
  if (!(await takeAttempt(`contact-ip:${await clientIp()}`, 5, WINDOW.tenMinutes))) return { ok: true };

  await addMessage(parsed.data);
  return { ok: true };
}
