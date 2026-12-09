// N-14, N-16:
// - Rotate pre-login CSRF token on /sign-in and /sign-up to prevent login CSRF and session fixation.
// - Move /device?code=... into a 10-minute HttpOnly cookie and redirect to /device so the code is never shown in the URL bar.
import { NextResponse, type NextRequest } from 'next/server';

const CSRF_COOKIE_NAME = 'ddl_csrf';
const DEVICE_CODE_COOKIE_NAME = 'ddl_device_code';
const PRE_LOGIN_CSRF_TTL_SECONDS = 60 * 60;
const DEVICE_CODE_COOKIE_TTL_SECONDS = 10 * 60; // N-16: 10 minutes

function generatePreLoginCsrfToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function middleware(request: NextRequest): NextResponse {
  if (request.method !== 'GET') {
    return NextResponse.next();
  }

  const { pathname, searchParams } = request.nextUrl;
  const isProd = process.env['NODE_ENV'] === 'production';

  if (pathname === '/device') {
    const rawCode = searchParams.get('code')?.trim().toUpperCase() ?? '';
    if (!rawCode) {
      return NextResponse.next();
    }
    const cleanUrl = request.nextUrl.clone();
    cleanUrl.searchParams.delete('code');
    const redirectRes = NextResponse.redirect(cleanUrl);
    redirectRes.cookies.set({
      name: DEVICE_CODE_COOKIE_NAME,
      value: rawCode,
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd,
      maxAge: DEVICE_CODE_COOKIE_TTL_SECONDS,
    });
    return redirectRes;
  }

  const response = NextResponse.next();
  response.cookies.set({
    name: CSRF_COOKIE_NAME,
    value: generatePreLoginCsrfToken(),
    path: '/',
    sameSite: 'lax',
    httpOnly: false,
    secure: isProd,
    maxAge: PRE_LOGIN_CSRF_TTL_SECONDS,
  });
  return response;
}

export const config = {
  matcher: ['/sign-in', '/sign-up', '/device'],
};
