import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { readSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { isAdminSessionRevoked } from '@/lib/auth/admin-revocation';
import { getPortalSessionUser } from '@/lib/portal-auth/session';

export type AdminSessionInfo =
  | { kind: 'admin' }
  | { kind: 'secretary'; fullName: string; email: string };

// Two independent auth mechanisms share the admin panel:
//  - the single env-configured Admin, via a signed cookie; a signed-out
//    session is refused even while its cookie has not expired
//  - real Secretary accounts (User rows, role SECRETARY), via the same
//    DB-backed portal session parents/teachers use — so freezing/deleting a
//    secretary account from /admin/secretaries takes effect immediately.
export async function getAdminSession(): Promise<AdminSessionInfo | null> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const admin = readSessionToken(token);
  if (admin && !(await isAdminSessionRevoked(admin.jti))) return { kind: 'admin' };

  const user = await getPortalSessionUser();
  if (user && user.role === 'SECRETARY') {
    return { kind: 'secretary', fullName: user.fullName, email: user.email };
  }

  return null;
}

export async function requireAdmin(): Promise<AdminSessionInfo> {
  const session = await getAdminSession();
  if (!session) redirect('/admin/login');
  return session;
}

// For pages/actions restricted to the real Admin — website content, course
// catalog, pricing, scheduling, and secretary-account management. Secretaries
// get redirected/bounced back to the dashboard rather than a login page,
// since they *are* authenticated, just not permitted here.
export async function requireAdminOnly(): Promise<Extract<AdminSessionInfo, { kind: 'admin' }>> {
  const session = await requireAdmin();
  if (session.kind !== 'admin') redirect('/admin');
  return session;
}
