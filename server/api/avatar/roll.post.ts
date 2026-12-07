import { randomBytes, randomUUID } from 'node:crypto';
import { createError } from 'h3';
import type { AvatarSlot } from '@akairos/avatar-gacha/catalog';
import {
  AVATAR_ROLL_TTL_SECONDS,
  AVATAR_SET_BY_ID,
  AVATAR_SLOTS,
  avatarPart,
  avatarRollCost,
  avatarSetPool,
  avatarSpecSlots,
  avatarUnlockedRarity,
  rarityRank,
  rollAvatarSpec,
} from '@akairos/avatar-gacha/catalog';
import { GACHA_DAILY_CAP, GACHA_LOCK_COST, GACHA_PITY, GACHA_RARITY_WEIGHTS, GACHA_SET_GUARANTEE } from '~/avatar/gacha-config.ts';
import { AVATAR_INVITE_BONUS, AVATAR_INVITE_REWARD_DAILY_CAP } from '~/avatar/growth.ts';
import { grantRolls, useSqlite } from '~~/server/utils/db';
import { assertMutationRequest, ensureGuest, ensureGuestRow, gachaDay, guestIpHash, remainingToday } from '~~/server/utils/guest';
import { readGuestBody } from '~~/server/utils/request';

// 过期分享记录的清理节流：进程内最多每 10 分钟清一次，避免每次抽取都扫表。
const PRUNE_INTERVAL_MS = 10 * 60 * 1000;
let lastPruneAt = 0;

// 加密随机源：6 字节随机数除以 2^48，得 [0, 1)。
const cryptoRng = () => randomBytes(6).readUIntBE(0, 6) / 2 ** 48;

// 抽头像：调用 @akairos/avatar-gacha/catalog 的 rollAvatarSpec 纯函数，
// 次数记在访客账本；锁定只认本人上一次抽取（rolls 表的行同时用于分享链接）。
export default defineEventHandler(async event => {
  assertMutationRequest(event, 'avatar-roll', 90);
  const guestId = ensureGuest(event);
  const ipHash = guestIpHash(event);
  const body = await readGuestBody(event);
  const locks = Array.isArray(body?.locks) ? body.locks.filter((id: unknown): id is string => typeof id === 'string').slice(0, 12) : undefined;
  const fromRollId = typeof body?.fromRollId === 'string' ? body.fromRollId : undefined;
  // 卡池：sets 为空是全库；传编号则只抽这些套装（成员并集 + 通用件），本套部件加权。兼容旧的单个 set。
  const rawSets: unknown[] = Array.isArray(body?.sets) ? body.sets : (typeof body?.set === 'string' && body.set ? [body.set] : []);
  if (rawSets.some(id => typeof id !== 'string' || !AVATAR_SET_BY_ID[id])) throw createError({ statusCode: 400, statusMessage: 'set_invalid' });
  const setIds = [...new Set(rawSets as string[])];
  const day = gachaDay();

  return useSqlite().transaction(() => {
    const row = ensureGuestRow(guestId, ipHash, event);
    if (remainingToday(row, day) <= 0) throw createError({ statusCode: 429, statusMessage: 'rate_limited' });

    // 锁定校验：锁的必须是上一次抽到的部件，fromRollId 必须是最近一次抽取。
    const locked: Partial<Record<AvatarSlot, string>> = {};
    if (locks?.length || fromRollId) {
      if (!row.last_roll_id || !row.last_roll_spec || (fromRollId && fromRollId !== row.last_roll_id)) throw createError({ statusCode: 400, statusMessage: 'roll_not_found' });
      const lastSlots = avatarSpecSlots(JSON.parse(row.last_roll_spec));
      for (const id of locks || []) {
        const part = avatarPart(id);
        if (!part || lastSlots[part.slot] !== id) throw createError({ statusCode: 400, statusMessage: 'lock_invalid' });
        locked[part.slot] = id;
      }
      // 全部槽位都锁上时重抽毫无意义（只会得到同一只头像），直接拒绝以免白扣次数。
      if (Object.keys(locked).length === AVATAR_SLOTS.length) throw createError({ statusCode: 400, statusMessage: 'lock_full' });
    }

    // 卡池只缩小范围：锁定的部件也必须在池内。
    const pool = setIds.length ? avatarSetPool(setIds) : undefined;
    for (const id of Object.values(locked)) {
      if (pool && !pool.has(id)) throw createError({ statusCode: 400, statusMessage: 'lock_not_in_set' });
    }

    const rollId = randomUUID();
    // 计费：基础 1 次 + 锁定件按趣味模式加价。
    const cost = avatarRollCost(Object.values(locked) as string[], GACHA_LOCK_COST);
    // 避重：从上一抽未锁定槽位读取部件，降低连续撞脸。
    const avoid = row.last_roll_spec ? avatarSpecSlots(JSON.parse(row.last_roll_spec)) : undefined;
    const spec = rollAvatarSpec({
      rng: cryptoRng,
      member: true,
      locked,
      setIds,
      setGuarantee: setIds.length ? GACHA_SET_GUARANTEE : 0,
      rarityWeights: GACHA_RARITY_WEIGHTS,
      pity: {
        dryRare: row.pity_rare,
        dryEpic: row.pity_epic,
        dryLegendary: row.pity_legendary,
        ...GACHA_PITY,
      },
      avoid,
      seed: randomBytes(6).toString('base64url'),
    });
    // 幸运色跟随抽取结果：分享链接按它渲染。
    if (row.lucky_color) spec.tint = row.lucky_color;

    // 仅以未锁定槽位出货计算保底重置，避免锁着高档一直重置计数。
    const rolledRank = rarityRank(avatarUnlockedRarity(spec, Object.keys(locked) as AvatarSlot[]));
    const nextPityRare = rolledRank >= rarityRank('rare') ? 0 : row.pity_rare + 1;
    const nextPityEpic = rolledRank >= rarityRank('epic') ? 0 : row.pity_epic + 1;
    const nextPityLegendary = rolledRank >= rarityRank('legendary') ? 0 : row.pity_legendary + 1;

    // 余额在 UPDATE 条件里原子校验，并发请求不会扣成负数。
    const updated = useSqlite().prepare(`
      UPDATE guests
      SET balance = balance - ?, rolls_today = ?, day = ?, last_roll_id = ?, last_roll_spec = ?,
          pity_rare = ?, pity_epic = ?, pity_legendary = ?
      WHERE id = ? AND balance >= ?
    `).run(cost, row.day === day ? row.rolls_today + 1 : 1, day, rollId, JSON.stringify(spec), nextPityRare, nextPityEpic, nextPityLegendary, guestId, cost);
    if (updated.changes === 0) throw createError({ statusCode: 409, statusMessage: 'rolls_insufficient' });

    const now = Date.now();
    useSqlite().prepare('INSERT INTO rolls (id, guest_id, spec, rarity, created_at) VALUES (?, ?, ?, ?, ?)').run(rollId, guestId, JSON.stringify(spec), spec.rarity, now);

    // 分享链接只活 1 天：顺手删除过期抽取记录，rolls 表不再无上限增长。
    if (now - lastPruneAt > PRUNE_INTERVAL_MS) {
      lastPruneAt = now;
      useSqlite().prepare('DELETE FROM rolls WHERE created_at < ?').run(now - AVATAR_ROLL_TTL_SECONDS * 1000);
    }

    // 邀请结算：被邀请人第一次抽取成功后给邀请人发奖励。
    // 邀请人滚动 24 小时内最多结算 AVATAR_INVITE_REWARD_DAILY_CAP 次，超了就留着等这人下次再抽时顺延结算。
    const invite = useSqlite().prepare('SELECT inviter_id FROM invites WHERE invitee_id = ? AND rewarded = 0').get(guestId) as { inviter_id: string } | undefined;
    if (invite) {
      const since = Date.now() - 24 * 60 * 60 * 1000;
      const paid = (useSqlite().prepare('SELECT COUNT(*) AS n FROM invites WHERE inviter_id = ? AND rewarded = 1 AND rewarded_at >= ?').get(invite.inviter_id, since) as { n: number }).n;
      if (paid < AVATAR_INVITE_REWARD_DAILY_CAP) {
        useSqlite().prepare('UPDATE invites SET rewarded = 1, rewarded_at = ? WHERE invitee_id = ?').run(Date.now(), guestId);
        grantRolls(invite.inviter_id, AVATAR_INVITE_BONUS);
      }
    }

    const fresh = useSqlite().prepare('SELECT balance, rolls_today, day FROM guests WHERE id = ?').get(guestId) as { balance: number; rolls_today: number; day: string };
    return {
      rollId,
      spec,
      cost,
      balance: fresh.balance,
      remainingToday: Math.max(0, GACHA_DAILY_CAP - fresh.rolls_today),
      pity: { rare: nextPityRare, epic: nextPityEpic, legendary: nextPityLegendary },
    };
  })();
});
