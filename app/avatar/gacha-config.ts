import { AVATAR_FUN_LOCK_COST, AVATAR_FUN_RARITY_WEIGHTS, AVATAR_PITY_DEFAULTS } from '@akairos/avatar-gacha/catalog';

// avatar-gacha 独立站「好玩玩具」模式配置（与商业主站的严格基线解耦）。
export const GACHA_INITIAL_ROLLS = 50;
export const GACHA_DAILY_REFILL = 30;
export const GACHA_DAILY_CAP = 200;
export const GACHA_RARITY_WEIGHTS = AVATAR_FUN_RARITY_WEIGHTS;
export const GACHA_LOCK_COST = AVATAR_FUN_LOCK_COST;
export const GACHA_PITY = AVATAR_PITY_DEFAULTS;
export const GACHA_SET_GUARANTEE = 2;
