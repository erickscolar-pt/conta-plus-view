import { AUTH_COOKIE, REFRESH_COOKIE } from './authToken';

/** Tempo de vida do cookie de access token — igual ao JWT do backend (24h). */
export const ACCESS_TOKEN_MAX_AGE = 60 * 60 * 24;

/** Tempo de vida do cookie de refresh token — igual ao refresh do backend (30 dias). */
export const REFRESH_TOKEN_MAX_AGE = 60 * 60 * 24 * 30;

/**
 * Domínio do cookie em produção (compartilhado entre contaplus.app.br
 * e admin.contaplus.app.br). Fora de produção, nenhum domínio é definido.
 */
export function getAuthCookieDomain(host?: string | null): string | undefined {
  if (process.env.NODE_ENV !== 'production') return undefined;

  const configured = (process.env.AUTH_COOKIE_DOMAIN || '.contaplus.app.br').toLowerCase();
  const bare = configured.replace(/^\./, '');
  const h = (host ?? '').split(':')[0]?.toLowerCase() ?? '';

  if (h === bare || h.endsWith(`.${bare}`)) {
    return configured.startsWith('.') ? configured : `.${configured}`;
  }

  return undefined;
}

function serializeCookie(
  name: string,
  value: string,
  maxAge: number,
  host?: string | null,
): string {
  const parts = [
    `${name}=${value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];

  const domain = getAuthCookieDomain(host);
  if (domain) parts.push(`Domain=${domain}`);

  if (process.env.NODE_ENV === 'production') {
    parts.push('Secure');
  }

  return parts.join('; ');
}

export function serializeAuthCookie(token: string, host?: string | null): string {
  return serializeCookie(AUTH_COOKIE, token, ACCESS_TOKEN_MAX_AGE, host);
}

export function serializeRefreshCookie(token: string, host?: string | null): string {
  return serializeCookie(REFRESH_COOKIE, token, REFRESH_TOKEN_MAX_AGE, host);
}

export function serializeExpiredAuthCookie(host?: string | null): string {
  return serializeCookie(AUTH_COOKIE, '', 0, host);
}

export function serializeExpiredRefreshCookie(host?: string | null): string {
  return serializeCookie(REFRESH_COOKIE, '', 0, host);
}

/** Substitui (ou adiciona) um cookie no cabeçalho `Cookie` de uma requisição. */
export function withCookieValue(cookieHeader: string, name: string, value: string): string {
  const parts = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);
  let found = false;
  const updated = parts.map((part) => {
    const [key] = part.split('=');
    if (key?.trim() === name) {
      found = true;
      return `${name}=${value}`;
    }
    return part;
  });
  if (!found) updated.push(`${name}=${value}`);
  return updated.join('; ');
}
