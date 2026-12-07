// 增长机制：邀请裂变与社区共创的常量与署名表。
// 只属于 avatar-gacha：部件目录 catalog.ts 三仓逐字同步，站点业务不混进去。

/** 邀请奖励：被邀请人认领即得，邀请人在被邀请人第一次抽取成功后同样发放。 */
export const AVATAR_INVITE_BONUS = 10

/** 邀请人奖励的滚动 24 小时结算上限（防刷：每个新身份要真实抽一次才结算）。 */
export const AVATAR_INVITE_REWARD_DAILY_CAP = 10

/** 每贡献一个部件发放的抽取次数：GitHub 登录后按署名部件数补差发放。 */
export const AVATAR_CONTRIBUTOR_ROLLS_PER_PART = 20

/**
 * 社区共创部件署名：部件编号 → GitHub 用户名。
 * 通过 PR 共创部件时在这里登记（编号必须存在于 catalog.ts 的部件目录）；
 * 目录与渲染不感知署名，只有贡献者奖励与前端徽章使用这张表。
 */
export const AVATAR_PART_AUTHORS: Record<string, string> = {}

/** 各 GitHub 用户的贡献部件数。 */
export function avatarContributorStats(): Record<string, number> {
  const stats: Record<string, number> = {}
  for (const author of Object.values(AVATAR_PART_AUTHORS)) stats[author] = (stats[author] || 0) + 1
  return stats
}
