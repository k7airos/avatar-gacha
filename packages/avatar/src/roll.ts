import type { AvatarPartMeta, AvatarRarity, AvatarSlot, AvatarSpecShape } from './catalog.js';
import {
  AVATAR_CATALOG_VERSION,
  AVATAR_PARTS,
  AVATAR_RARITIES,
  AVATAR_RARITY_FACTOR,
  AVATAR_RARITY_WEIGHTS,
  AVATAR_SET_BY_ID,
  AVATAR_SLOTS,
  avatarPart,
  avatarPartsCompatible,
  avatarSetBoost,
  avatarSetPool,
  avatarSpecSlots,
  rarityRank,
} from './catalog.js';
import { createSeededRng } from './rng.js';

/** 返回 [0, 1) 的随机数。 */
export type AvatarRng = () => number;

/** 软/硬保底配置：连续多抽未见高档时渐进抬升权重，并在阈值处保底出货。 */
export interface AvatarPityInput {
  dryRare?: number;
  dryEpic?: number;
  dryLegendary?: number;
  rareAt?: number;
  epicAt?: number;
  legendaryAt?: number;
}

/** 按权重抽一项；权重全为 0 时取第一项。 */
function weighted<T>(items: T[], weight: (item: T) => number, rng: AvatarRng): T {
  const total = items.reduce((sum, item) => sum + Math.max(0, weight(item)), 0);
  if (total <= 0) return items[0]!;
  let cursor = rng() * total;
  for (const item of items) {
    cursor -= Math.max(0, weight(item));
    if (cursor < 0) return item;
  }
  return items[0]!;
}

const RARITY_LIST: AvatarRarity[] = [...AVATAR_RARITIES];
const HIGH_RARITIES: AvatarRarity[] = ['rare', 'epic', 'legendary'];

/** 按稀有度权重抽取整只头像档位；可选软/硬保底。 */
export function pickAvatarTier(
  rng: AvatarRng,
  weights: Record<AvatarRarity, number> = AVATAR_RARITY_WEIGHTS,
  pity?: AvatarPityInput,
): AvatarRarity {
  if (!pity) return weighted(RARITY_LIST, rarity => weights[rarity], rng);

  const dryRare = pity.dryRare ?? 0;
  const dryEpic = pity.dryEpic ?? 0;
  const dryLegendary = pity.dryLegendary ?? 0;
  const rareAt = pity.rareAt ?? 0;
  const epicAt = pity.epicAt ?? 0;
  const legendaryAt = pity.legendaryAt ?? 0;

  // 硬保底：最高优先级触发
  if (legendaryAt > 0 && dryLegendary + 1 >= legendaryAt) return 'legendary';
  if (epicAt > 0 && dryEpic + 1 >= epicAt) return 'epic';
  if (rareAt > 0 && dryRare + 1 >= rareAt) {
    return weighted(HIGH_RARITIES, r => weights[r], rng);
  }

  // 软保底：超过阈值的 60% 起逐步放大高档权重，减少长连黑
  const ramp = (dry: number, at: number, maxMult: number) => {
    if (at <= 0) return 1;
    const start = Math.floor(at * 0.6);
    if (dry < start) return 1;
    const progress = (dry - start + 1) / Math.max(1, at - start);
    return 1 + progress * (maxMult - 1);
  };
  const adjusted: Record<AvatarRarity, number> = {
    common: weights.common,
    rare: weights.rare * ramp(dryRare, rareAt, 2.2),
    epic: weights.epic * ramp(dryEpic, epicAt, 3),
    legendary: weights.legendary * ramp(dryLegendary, legendaryAt, 4),
  };
  return weighted(RARITY_LIST, rarity => adjusted[rarity], rng);
}

/** 头像稀有度 = 所含部件里最高的一档（锁定的高档部件会保留稀有度）。 */
export function avatarSpecRarity(parts: AvatarPartMeta[]): AvatarRarity {
  return parts.reduce<AvatarRarity>((top, part) => (rarityRank(part.rarity) > rarityRank(top) ? part.rarity : top), 'common');
}

/** 计算「未锁定槽位」里的最高稀有度（用于保底计数，避免锁着传说一直重置保底）。 */
export function avatarUnlockedRarity(spec: Pick<AvatarSpecShape, 'parts' | 'palette'>, lockedSlots: Iterable<AvatarSlot>): AvatarRarity {
  const lockedSet = new Set(lockedSlots);
  const slots = avatarSpecSlots(spec);
  let top: AvatarRarity = 'common';
  for (const slot of AVATAR_SLOTS) {
    if (lockedSet.has(slot)) continue;
    const part = avatarPart(slots[slot]);
    if (part && rarityRank(part.rarity) > rarityRank(top)) top = part.rarity;
  }
  return top;
}

export interface RollAvatarInput {
  /** 随机源；不传时由 seed 派生确定性随机序列。 */
  rng?: AvatarRng;
  /** 是否有有效付费权益：默认 true（完整部件池）；传 false 过滤会员专属件。 */
  member?: boolean;
  /** 锁定的部件：槽位 → 编号。 */
  locked?: Partial<Record<AvatarSlot, string>>;
  /** 限定候选部件（通常由 setIds 派生）。不传等于全库。 */
  pool?: (part: AvatarPartMeta) => boolean;
  /** 部件权重倍数。不传时若传入 setIds 则自动应用套装加权。 */
  boost?: (part: AvatarPartMeta) => number;
  /** 选中的套装编号列表。 */
  setIds?: string[];
  /** 选套装时至少保底命中的本套兼容部件槽位数（默认 0，趣味模式建议 2）。 */
  setGuarantee?: number;
  /** 稀有度分布权重；默认 AVATAR_RARITY_WEIGHTS。 */
  rarityWeights?: Record<AvatarRarity, number>;
  /** 软/硬保底状态。 */
  pity?: AvatarPityInput;
  /** 上一抽部件（未锁定槽位会降低复现权重，减少连抽撞脸）。 */
  avoid?: Partial<Record<AvatarSlot, string>>;
  seed: string;
}

// 按槽位预分组，避免每次抽卡对 137 件全库重复线性扫描。
const PARTS_BY_SLOT: Record<AvatarSlot, AvatarPartMeta[]> = Object.fromEntries(
  AVATAR_SLOTS.map(slot => [slot, AVATAR_PARTS.filter(part => part.slot === slot)]),
) as Record<AvatarSlot, AvatarPartMeta[]>;

// 套装保底锚定顺序：先定配色与脸/发/眼等强识别槽位，再补其余兼容槽位。
const SET_ANCHOR_ORDER: AvatarSlot[] = ['palette', 'face', 'hair', 'eyes', 'mouth', 'accessory', 'effect', 'bg', 'brows'];

export function rollAvatarSpec(input: RollAvatarInput): AvatarSpecShape {
  const rng = input.rng ?? createSeededRng(input.seed);
  const member = input.member ?? true;
  const setIds = input.setIds?.filter(id => Boolean(AVATAR_SET_BY_ID[id])) || [];
  const derivedPool = !input.pool && setIds.length ? avatarSetPool(setIds) : null;
  const inPool = input.pool ?? (derivedPool ? (part: AvatarPartMeta) => derivedPool.has(part.id) : () => true);
  const boostFn = input.boost ?? (setIds.length ? avatarSetBoost(setIds) : () => 1);

  const tier = pickAvatarTier(rng, input.rarityWeights ?? AVATAR_RARITY_WEIGHTS, input.pity);
  const chosen: Partial<Record<AvatarSlot, AvatarPartMeta>> = {};
  const chosenList: AvatarPartMeta[] = [];
  for (const [slot, id] of Object.entries(input.locked || {})) {
    const part = avatarPart(id);
    if (part && part.slot === slot) {
      chosen[slot as AvatarSlot] = part;
      chosenList.push(part);
    }
  }

  const pick = (slot: AvatarSlot, part: AvatarPartMeta) => {
    chosen[slot] = part;
    chosenList.push(part);
  };

  const isCompatible = (part: AvatarPartMeta) => {
    for (let i = 0; i < chosenList.length; i++) {
      if (!avatarPartsCompatible(chosenList[i]!, part)) return false;
    }
    return true;
  };
  const candidatesFor = (slot: AvatarSlot) =>
    PARTS_BY_SLOT[slot].filter(part => inPool(part) && (member || !part.member) && isCompatible(part));

  // 基础权重（不含避重），以及含避重因子（上抽同款在有替代品时降权至 0.25）
  const baseWeight = (part: AvatarPartMeta) => (part.weight ?? 1) * boostFn(part);
  const weightInSlot = (part: AvatarPartMeta, slotCount: number) => {
    const avoidPenalty = slotCount > 1 && input.avoid?.[part.slot] === part.id ? 0.25 : 1;
    return baseWeight(part) * avoidPenalty;
  };

  // 套装主题保底：优先定下本套兼容锚点（在随机主打槽位之前，避免随机散件与套装配色/脸型互斥）。
  const guarantee = input.setGuarantee ?? 0;
  const unlockedHitTier = () =>
    Object.entries(chosen).some(([slot, part]) => !input.locked?.[slot as AvatarSlot] && part?.rarity === tier);

  if (guarantee > 0 && setIds.length) {
    const targetSetId = setIds[Math.floor(rng() * setIds.length)]!;
    const targetSet = AVATAR_SET_BY_ID[targetSetId];
    if (targetSet) {
      const targetIds = new Set([...targetSet.members, ...(targetSet.extras || [])]);
      let hits = Object.values(chosen).filter(part => part && targetIds.has(part.id)).length;
      const capRank = Math.max(rarityRank(tier), rarityRank('rare'));
      for (const slot of SET_ANCHOR_ORDER) {
        if (hits >= guarantee) break;
        if (chosen[slot]) continue;
        const pool = candidatesFor(slot).filter(part => targetIds.has(part.id));
        if (!pool.length) continue;
        // 优先匹配本次档位或更低档位；若本套在该槽位全是稀有特征件（如圆棕眼/波波头），允许到 rare 档保证套装辨识度。
        const exactTier = rarityRank(tier) >= rarityRank('rare') ? pool.filter(part => part.rarity === tier) : [];
        const withinTier = pool.filter(part => rarityRank(part.rarity) <= rarityRank(tier));
        const usable = exactTier.length ? exactTier : (withinTier.length ? withinTier : pool.filter(part => rarityRank(part.rarity) <= capRank));
        if (!usable.length) continue;
        pick(slot, weighted(usable, part => weightInSlot(part, usable.length), rng));
        hits++;
      }
    }
  }

  // 主打槽位：本次档位达到稀有及以上、且尚未在未锁槽位出现该档位时，放入一件该档位兼容部件。
  const tierRank = rarityRank(tier);
  if (tierRank >= 1 && !unlockedHitTier()) {
    const slots = AVATAR_SLOTS.filter(slot => !chosen[slot] && candidatesFor(slot).some(part => part.rarity === tier));
    if (slots.length) {
      const slot = slots[Math.floor(rng() * slots.length)]!;
      const tierCandidates = candidatesFor(slot).filter(part => part.rarity === tier);
      pick(slot, weighted(tierCandidates, part => weightInSlot(part, tierCandidates.length), rng));
    }
  }

  // 补齐剩余未锁槽位：严格保持兼容，不再因回退而破除 allow 约束。
  for (const slot of AVATAR_SLOTS) {
    if (chosen[slot]) continue;
    const compat = candidatesFor(slot);
    const underTier = compat.filter(part => rarityRank(part.rarity) <= tierRank);
    let pool = underTier.length ? underTier : compat;
    if (!pool.length) {
      const globalCompat = PARTS_BY_SLOT[slot].filter(part => (member || !part.member) && isCompatible(part));
      const globalCommon = globalCompat.filter(part => part.rarity === 'common');
      pool = globalCommon.length ? globalCommon : globalCompat;
    }
    if (!pool.length) {
      pool = PARTS_BY_SLOT[slot].filter(part => part.rarity === 'common' && !part.member);
    }
    pick(slot, weighted(pool, part => weightInSlot(part, pool.length) * AVATAR_RARITY_FACTOR[part.rarity], rng));
  }

  const parts: Record<string, string> = {};
  for (const slot of AVATAR_SLOTS) if (slot !== 'palette') parts[slot] = chosen[slot]!.id;
  return {
    v: AVATAR_CATALOG_VERSION,
    seed: input.seed,
    parts,
    palette: chosen.palette!.id,
    rarity: avatarSpecRarity(chosenList),
  };
}
