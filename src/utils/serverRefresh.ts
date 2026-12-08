import { AUTH_COOKIE, REFRESH_COOKIE } from './authToken';
import { parseCookieHeader } from './cookies';
import {
  serializeAuthCookie,
  serializeRefreshCookie,
  withCookieValue,
} from './authCookies';

export interface RefreshedTokens {
  token: string;
  refreshToken: string;
}

export function getApiBaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_API_URL;
  if (!url) {
    throw new Error('NEXT_PUBLIC_API_URL environment variable is required.');
  }
  return url.replace(/\/+$/, '');
}

/**
 * Chama POST /auth/refresh no backend e devolve os tokens novos.
 * Requer o backend com refresh token (PR #12 do conta-plus-backend).
 * Retorna null quando o refresh é inválido/expirado ou o backend falha.
 */
export async function refreshTokensWithBackend(
  refreshToken: string,
): Promise<RefreshedTokens | null> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/auth/refresh`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refreshToken }),
    });
    if (!response.ok) return null;
    const data = await response.json().catch(() => null);
    if (!data?.token || !data?.refreshToken) return null;
    return { token: data.token, refreshToken: data.refreshToken };
  } catch {
    return null;
  }
}

export interface RefreshedSession {
  tokens: RefreshedTokens;
  setCookieHeaders: string[];
  cookieHeader: string;
}

/**
 * Tenta renovar a sessão a partir do cookie de refresh presente no cabeçalho.
 * Retorna os tokens novos, os cabeçalhos Set-Cookie e o cabeçalho Cookie
 * atualizado (para o SSR enxergar o token novo), ou null se não foi possível.
 */
export async function tryRefreshFromCookies(
  cookieHeader: string | undefined,
  host?: string | null,
): Promise<RefreshedSession | null> {
  const cookies = parseCookieHeader(cookieHeader);
  const refreshToken = cookies[REFRESH_COOKIE];
  if (!refreshToken) return null;

  const tokens = await refreshTokensWithBackend(refreshToken);
  if (!tokens) return null;

  const updatedCookieHeader = withCookieValue(
    withCookieValue(cookieHeader ?? '', AUTH_COOKIE, tokens.token),
    REFRESH_COOKIE,
    tokens.refreshToken,
  );

  return {
    tokens,
    setCookieHeaders: [
      serializeAuthCookie(tokens.token, host),
      serializeRefreshCookie(tokens.refreshToken, host),
    ],
    cookieHeader: updatedCookieHeader,
  };
}
