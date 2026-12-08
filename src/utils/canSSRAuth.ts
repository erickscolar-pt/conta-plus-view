import { GetServerSideProps, GetServerSidePropsContext, GetServerSidePropsResult } from 'next';
import { clearAuthCookie, parseRequestCookies } from './cookies';
import { AUTH_COOKIE, isAuthTokenValid } from './authToken';
import { tryRefreshFromCookies } from './serverRefresh';

export function canSSRAuth<P extends { [key: string]: unknown } = { [key: string]: unknown }>(
  fn: (ctx: GetServerSidePropsContext) => Promise<GetServerSidePropsResult<P>>,
): GetServerSideProps<P> {
  return async (ctx: GetServerSidePropsContext): Promise<GetServerSidePropsResult<P>> => {
    const cookies = parseRequestCookies(ctx);
    const token = cookies[AUTH_COOKIE];

    if (!isAuthTokenValid(token)) {
      // Access expirado: tenta renovar com o refresh token antes de deslogar.
      const refreshed = await tryRefreshFromCookies(ctx.req.headers.cookie, ctx.req.headers.host);
      if (refreshed) {
        ctx.res.setHeader('Set-Cookie', refreshed.setCookieHeaders);
        ctx.req.headers.cookie = refreshed.cookieHeader;
        return await fn(ctx);
      }

      if (token) {
        clearAuthCookie(ctx);
      }
      return {
        redirect: {
          destination: '/login',
          permanent: false,
        },
      };
    }

    return await fn(ctx);
  };
}
