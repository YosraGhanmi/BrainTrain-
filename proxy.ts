import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing';
import { SESSION_COOKIE_NAME, verifySessionToken } from './lib/auth/session';
import { PORTAL_SESSION_COOKIE_NAME } from './lib/portal-auth/cookie-name';

const intlMiddleware = createMiddleware(routing);

// A first lock on the admin panel, in front of every page, export and server
// action under /admin: without an admin or reception session nothing past the
// sign-in page is even rendered. The pages and actions still check the
// session in full themselves (lib/admin/guard.ts), since only they can see a
// signed-out admin session or a frozen reception account in the database.
function adminGate(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  if (pathname === '/admin/login' || pathname.startsWith('/admin/login/')) return NextResponse.next();

  const admin = verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  // A reception session is a random id checked against the database, which
  // the guard does; here only its presence can be checked
  const reception = Boolean(request.cookies.get(PORTAL_SESSION_COOKIE_NAME)?.value);
  if (admin || reception) return NextResponse.next();

  if (request.method === 'GET' || request.method === 'HEAD') {
    return NextResponse.redirect(new URL('/admin/login', request.url));
  }
  return new NextResponse('Unauthorized', { status: 401, headers: { 'Cache-Control': 'no-store' } });
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return adminGate(request);
  return intlMiddleware(request);
}

export const config = {
  matcher: ['/admin', '/admin/:path*', '/((?!api|admin|_next|.*\\..*).*)'],
};
