import { createError, deleteCookie, getCookie, getQuery, sendRedirect, setCookie } from 'h3';
import { AVATAR_CONTRIBUTOR_ROLLS_PER_PART, avatarContributorStats } from '~/avatar/growth.ts';
import { grantRolls, useSqlite } from '~~/server/utils/db';
import { GUEST_COOKIE, ensureGuest, ensureGuestRow, guestIpHash, setFlash } from '~~/server/utils/guest';
import { assertRequestRateLimit, requestIp } from '~~/server/utils/request';

interface GithubTokenResponse { access_token?: string }
interface GithubUser { id?: number; login?: string }

// GitHub OAuth 第二步：code 换 token、取用户，把 GitHub 身份绑到当前访客。
// 同一个 GitHub 账号换浏览器登录时直接恢复原访客身份（余额与抽取历史跟人走）；
// 贡献者按署名部件数补差发放次数（growth.ts 的 AVATAR_PART_AUTHORS）。
export default defineEventHandler(async event => {
  const config = useRuntimeConfig();
  const { siteUrl } = config.public;
  const home = new URL('/', String(siteUrl)).toString();
  const query = getQuery(event);
  const code = typeof query.code === 'string' ? query.code : '';
  const state = typeof query.state === 'string' ? query.state : '';
  const expected = getCookie(event, 'av_oauth_state');
  deleteCookie(event, 'av_oauth_state', { path: '/' });
  if (!code || !state || !expected || state !== expected) throw createError({ statusCode: 403, statusMessage: 'OAuth state 校验失败。' });

  assertRequestRateLimit(event, `ip:${requestIp(event)}:github-callback`, 20, 15 * 60 * 1000);
  assertRequestRateLimit(event, 'github-callback:total', 60, 60_000);

  // GitHub 侧失败不炸错误页：闪存一句话带回首页。
  const fail = async () => {
    setFlash(event, { kind: 'github_error' });
    return sendRedirect(event, home);
  };

  const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
    signal: AbortSignal.timeout(5000),
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({
      client_id: config.githubClientId,
      client_secret: config.githubClientSecret,
      code,
      redirect_uri: new URL('/api/auth/github/callback', String(siteUrl)).toString(),
    }),
  }).then(response => response.json() as Promise<GithubTokenResponse>).catch(() => null);
  const accessToken = tokenResponse?.access_token;
  if (!accessToken) return fail();

  const profile = await fetch('https://api.github.com/user', {
    signal: AbortSignal.timeout(5000),
    headers: { authorization: `Bearer ${accessToken}`, accept: 'application/vnd.github+json', 'user-agent': 'avatar-gacha' },
  }).then(response => response.ok ? response.json() as Promise<GithubUser> : null).catch(() => null);
  const githubId = Number(profile?.id) || 0;
  const login = String(profile?.login || '');
  if (!githubId || !login) return fail();

  const guestId = ensureGuest(event);
  const ipHash = guestIpHash(event);
  const { bonus, parts } = useSqlite().transaction(() => {
    const sqlite = useSqlite();
    const existing = sqlite.prepare('SELECT id FROM guests WHERE github_id = ?').get(githubId) as { id: string } | undefined;
    // 绑定：老身份恢复 Cookie，新身份写绑定列；顺手刷新用户名（GitHub 改名后仍正确）。
    const boundId = existing?.id || guestId;
    if (existing) {
      setCookie(event, GUEST_COOKIE, boundId, { path: '/', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 180 * 24 * 60 * 60 });
    }
    else {
      ensureGuestRow(guestId, ipHash, event);
      sqlite.prepare('UPDATE guests SET github_id = ? WHERE id = ?').run(githubId, guestId);
    }
    const row = ensureGuestRow(boundId, ipHash, event);
    // 顺手刷新用户名（GitHub 改名后仍正确）。
    sqlite.prepare('UPDATE guests SET github_login = ? WHERE id = ?').run(login, boundId);

    // 贡献者奖励：按当前署名部件数与上次已发放数补差，后续新增贡献登录时自动再发。
    const count = avatarContributorStats()[login] || 0;
    let granted = 0;
    if (count > row.contributor_rewarded) {
      granted = (count - row.contributor_rewarded) * AVATAR_CONTRIBUTOR_ROLLS_PER_PART;
      grantRolls(boundId, granted);
      sqlite.prepare('UPDATE guests SET contributor_rewarded = ? WHERE id = ?').run(count, boundId);
    }
    return { bonus: granted, parts: count };
  })();

  setFlash(event, { kind: 'github_login', login, parts, bonus });
  return sendRedirect(event, home);
});
