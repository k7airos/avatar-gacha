import { createError } from 'h3';
import { AVATAR_INVITE_BONUS } from '~/avatar/growth.ts';
import { grantRolls, useSqlite, type GuestRow } from '~~/server/utils/db';
import { assertMutationRequest, ensureGuest, ensureGuestRow, guestIpHash, INVITE_CODE_PATTERN } from '~~/server/utils/guest';
import { readGuestBody } from '~~/server/utils/request';

// 邀请认领：访客带 ?via=邀请码 进站时领取奖励，被邀请人立即 +次数；
// 邀请人的奖励等被邀请人第一次抽取成功时再结算（见 roll.post.ts），逼着刷子真抽一次。
// 防刷：invites 以被邀请人为主键，终身只能认领一次邀请。
export default defineEventHandler(async event => {
  assertMutationRequest(event, 'avatar-invite', 30);
  const guestId = ensureGuest(event);
  const body = await readGuestBody(event);
  const code = typeof body?.code === 'string' ? body.code.trim().toLowerCase() : '';
  if (!INVITE_CODE_PATTERN.test(code)) throw createError({ statusCode: 400, statusMessage: 'invite_invalid' });

  return useSqlite().transaction(() => {
    const sqlite = useSqlite();
    const inviter = sqlite.prepare('SELECT * FROM guests WHERE invite_code = ?').get(code) as GuestRow | undefined;
    if (!inviter) throw createError({ statusCode: 400, statusMessage: 'invite_invalid' });
    if (inviter.id === guestId) throw createError({ statusCode: 400, statusMessage: 'invite_self' });
    ensureGuestRow(guestId, guestIpHash(event), event);
    if (sqlite.prepare('SELECT invitee_id FROM invites WHERE invitee_id = ?').get(guestId)) throw createError({ statusCode: 400, statusMessage: 'invite_already' });
    sqlite.prepare('INSERT INTO invites (invitee_id, inviter_id, created_at) VALUES (?, ?, ?)').run(guestId, inviter.id, Date.now());
    return { balance: grantRolls(guestId, AVATAR_INVITE_BONUS), bonus: AVATAR_INVITE_BONUS };
  })();
});
