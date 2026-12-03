// N-14: Rotate pre-login CSRF token on /sign-in and /sign-up to prevent login CSRF and session fixation.
import { NextResponse, type NextRequest } from 'next/server';

const CSRF_COOKIE_NAME = 'ddl_csrf';
const PRE_LOGIN_CSRF_TTL_SECONDS = 60 * 60;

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
  const response = NextResponse.next();
  if (request.method === 'GET') {
    response.cookies.set({
      name: CSRF_COOKIE_NAME,
      value: generatePreLoginCsrfToken(),
      path: '/',
      sameSite: 'lax',
      httpOnly: false,
      secure: process.env['NODE_ENV'] === 'production',
      maxAge: PRE_LOGIN_CSRF_TTL_SECONDS,
    });
  }
  return response;
}

export const config = {
  matcher: ['/sign-in', '/sign-up'],
};
