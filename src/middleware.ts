import { NextResponse, NextRequest } from 'next/server';
import { isPublicRoute } from '@/utils/publicRoutes';
import { AUTH_COOKIE, REFRESH_COOKIE, isAuthTokenValid } from '@/utils/authToken';
import { refreshTokensWithBackend } from '@/utils/serverRefresh';
import {
  ACCESS_TOKEN_MAX_AGE,
  REFRESH_TOKEN_MAX_AGE,
  getAuthCookieDomain,
  withCookieValue,
} from '@/utils/authCookies';

function isStaticOrApiPath(pathname: string) {
  return (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/favicon') ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/sw.js' ||
    !!pathname.match(/\.(ico|png|jpg|svg|webp|css|js|webmanifest)$/)
  );
}

/**
 * Tenta renovar a sessão com o refresh token. Em sucesso, devolve a resposta
 * com o cabeçalho Cookie atualizado (para o SSR enxergar o token novo) e os
 * dois cookies gravados. Requer o backend com refresh token (PR #12).
 */
async function tryRefresh(req: NextRequest): Promise<NextResponse | null> {
  const refreshToken = req.cookies.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return null;

  const tokens = await refreshTokensWithBackend(refreshToken);
  if (!tokens) return null;

  const host = req.headers.get('host');
  const cookieHeader = withCookieValue(
    withCookieValue(req.headers.get('cookie') ?? '', AUTH_COOKIE, tokens.token),
    REFRESH_COOKIE,
    tokens.refreshToken,
  );
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set('cookie', cookieHeader);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  const domain = getAuthCookieDomain(host);
  const baseOptions = {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    ...(domain ? { domain } : {}),
    ...(process.env.NODE_ENV === 'production' ? { secure: true } : {}),
  };
  response.cookies.set(AUTH_COOKIE, tokens.token, {
    ...baseOptions,
    maxAge: ACCESS_TOKEN_MAX_AGE,
  });
  response.cookies.set(REFRESH_COOKIE, tokens.refreshToken, {
    ...baseOptions,
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
  return response;
}

function clearAuthCookies(response: NextResponse, req: NextRequest) {
  if (req.cookies.get(AUTH_COOKIE)?.value) {
    response.cookies.set(AUTH_COOKIE, '', { maxAge: 0, path: '/' });
  }
  if (req.cookies.get(REFRESH_COOKIE)?.value) {
    response.cookies.set(REFRESH_COOKIE, '', { maxAge: 0, path: '/' });
  }
}

export async function middleware(req: NextRequest) {
  const pathname = req.nextUrl.pathname;

  if (isStaticOrApiPath(pathname)) {
    return NextResponse.next();
  }

  const token = req.cookies.get(AUTH_COOKIE)?.value;
  const signInURL = new URL('/login', req.url);

  if (!isAuthTokenValid(token)) {
    // Access expirado: tenta renovar com o refresh antes de mandar para o login.
    const refreshed = await tryRefresh(req);
    if (refreshed) return refreshed;

    if (isPublicRoute(pathname)) {
      const response = NextResponse.next();
      clearAuthCookies(response, req);
      return response;
    }
    const redirect = NextResponse.redirect(signInURL);
    clearAuthCookies(redirect, req);
    return redirect;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
