import { createError } from 'h3';
import { GACHA_DAILY_CAP } from '~/avatar/gacha-config.ts';
import { useSqlite } from '~~/server/utils/db';
import { assertMutationRequest, ensureGuest, ensureGuestRow, guestIpHash } from '~~/server/utils/guest';
import { readGuestBody } from '~~/server/utils/request';

// 本地开发调试专用：仅在非生产环境生效。
// 为当前访客充值指定抽取次数，并重置今日抽取计数（解除每日限额限制）。
export default defineEventHandler(async event => {
  // 生产环境直接 404，严格禁止后门暴露
  if (process.env.NODE_ENV === 'production' && !import.meta.dev) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found' });
  }

  assertMutationRequest(event, 'dev-topup', 120);
  const guestId = ensureGuest(event);
  const ipHash = guestIpHash(event);
  const body = await readGuestBody(event);
  const amount = Math.min(Math.max(Number(body?.amount) || 50, 1), 1000);

  return useSqlite().transaction(() => {
    ensureGuestRow(guestId, ipHash, event);
    const sqlite = useSqlite();
    sqlite.prepare(`
      UPDATE guests
      SET balance = balance + ?, rolls_today = 0
      WHERE id = ?
    `).run(amount, guestId);

    const fresh = sqlite.prepare('SELECT balance FROM guests WHERE id = ?').get(guestId) as { balance: number };
    return {
      ok: true,
      added: amount,
      balance: fresh.balance,
      remainingToday: GACHA_DAILY_CAP,
    };
  })();
});
