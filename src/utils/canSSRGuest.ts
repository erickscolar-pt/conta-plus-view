import { GetServerSideProps, GetServerSidePropsContext, GetServerSidePropsResult } from 'next';
import { clearAuthCookie, parseRequestCookies } from './cookies';
import { AUTH_COOKIE, isAuthTokenValid } from './authToken';
import { tryRefreshFromCookies } from './serverRefresh';

export function canSSRGuest<P extends { [key: string]: unknown } = { [key: string]: unknown }>(
  fn: (ctx: GetServerSidePropsContext) => Promise<GetServerSidePropsResult<P>>,
): GetServerSideProps<P> {
  return async (
    ctx: GetServerSidePropsContext,
  ): Promise<GetServerSidePropsResult<P>> => {
    const cookies = parseRequestCookies(ctx);
    const token = cookies[AUTH_COOKIE];

    if (isAuthTokenValid(token)) {
      return {
        redirect: {
          destination: '/movimentacoes',
          permanent: false,
        },
      };
    }

    // Access expirado, mas com refresh válido: renova e segue logado.
    const refreshed = await tryRefreshFromCookies(ctx.req.headers.cookie, ctx.req.headers.host);
    if (refreshed) {
      ctx.res.setHeader('Set-Cookie', refreshed.setCookieHeaders);
      return {
        redirect: {
          destination: '/movimentacoes',
          permanent: false,
        },
      };
    }

    if (token) {
      clearAuthCookie(ctx);
    }

    return await fn(ctx);
  };
}
