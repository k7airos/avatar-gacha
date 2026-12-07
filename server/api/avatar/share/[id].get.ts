import { createError, getRouterParam, setResponseHeader } from 'h3';
import { AVATAR_ROLL_TTL_SECONDS } from '@akairos/avatar-gacha/catalog';
import { useSqlite } from '~~/server/utils/db';
import { UUID_PATTERN } from '~~/server/utils/guest';

// 分享链接：按 rollId 只读返回当时的抽取结果，结果不变可公开缓存。
export default defineEventHandler(event => {
  const id = String(getRouterParam(event, 'id') || '');
  if (!UUID_PATTERN.test(id)) throw createError({ statusCode: 404 });
  const row = useSqlite().prepare('SELECT spec, created_at FROM rolls WHERE id = ?').get(id) as { spec: string; created_at: number } | undefined;
  if (!row) throw createError({ statusCode: 404, statusMessage: 'share_not_found' });
  // 分享链接 1 天有效：过期与不存在对访客是同一件事。
  if (Date.now() - row.created_at > AVATAR_ROLL_TTL_SECONDS * 1000) throw createError({ statusCode: 404, statusMessage: 'share_expired' });
  setResponseHeader(event, 'Cache-Control', 'public, max-age=300');
  return { spec: JSON.parse(row.spec) };
});
