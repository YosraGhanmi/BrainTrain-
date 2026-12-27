import crypto from 'crypto';
import { signToken, verifyToken } from '@/lib/auth/signed-token';

// Uses Node's crypto module. Proxy runs on Node.js in this Next.js version,
// so proxy.ts can check the signature too (see adminGate there); whether a
// session was signed out is checked against the database in lib/admin/guard.ts.
export const SESSION_COOKIE_NAME = 'braintrain_admin_session';
// Kept short; signing out revokes the session before then (lib/auth/admin-revocation.ts)
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function envValue(name: 'ADMIN_SESSION_SECRET' | 'ADMIN_PASSWORD' | 'ADMIN_EMAIL'): string | null {
  const value = process.env[name]?.trim();
  return value ? value : null;
}

function getSecret(): string | null {
  return envValue('ADMIN_SESSION_SECRET');
}

function getAdminPassword(): string | null {
  return envValue('ADMIN_PASSWORD');
}

function getAdminEmail(): string | null {
  return envValue('ADMIN_EMAIL');
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function adminSignInConfigured(): boolean {
  return Boolean(getAdminEmail() && getAdminPassword() && getSecret());
}

export function checkCredentials(email: string, password: string): boolean {
  const configuredEmail = getAdminEmail();
  const configuredPassword = getAdminPassword();
  if (!configuredEmail || !configuredPassword || !getSecret()) return false;

  const emailOk = timingSafeStringEqual(email.trim().toLowerCase(), configuredEmail.trim().toLowerCase());
  const passwordOk = timingSafeStringEqual(password, configuredPassword);
  return emailOk && passwordOk;
}

export function createSessionToken(): string {
  // Each session has its own id, so signing out can revoke that one session
  return signToken('admin-session', { jti: crypto.randomUUID() }, SESSION_TTL_MS);
}

export type AdminSessionClaims = { jti: string; exp: number };

// The session's id and expiry when the token is genuine and current. Tokens
// from before sessions had an id are refused: their holder signs in again.
export function readSessionToken(token: string | undefined | null): AdminSessionClaims | null {
  const claims = verifyToken('admin-session', token);
  if (!claims || typeof claims.jti !== 'string' || !claims.jti || typeof claims.exp !== 'number') return null;
  return { jti: claims.jti, exp: claims.exp };
}

export function verifySessionToken(token: string | undefined | null): boolean {
  return readSessionToken(token) !== null;
}
