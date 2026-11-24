import crypto from 'crypto';
import { headers } from 'next/headers';
import { prisma } from '@/lib/db/prisma';

// Attempt counters for sign-ins, one-time codes and the public forms, kept in
// the database so they hold across restarts. A key is counted inside a fixed
// window; once the window has passed the count starts again.

const MINUTE = 60 * 1000;
export const WINDOW = { tenMinutes: 10 * MINUTE, fifteenMinutes: 15 * MINUTE, hour: 60 * MINUTE } as const;

// Only the hash is stored: keys are built from emails, phones and addresses
function hashKey(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex');
}

// The visitor's address as Nginx reports it (see scripts/vps/setup.sh). The
// X-Forwarded-For fallback takes the last entry, the one the proxy appended,
// since everything before it comes from the visitor and can be made up.
export async function clientIp(): Promise<string> {
  const list = await headers();
  const real = list.get('x-real-ip')?.trim();
  if (real) return real;
  const forwarded = list.get('x-forwarded-for')?.split(',').pop()?.trim();
  return forwarded || 'unknown';
}

// Counts one attempt for `key`. False once more than `max` were made inside
// the window. A single statement, so parallel requests can't slip past.
export async function takeAttempt(key: string, max: number, windowMs: number): Promise<boolean> {
  const rows = await prisma.$queryRaw<Array<{ count: number }>>`
    INSERT INTO "auth_attempts" ("key", "count", "windowStart")
    VALUES (${hashKey(key)}, 1, now())
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "auth_attempts"."windowStart" < now() - (${windowMs} * interval '1 millisecond') THEN 1
        ELSE "auth_attempts"."count" + 1
      END,
      "windowStart" = CASE
        WHEN "auth_attempts"."windowStart" < now() - (${windowMs} * interval '1 millisecond') THEN now()
        ELSE "auth_attempts"."windowStart"
      END
    RETURNING "count"`;
  return Number(rows[0]?.count ?? max + 1) <= max;
}

// Every key must still have attempts left. All of them are counted, so a
// blocked address keeps counting against the account it is hammering.
export async function takeAttempts(checks: Array<[key: string, max: number, windowMs: number]>): Promise<boolean> {
  const results = await Promise.all(checks.map(([key, max, windowMs]) => takeAttempt(key, max, windowMs)));
  return results.every(Boolean);
}

// ---------------------------------------------------------------------------
// Sign-in lockout
// ---------------------------------------------------------------------------
// Unlike the counters above, only failures count, and reaching the limit
// blocks the key for a fixed time: 5 wrong passwords within 15 minutes, then
// 15 minutes during which no password is even checked.

export const LOCKOUT = { failures: 5, windowMs: 15 * MINUTE, lockMs: 15 * MINUTE } as const;

// [key, failures allowed before the lock]
export type LockoutRule = [key: string, maxFailures: number];

// The keys for one sign-in form. `account` names what is being signed into
// (an email, or "admin"). Three counters:
// - this account from this address: the 5-try limit people see
// - this account from anywhere: stops one account being tried from many
//   addresses, set higher so a stranger can't lock someone out as easily
// - this address on any account: stops one machine going through a list
export async function signInRules(account: string): Promise<LockoutRule[]> {
  const ip = await clientIp();
  return [
    [`fail:${account}|${ip}`, LOCKOUT.failures],
    [`fail:${account}`, 20],
    [`fail-ip:${ip}`, 20],
  ];
}

// Milliseconds before the first of these keys unlocks; 0 when none is locked
export async function lockedForMs(rules: LockoutRule[]): Promise<number> {
  const rows = await prisma.authAttempt.findMany({
    where: { key: { in: rules.map(([key]) => hashKey(key)) }, lockedUntil: { gt: new Date() } },
    select: { lockedUntil: true },
  });
  return rows.reduce((longest, row) => Math.max(longest, row.lockedUntil!.getTime() - Date.now()), 0);
}

// Whole minutes to show in "try again in N minutes"
export function minutesLeft(ms: number): number {
  return Math.max(1, Math.ceil(ms / MINUTE));
}

// Counts one failure against every key. A key that reaches its limit is
// locked and its count starts again from zero. One statement per key, so
// parallel requests can't slip past.
export async function recordFailure(rules: LockoutRule[]): Promise<void> {
  const windowMs = LOCKOUT.windowMs;
  const lockMs = LOCKOUT.lockMs;
  await Promise.all(
    rules.map(([key, max]) => prisma.$executeRaw`
      INSERT INTO "auth_attempts" ("key", "count", "windowStart", "lockedUntil")
      VALUES (${hashKey(key)}, 1, now(), CASE WHEN 1 >= ${max} THEN now() + (${lockMs} * interval '1 millisecond') END)
      ON CONFLICT ("key") DO UPDATE SET
        "lockedUntil" = CASE
          WHEN (CASE WHEN "auth_attempts"."windowStart" < now() - (${windowMs} * interval '1 millisecond') THEN 1 ELSE "auth_attempts"."count" + 1 END) >= ${max}
            THEN now() + (${lockMs} * interval '1 millisecond')
          ELSE "auth_attempts"."lockedUntil"
        END,
        "count" = CASE
          WHEN (CASE WHEN "auth_attempts"."windowStart" < now() - (${windowMs} * interval '1 millisecond') THEN 1 ELSE "auth_attempts"."count" + 1 END) >= ${max}
            THEN 0
          WHEN "auth_attempts"."windowStart" < now() - (${windowMs} * interval '1 millisecond') THEN 1
          ELSE "auth_attempts"."count" + 1
        END,
        "windowStart" = CASE
          WHEN "auth_attempts"."windowStart" < now() - (${windowMs} * interval '1 millisecond') THEN now()
          ELSE "auth_attempts"."windowStart"
        END`),
  );
}

// After a successful sign-in: clears this account-and-address counter only.
// The wider counters are left to run out, so a real sign-in in the middle of
// an attack doesn't hand the attacker a fresh set of tries.
export async function clearFailures(rules: LockoutRule[]): Promise<void> {
  const [own] = rules;
  if (own) await clearAttempts(own[0]);
}

// After a successful sign-in, so earlier typos don't count against the next one
export async function clearAttempts(key: string): Promise<void> {
  await prisma.authAttempt.deleteMany({ where: { key: hashKey(key) } });
}

// Old counters are only housekeeping; called from the daily cron
export async function purgeOldAttempts(): Promise<number> {
  const { count } = await prisma.authAttempt.deleteMany({ where: { windowStart: { lt: new Date(Date.now() - 24 * WINDOW.hour) } } });
  return count;
}
