import { randomBytes } from 'node:crypto';
import { createError, sendRedirect, setCookie } from 'h3';

// GitHub OAuth 第一步：跳转授权页。state 存 HttpOnly Cookie，回跳时校验防 CSRF。
export default defineEventHandler(event => {
  const { githubClientId } = useRuntimeConfig();
  const { siteUrl } = useRuntimeConfig().public;
  if (!githubClientId) throw createError({ statusCode: 404, statusMessage: 'GitHub 登录未配置。' });
  const state = randomBytes(16).toString('hex');
  setCookie(event, 'av_oauth_state', state, { path: '/', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 600 });
  const params = new URLSearchParams({
    client_id: String(githubClientId),
    redirect_uri: new URL('/api/auth/github/callback', String(siteUrl)).toString(),
    scope: 'read:user',
    state,
    allow_signup: 'true',
  });
  return sendRedirect(event, `https://github.com/login/oauth/authorize?${params}`);
});
