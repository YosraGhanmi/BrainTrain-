import { cache } from 'react';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db/prisma';
import { readSessionToken, SESSION_COOKIE_NAME, type AdminSessionClaims } from '@/lib/auth/session';

// The admin session cookie is signed, not stored, so signing out alone would
// leave a copied cookie usable until it expires. Signed-out sessions are kept
// here until then, and lib/admin/guard.ts refuses them.
const REVOKED_SETTING = 'admin_revoked_sessions';

type Revoked = { jti: string; exp: number }[];

function parse(value: unknown): Revoked {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (v): v is Revoked[number] => Boolean(v) && typeof v.jti === 'string' && typeof v.exp === 'number',
  );
}

// Read once per request, however many guards ask
const revokedIds = cache(async (): Promise<Set<string>> => {
  const row = await prisma.setting.findUnique({ where: { key: REVOKED_SETTING } });
  return new Set(parse(row?.value).map((r) => r.jti));
});

export async function isAdminSessionRevoked(jti: string): Promise<boolean> {
  return (await revokedIds()).has(jti);
}

async function revoke(session: AdminSessionClaims): Promise<void> {
  const row = await prisma.setting.findUnique({ where: { key: REVOKED_SETTING } });
  const now = Date.now();
  // Expired sessions are refused anyway: no need to keep them
  const kept = parse(row?.value).filter((r) => r.exp > now && r.jti !== session.jti);
  const value = [...kept, { jti: session.jti, exp: session.exp }];
  await prisma.setting.upsert({
    where: { key: REVOKED_SETTING },
    create: { key: REVOKED_SETTING, value },
    update: { value },
  });
}

// Signs this browser's admin session out for good: the session is revoked,
// then its cookie deleted
export async function endAdminSession(): Promise<void> {
  const store = await cookies();
  const session = readSessionToken(store.get(SESSION_COOKIE_NAME)?.value);
  if (session) await revoke(session);
  store.delete(SESSION_COOKIE_NAME);
}
