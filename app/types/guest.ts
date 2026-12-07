import type { AvatarSpecShape } from '@akairos/avatar-gacha';

// 访客状态：与后端 GET /api/avatar/state 一致。
export interface GuestLastRoll {
  rollId: string;
  spec: AvatarSpecShape;
  /** 分享链接是否已过 1 天有效期；过期后分享按钮改为复制邀请链接。 */
  expired?: boolean;
}

/** GitHub 登录后的身份：贡献部件数用于徽章与奖励展示。 */
export interface GuestUser {
  login: string;
  contributorParts: number;
}

/** 登录回跳带回的一次性提示（服务端闪存 Cookie，读后即焚）。 */
export interface GuestNotice {
  kind: 'github_login' | 'github_error';
  login?: string;
  parts?: number;
  bonus?: number;
}

export interface GuestPity {
  rare: number;
  epic: number;
  legendary: number;
}

export interface GuestState {
  balance: number;
  /** 幸运色 #RRGGBB；null 为默认品牌紫。 */
  luckyColor: string | null;
  remainingToday: number;
  dailyLimit: number;
  lastRoll: GuestLastRoll | null;
  /** 本人邀请码，用于生成分享 / 邀请链接；懒生成失败时可能为 null。 */
  inviteCode: string | null;
  /** 已成功邀请（对方抽过一次）的人数。 */
  invited: number;
  user: GuestUser | null;
  notice: GuestNotice | null;
  pity?: GuestPity;
}

// 抽一次的结果：与后端 POST /api/avatar/roll 一致。
export interface GuestRoll {
  rollId: string;
  spec: AvatarSpecShape;
  cost: number;
  balance: number;
  remainingToday: number;
  pity?: GuestPity;
}
