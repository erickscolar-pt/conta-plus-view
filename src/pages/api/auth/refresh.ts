import type { NextApiRequest, NextApiResponse } from 'next';
import { REFRESH_COOKIE } from '@/utils/authToken';
import { parseCookieHeader } from '@/utils/cookies';
import {
  serializeAuthCookie,
  serializeExpiredAuthCookie,
  serializeExpiredRefreshCookie,
  serializeRefreshCookie,
} from '@/utils/authCookies';
import { refreshTokensWithBackend } from '@/utils/serverRefresh';

/**
 * Renova a sessão com o refresh token (cookie httpOnly).
 * Em sucesso, grava os dois cookies novos (access + refresh, com rotação).
 * Em falha, expira os dois cookies e responde 401 — o front desloga.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ message: 'Method not allowed' });
    return;
  }

  const host = req.headers.host;
  const cookies = parseCookieHeader(req.headers.cookie);
  const refreshToken = cookies[REFRESH_COOKIE];

  if (!refreshToken) {
    res.status(401).json({ message: 'Sessão expirada. Faça login novamente.' });
    return;
  }

  const tokens = await refreshTokensWithBackend(refreshToken);
  if (!tokens) {
    res.setHeader('Set-Cookie', [
      serializeExpiredAuthCookie(host),
      serializeExpiredRefreshCookie(host),
    ]);
    res.status(401).json({ message: 'Sessão expirada. Faça login novamente.' });
    return;
  }

  res.setHeader('Set-Cookie', [
    serializeAuthCookie(tokens.token, host),
    serializeRefreshCookie(tokens.refreshToken, host),
  ]);
  res.status(200).json({ ok: true });
}
