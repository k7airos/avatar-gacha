import { createError } from 'h3';
import { useSqlite } from '~~/server/utils/db';
import { assertMutationRequest, ensureGuest, ensureGuestRow, guestIpHash } from '~~/server/utils/guest';
import { readGuestBody } from '~~/server/utils/request';

// 幸运色：渲染层把部件里写死的品牌紫家族换成它。存在访客账本上；
// 同时改写最近一次抽取的 spec（分享链接渲染的就是它），换色立即生效、不用重抽。
export default defineEventHandler(async event => {
  assertMutationRequest(event, 'avatar-lucky', 30);
  const guestId = ensureGuest(event);
  const body = await readGuestBody(event);
  const raw = typeof body?.color === 'string' ? body.color.trim() : '';
  // 空串表示恢复默认（品牌紫）；其余必须是 #RRGGBB，颜色值会进入 SVG 字符串，严格校验防注入。
  const color = raw === '' ? null : (/^#[0-9A-Fa-f]{6}$/.test(raw) ? raw.toUpperCase() : undefined);
  if (color === undefined) throw createError({ statusCode: 400, statusMessage: 'lucky_invalid' });
  const row = ensureGuestRow(guestId, guestIpHash(event), event);
  useSqlite().prepare('UPDATE guests SET lucky_color = ? WHERE id = ?').run(color, guestId);
  if (row.last_roll_id && row.last_roll_spec) {
    const spec = JSON.parse(row.last_roll_spec);
    if (color) spec.tint = color;
    else delete spec.tint;
    const json = JSON.stringify(spec);
    useSqlite().prepare('UPDATE guests SET last_roll_spec = ? WHERE id = ?').run(json, guestId);
    useSqlite().prepare('UPDATE rolls SET spec = ? WHERE id = ?').run(json, row.last_roll_id);
  }
  return { luckyColor: color };
});
