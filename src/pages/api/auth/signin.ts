import type { NextApiRequest, NextApiResponse } from 'next';
import { serializeAuthCookie, serializeRefreshCookie } from '@/utils/authCookies';
import { getApiBaseUrl } from '@/utils/serverRefresh';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ message: 'Method not allowed' });
    return;
  }

  try {
    const response = await fetch(`${getApiBaseUrl()}/auth/signin`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(req.body),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      res.status(response.status).json(data ?? { message: 'Erro ao acessar.' });
      return;
    }

    const { token, refreshToken, ...user } = data;
    if (!token) {
      res.status(502).json({ message: 'Token não retornado pela API.' });
      return;
    }

    const host = req.headers.host;
    const cookies = [serializeAuthCookie(token, host)];
    // O refresh token só vem após o deploy do backend com refresh (PR #12).
    // Sem ele, o login continua funcionando como antes, só sem renovação.
    if (typeof refreshToken === 'string' && refreshToken) {
      cookies.push(serializeRefreshCookie(refreshToken, host));
    }

    res.setHeader('Set-Cookie', cookies);

    res.status(200).json(user);
  } catch {
    res.status(502).json({ message: 'Não foi possível conectar à API.' });
  }
}
