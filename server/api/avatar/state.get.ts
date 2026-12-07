import { setResponseHeader } from 'h3';
import { AVATAR_ROLL_TTL_SECONDS } from '@akairos/avatar-gacha/catalog';
import { GACHA_DAILY_CAP } from '~/avatar/gacha-config.ts';
import { avatarContributorStats } from '~/avatar/growth.ts';
import { useSqlite } from '~~/server/utils/db';
import { ensureGuest, ensureGuestRow, ensureInviteCode, gachaDay, guestIpHash, remainingToday, takeFlash } from '~~/server/utils/guest';

// 访客状态：余额、今日剩余上限、最近一次抽取（恢复锁定上下文）、
// 邀请码与已邀请人数（裂变入口）、GitHub 身份（贡献者徽章）与登录回跳的一次性提示。
// 最近一次抽取是否已过分享有效期；记录被清理掉也算过期。
function isRollExpired(rollId: string) {
  const row = useSqlite().prepare('SELECT created_at FROM rolls WHERE id = ?').get(rollId) as { created_at: number } | undefined;
  return !row || Date.now() - row.created_at > AVATAR_ROLL_TTL_SECONDS * 1000;
}

export default defineEventHandler(event => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store');
  setResponseHeader(event, 'Vary', 'Cookie');
  const id = ensureGuest(event);
  const row = ensureGuestRow(id, guestIpHash(event), event);
  const invited = (useSqlite().prepare('SELECT COUNT(*) AS n FROM invites WHERE inviter_id = ? AND rewarded = 1').get(id) as { n: number }).n;
  const notice = takeFlash(event);
  const stats = avatarContributorStats();
  return {
    balance: row.balance,
    luckyColor: row.lucky_color || null,
    remainingToday: remainingToday(row, gachaDay()),
    dailyLimit: GACHA_DAILY_CAP,
    // expired：分享链接是否已过 1 天有效期（过期后分享按钮改为邀请链接）。
    lastRoll: row.last_roll_id && row.last_roll_spec
      ? { rollId: row.last_roll_id, spec: JSON.parse(row.last_roll_spec), expired: isRollExpired(row.last_roll_id) }
      : null,
    inviteCode: ensureInviteCode(id, row),
    invited,
    user: row.github_login ? { login: row.github_login, contributorParts: stats[row.github_login] || 0 } : null,
    notice: notice ? { kind: String(notice.kind), login: notice.login ? String(notice.login) : undefined, parts: Number(notice.parts) || 0, bonus: Number(notice.bonus) || 0 } : null,
    pity: { rare: row.pity_rare, epic: row.pity_epic, legendary: row.pity_legendary },
  };
});
