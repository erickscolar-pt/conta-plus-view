import type { NextApiRequest, NextApiResponse } from 'next';
import { REFRESH_COOKIE } from '@/utils/authToken';
import { parseCookieHeader } from '@/utils/cookies';
import {
  serializeExpiredAuthCookie,
  serializeExpiredRefreshCookie,
} from '@/utils/authCookies';
import { getApiBaseUrl } from '@/utils/serverRefresh';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ message: 'Method not allowed' });
    return;
  }

  const host = req.headers.host;

  // Revoga o refresh token no backend (best effort: o logout local continua
  // mesmo se o backend estiver fora — o token expira sozinho em 30 dias).
  const cookies = parseCookieHeader(req.headers.cookie);
  const refreshToken = cookies[REFRESH_COOKIE];
  if (refreshToken) {
    try {
      await fetch(`${getApiBaseUrl()}/auth/logout`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // ignora: o logout local não depende do backend
    }
  }

  res.setHeader('Set-Cookie', [
    serializeExpiredAuthCookie(host),
    serializeExpiredRefreshCookie(host),
  ]);

  res.status(204).end();
}
