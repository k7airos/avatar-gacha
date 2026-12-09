// 抽奖头像部件目录：只放编号与元数据（槽位、稀有度、权重、会员专属、组合约束），不放 SVG。
// 编号只增不删、不改名：保证已保存的头像与分享链接永久可渲染。

/** 部件库版本：增删部件或改约束时加一，旧头像仍按编号渲染。 */
export const AVATAR_CATALOG_VERSION = 6;

export const AVATAR_RARITIES = ['common', 'rare', 'epic', 'legendary'] as const;
export type AvatarRarity = typeof AVATAR_RARITIES[number];

/** 整只头像的默认稀有度权重：普通 80%、稀有 15%、史诗 4%、传说 1%。 */
export const AVATAR_RARITY_WEIGHTS: Record<AvatarRarity, number> = { common: 80, rare: 15, epic: 4, legendary: 1 };

/** 趣味玩具模式稀有度权重：提高稀有/史诗/传说体感，同时保留稀有度层次。 */
export const AVATAR_FUN_RARITY_WEIGHTS: Record<AvatarRarity, number> = { common: 55, rare: 27, epic: 13, legendary: 5 };

/** 非主打槽位里高稀有度部件的出现系数，让高档头像偶尔多带一件好东西。 */
export const AVATAR_RARITY_FACTOR: Record<AvatarRarity, number> = { common: 1, rare: 0.25, epic: 0.08, legendary: 0.04 };

/** 槽位按绘制无关的抽取顺序排列；palette 存在 spec.palette，其余存在 spec.parts。 */
export const AVATAR_SLOTS = ['bg', 'palette', 'face', 'eyes', 'brows', 'mouth', 'hair', 'accessory', 'effect'] as const;
export type AvatarSlot = typeof AVATAR_SLOTS[number];

export interface AvatarPartMeta {
  id: string;
  slot: AvatarSlot;
  rarity: AvatarRarity;
  /** 同档内的相对权重，默认 1。 */
  weight?: number;
  /** 会员专属：只对有有效付费权益的用户出现。 */
  member?: boolean;
  /** 组合约束：选中本部件时，指定槽位只能是列表里的部件（双向生效）。 */
  allow?: Partial<Record<AvatarSlot, string[]>>;
}

// 组合约束：帽子只搭配贴头或垂在帽檐下的发型；皇冠与光环要露出头顶；耳机不压莫西干与双马尾；键盘/围巾/蝴蝶结互不遮挡。
const FLAT_HAIR = ['hair-none', 'hair-crop', 'hair-bob', 'hair-swoop'];
const HAT_HAIR = [...FLAT_HAIR, 'hair-long', 'hair-ponytail', 'hair-hime', 'hair-braids'];
const CROWN_HAIR = [...FLAT_HAIR, 'hair-long', 'hair-curls', 'hair-ponytail', 'hair-twintails', 'hair-hime', 'hair-braids'];
const CROWN_SAFE_ACCESSORY = ['acc-none', 'acc-glasses', 'acc-pin', 'acc-shades', 'acc-shades-gold', 'acc-round-glasses', 'acc-earring', 'acc-pencil', 'acc-monocle', 'acc-lanyard', 'acc-pin-gold', 'acc-bandaid', 'acc-visor', 'acc-camera'];
const HEADPHONE_HAIR = ['hair-none', 'hair-crop', 'hair-bob', 'hair-swoop', 'hair-bun', 'hair-spiky', 'hair-afro', 'hair-long', 'hair-curls', 'hair-ponytail', 'hair-hime'];
const DUCKLING_HAIR = ['hair-crop', 'hair-bob', 'hair-swoop', 'hair-long', 'hair-curls', 'hair-ponytail', 'hair-twintails', 'hair-bob-brown', 'hair-hime', 'hair-braids'];
const KEYBOARD_ACCESSORY = ['acc-none', 'acc-glasses', 'acc-beanie', 'acc-cap', 'acc-headphones', 'acc-shades', 'acc-round-glasses', 'acc-earring', 'acc-pencil', 'acc-bucket', 'acc-monocle', 'acc-shades-gold', 'acc-vr', 'acc-bandaid', 'acc-duckling', 'acc-visor'];
const SCARF_ACCESSORY = ['acc-none', 'acc-glasses', 'acc-round-glasses', 'acc-earring', 'acc-pencil', 'acc-beanie', 'acc-pin', 'acc-cap', 'acc-headphones', 'acc-bucket', 'acc-shades', 'acc-shades-gold', 'acc-monocle', 'acc-vr', 'acc-pin-gold', 'acc-beret', 'acc-scarf-red', 'acc-bandaid', 'acc-duckling', 'acc-visor', 'acc-camera'];
const BOWTIE_ACCESSORY = ['acc-none', 'acc-glasses', 'acc-round-glasses', 'acc-earring', 'acc-pencil', 'acc-beanie', 'acc-cap', 'acc-headphones', 'acc-shades', 'acc-shades-gold', 'acc-monocle', 'acc-vr', 'acc-beret', 'acc-pin', 'acc-pin-gold', 'acc-bowtie', 'acc-bandaid', 'acc-duckling', 'acc-visor', 'acc-camera'];

// ── 猫猫品种定义（数据驱动生成 palette / eyes / hair 与品种子套装，保证快照一致） ──
const CAT_BREED_SPECS = [
  ['tabby', '狸花猫套', 'Tabby'],
  ['blue', '蓝猫套', 'Blue'],
  ['ragdoll', '布偶猫套', 'Ragdoll'],
  ['siamese', '暹罗猫套', 'Siamese'],
  ['calico', '三花猫套', 'Calico'],
] as const;
const CAT_BREEDS = CAT_BREED_SPECS.map(([id]) => id);
const CAT_FACES = ['face-cat', 'face-cat-plain', 'face-round', 'face-square', 'face-block', 'face-capsule', 'face-wide', 'face-egg'];
const CAT_PALETTES = CAT_BREEDS.map(breed => `pal-cat-${breed}`);
const CAT_CROWNS = CAT_BREEDS.map(breed => `hair-cat-${breed}`);
const CAT_EYES = CAT_BREEDS.map(breed => `eyes-cat-${breed}`);
const CAT_MOUTHS = ['mouth-meow', 'mouth-cat', 'mouth-smile', 'mouth-flat', 'mouth-o', 'mouth-whistle', 'mouth-smirk'];

// 编号只增不删、不改名：已保存的旧头像（v1）按编号照常渲染。
export const AVATAR_PARTS: AvatarPartMeta[] = [
  // 背景（含图案）
  { id: 'bg-mist', slot: 'bg', rarity: 'common' },
  { id: 'bg-note', slot: 'bg', rarity: 'common' },
  { id: 'bg-lilac', slot: 'bg', rarity: 'common' },
  { id: 'bg-grid', slot: 'bg', rarity: 'common' },
  { id: 'bg-polka', slot: 'bg', rarity: 'common' },
  { id: 'bg-stripes', slot: 'bg', rarity: 'common' },
  { id: 'bg-marker', slot: 'bg', rarity: 'rare' },
  { id: 'bg-editor', slot: 'bg', rarity: 'rare' },
  { id: 'bg-press', slot: 'bg', rarity: 'rare', member: true },
  { id: 'bg-press-marker', slot: 'bg', rarity: 'rare', member: true },
  { id: 'bg-blocks', slot: 'bg', rarity: 'epic' },
  { id: 'bg-terminal', slot: 'bg', rarity: 'epic' },
  { id: 'bg-starfield', slot: 'bg', rarity: 'legendary' },
  { id: 'bg-sunrise', slot: 'bg', rarity: 'legendary' },
  { id: 'bg-deep-sea', slot: 'bg', rarity: 'rare' },
  { id: 'bg-riso-halftone', slot: 'bg', rarity: 'rare' },
  { id: 'bg-synth-horizon', slot: 'bg', rarity: 'epic' },
  // 配色（肤色 / 主色）
  { id: 'pal-note', slot: 'palette', rarity: 'common' },
  { id: 'pal-lilac', slot: 'palette', rarity: 'common' },
  { id: 'pal-marker', slot: 'palette', rarity: 'common' },
  { id: 'pal-mist', slot: 'palette', rarity: 'common' },
  { id: 'pal-mint', slot: 'palette', rarity: 'common' },
  { id: 'pal-sky', slot: 'palette', rarity: 'common' },
  { id: 'pal-soft-pastel', slot: 'palette', rarity: 'common' },
  { id: 'pal-cream-soft', slot: 'palette', rarity: 'common' },
  { id: 'pal-winter-scarf', slot: 'palette', rarity: 'common' },
  { id: 'pal-ink', slot: 'palette', rarity: 'rare' },
  { id: 'pal-coral', slot: 'palette', rarity: 'rare' },
  { id: 'pal-deep-blue', slot: 'palette', rarity: 'rare' },
  { id: 'pal-brand', slot: 'palette', rarity: 'epic' },
  { id: 'pal-gold', slot: 'palette', rarity: 'legendary' },
  { id: 'pal-caramel', slot: 'palette', rarity: 'rare' },
  { id: 'pal-cyber-night', slot: 'palette', rarity: 'epic' },
  { id: 'pal-royal-gold', slot: 'palette', rarity: 'legendary' },
  ...CAT_BREEDS.map(breed => ({ id: `pal-cat-${breed}`, slot: 'palette' as const, rarity: 'common' as const, allow: { face: CAT_FACES, mouth: CAT_MOUTHS } })),
  // 脸型
  { id: 'face-round', slot: 'face', rarity: 'common' },
  { id: 'face-square', slot: 'face', rarity: 'common' },
  { id: 'face-block', slot: 'face', rarity: 'common' },
  { id: 'face-capsule', slot: 'face', rarity: 'common' },
  { id: 'face-wide', slot: 'face', rarity: 'common' },
  { id: 'face-egg', slot: 'face', rarity: 'common' },
  { id: 'face-shield', slot: 'face', rarity: 'rare' },
  { id: 'face-jaw', slot: 'face', rarity: 'rare' },
  { id: 'face-plump', slot: 'face', rarity: 'common' },
  { id: 'face-elf', slot: 'face', rarity: 'rare' },
  { id: 'face-bot', slot: 'face', rarity: 'epic' },
  { id: 'face-cat', slot: 'face', rarity: 'legendary', weight: 1 },
  { id: 'face-cat-plain', slot: 'face', rarity: 'common', weight: 0.35, allow: { eyes: [...CAT_EYES, 'eyes-beast', 'eyes-dot', 'eyes-happy', 'eyes-square', 'eyes-oval', 'eyes-sleepy', 'eyes-big', 'eyes-line'], hair: ['hair-none', ...CAT_CROWNS, 'hair-crop', 'hair-bob', 'hair-swoop', 'hair-long', 'hair-curls'], brows: ['brows-none', 'brows-flat', 'brows-arch', 'brows-dots'] } },
  // 眼睛
  { id: 'eyes-dot', slot: 'eyes', rarity: 'common' },
  { id: 'eyes-happy', slot: 'eyes', rarity: 'common' },
  { id: 'eyes-square', slot: 'eyes', rarity: 'common' },
  { id: 'eyes-oval', slot: 'eyes', rarity: 'common' },
  { id: 'eyes-sleepy', slot: 'eyes', rarity: 'common' },
  { id: 'eyes-big', slot: 'eyes', rarity: 'common' },
  { id: 'eyes-round-brown', slot: 'eyes', rarity: 'rare' },
  { id: 'eyes-line', slot: 'eyes', rarity: 'common' },
  { id: 'eyes-wink', slot: 'eyes', rarity: 'rare' },
  { id: 'eyes-cross', slot: 'eyes', rarity: 'rare' },
  { id: 'eyes-offset-dot', slot: 'eyes', rarity: 'rare' },
  { id: 'eyes-star', slot: 'eyes', rarity: 'epic' },
  { id: 'eyes-heart', slot: 'eyes', rarity: 'epic' },
  { id: 'eyes-beast', slot: 'eyes', rarity: 'legendary', weight: 1 },
  { id: 'eyes-spiral', slot: 'eyes', rarity: 'rare' },
  { id: 'eyes-hud', slot: 'eyes', rarity: 'epic' },
  { id: 'eyes-glint', slot: 'eyes', rarity: 'legendary' },
  ...CAT_BREEDS.map(breed => ({ id: `eyes-cat-${breed}`, slot: 'eyes' as const, rarity: 'common' as const, weight: 1, allow: { palette: [`pal-cat-${breed}`], face: CAT_FACES } })),
  // 眉毛
  { id: 'brows-none', slot: 'brows', rarity: 'common', weight: 1.5 },
  { id: 'brows-flat', slot: 'brows', rarity: 'common' },
  { id: 'brows-arch', slot: 'brows', rarity: 'common' },
  { id: 'brows-dots', slot: 'brows', rarity: 'common' },
  { id: 'brows-angry', slot: 'brows', rarity: 'rare' },
  { id: 'brows-thick', slot: 'brows', rarity: 'rare' },
  { id: 'brows-raised', slot: 'brows', rarity: 'rare' },
  { id: 'brows-bandaid', slot: 'brows', rarity: 'rare' },
  { id: 'brows-bolt', slot: 'brows', rarity: 'epic' },
  { id: 'brows-flame', slot: 'brows', rarity: 'legendary' },
  // 嘴
  { id: 'mouth-smile', slot: 'mouth', rarity: 'common' },
  { id: 'mouth-flat', slot: 'mouth', rarity: 'common' },
  { id: 'mouth-o', slot: 'mouth', rarity: 'common' },
  { id: 'mouth-whistle', slot: 'mouth', rarity: 'common' },
  { id: 'mouth-smirk', slot: 'mouth', rarity: 'common' },
  { id: 'mouth-grin', slot: 'mouth', rarity: 'rare' },
  { id: 'mouth-cat', slot: 'mouth', rarity: 'legendary' },
  { id: 'mouth-meow', slot: 'mouth', rarity: 'common', weight: 0.4 },
  { id: 'mouth-teeth', slot: 'mouth', rarity: 'rare' },
  { id: 'mouth-mustache', slot: 'mouth', rarity: 'rare' },
  { id: 'mouth-tongue', slot: 'mouth', rarity: 'epic' },
  { id: 'mouth-goldtooth', slot: 'mouth', rarity: 'epic' },
  { id: 'mouth-fangs', slot: 'mouth', rarity: 'rare' },
  { id: 'mouth-bubblegum', slot: 'mouth', rarity: 'epic' },
  // 发型
  { id: 'hair-none', slot: 'hair', rarity: 'common', weight: 0.5 },
  { id: 'hair-crop', slot: 'hair', rarity: 'common' },
  { id: 'hair-bob', slot: 'hair', rarity: 'common' },
  { id: 'hair-swoop', slot: 'hair', rarity: 'common' },
  { id: 'hair-long', slot: 'hair', rarity: 'common' },
  { id: 'hair-curls', slot: 'hair', rarity: 'common' },
  { id: 'hair-bun', slot: 'hair', rarity: 'rare' },
  { id: 'hair-spiky', slot: 'hair', rarity: 'rare' },
  { id: 'hair-ponytail', slot: 'hair', rarity: 'rare' },
  { id: 'hair-twintails', slot: 'hair', rarity: 'rare' },
  { id: 'hair-afro', slot: 'hair', rarity: 'epic' },
  { id: 'hair-mohawk', slot: 'hair', rarity: 'epic' },
  { id: 'hair-wolf', slot: 'hair', rarity: 'legendary', weight: 1 },
  { id: 'hair-bob-brown', slot: 'hair', rarity: 'rare' },
  // 蓬蓬云朵发：棉花糖般的连绵积云发团，右上方悬浮一朵小云。
  { id: 'hair-cloud', slot: 'hair', rarity: 'rare' },
  { id: 'hair-space-buns', slot: 'hair', rarity: 'rare' },
  { id: 'hair-hime', slot: 'hair', rarity: 'rare' },
  { id: 'hair-braids', slot: 'hair', rarity: 'epic' },
  { id: 'hair-lightning', slot: 'hair', rarity: 'legendary' },
  ...CAT_BREEDS.map(breed => ({ id: `hair-cat-${breed}`, slot: 'hair' as const, rarity: 'common' as const, allow: { palette: [`pal-cat-${breed}`], face: CAT_FACES } })),
  // 配饰
  { id: 'acc-none', slot: 'accessory', rarity: 'common', weight: 5 },
  { id: 'acc-glasses', slot: 'accessory', rarity: 'common' },
  { id: 'acc-round-glasses', slot: 'accessory', rarity: 'common' },
  { id: 'acc-earring', slot: 'accessory', rarity: 'common' },
  { id: 'acc-pencil', slot: 'accessory', rarity: 'common', weight: 0.8 },
  { id: 'acc-beanie', slot: 'accessory', rarity: 'common', weight: 0.5, allow: { hair: HAT_HAIR } },
  { id: 'acc-pin', slot: 'accessory', rarity: 'common', weight: 1.2, member: true },
  { id: 'acc-cap', slot: 'accessory', rarity: 'rare', allow: { hair: HAT_HAIR } },
  { id: 'acc-headphones', slot: 'accessory', rarity: 'rare', allow: { hair: HEADPHONE_HAIR } },
  { id: 'acc-bucket', slot: 'accessory', rarity: 'rare', allow: { hair: HAT_HAIR } },
  { id: 'acc-lanyard', slot: 'accessory', rarity: 'rare', member: true },
  { id: 'acc-shades', slot: 'accessory', rarity: 'legendary' },
  { id: 'acc-shades-gold', slot: 'accessory', rarity: 'legendary' },
  { id: 'acc-monocle', slot: 'accessory', rarity: 'epic' },
  { id: 'acc-vr', slot: 'accessory', rarity: 'epic' },
  { id: 'acc-pin-gold', slot: 'accessory', rarity: 'epic', member: true },
  { id: 'acc-bell', slot: 'accessory', rarity: 'legendary', weight: 1 },
  { id: 'acc-beret', slot: 'accessory', rarity: 'common', weight: 0.8, allow: { hair: HAT_HAIR } },
  { id: 'acc-bowtie', slot: 'accessory', rarity: 'common', weight: 0.8, allow: { accessory: BOWTIE_ACCESSORY } },
  { id: 'acc-scarf-red', slot: 'accessory', rarity: 'epic', allow: { accessory: SCARF_ACCESSORY } },
  // 赛博双球耳麦：面部两侧悬浮的机械发光双球。
  { id: 'acc-cyber-globes', slot: 'accessory', rarity: 'epic', allow: { hair: HEADPHONE_HAIR } },
  { id: 'acc-bandaid', slot: 'accessory', rarity: 'common' },
  { id: 'acc-duckling', slot: 'accessory', rarity: 'rare', allow: { hair: DUCKLING_HAIR } },
  { id: 'acc-visor', slot: 'accessory', rarity: 'epic' },
  { id: 'acc-camera', slot: 'accessory', rarity: 'legendary' },
  // 特效
  { id: 'fx-none', slot: 'effect', rarity: 'common', weight: 8 },
  { id: 'fx-bubble', slot: 'effect', rarity: 'common' },
  { id: 'fx-heart-shape', slot: 'effect', rarity: 'common' },
  { id: 'fx-sparkle', slot: 'effect', rarity: 'rare' },
  { id: 'fx-code', slot: 'effect', rarity: 'rare' },
  { id: 'fx-hello', slot: 'effect', rarity: 'rare' },
  { id: 'fx-steam', slot: 'effect', rarity: 'rare' },
  { id: 'fx-underline', slot: 'effect', rarity: 'rare' },
  { id: 'fx-music', slot: 'effect', rarity: 'rare', weight: 1 },
  { id: 'fx-orbit', slot: 'effect', rarity: 'epic' },
  { id: 'fx-bulb', slot: 'effect', rarity: 'epic' },
  { id: 'fx-keyboard', slot: 'effect', rarity: 'epic', allow: { accessory: KEYBOARD_ACCESSORY } },
  { id: 'fx-halo', slot: 'effect', rarity: 'legendary', allow: { hair: CROWN_HAIR, accessory: CROWN_SAFE_ACCESSORY } },
  { id: 'fx-crown', slot: 'effect', rarity: 'legendary', allow: { hair: CROWN_HAIR, accessory: CROWN_SAFE_ACCESSORY } },
  { id: 'fx-rainbow', slot: 'effect', rarity: 'legendary', allow: { hair: CROWN_HAIR, accessory: CROWN_SAFE_ACCESSORY } },
  { id: 'fx-manga-speed', slot: 'effect', rarity: 'common', weight: 1 },
  { id: 'fx-raincloud', slot: 'effect', rarity: 'rare', allow: { hair: CROWN_HAIR, accessory: CROWN_SAFE_ACCESSORY } },
  { id: 'fx-retro-popup', slot: 'effect', rarity: 'rare' },
  { id: 'fx-paper-plane', slot: 'effect', rarity: 'epic' },
  { id: 'fx-confetti', slot: 'effect', rarity: 'epic' },
  { id: 'fx-vinyl-aura', slot: 'effect', rarity: 'legendary' },
];

/** 默认防刷与经济常量（商业化主站基线，保持快照兼容）。 */
export const AVATAR_DAILY_ROLLS = 60;
export const AVATAR_INITIAL_ROLLS = 20;
export const AVATAR_LOCK_COST: Record<AvatarRarity, number> = { common: 0, rare: 1, epic: 2, legendary: 3 };
/** 趣味模式锁定消耗：普通与稀有免费，史诗/传说仅 +1。 */
export const AVATAR_FUN_LOCK_COST: Record<AvatarRarity, number> = { common: 0, rare: 0, epic: 1, legendary: 1 };
/** 默认软/硬保底阈值（连抽未出对应档位时触发）。 */
export const AVATAR_PITY_DEFAULTS = { rareAt: 5, epicAt: 12, legendaryAt: 25 } as const;
export const AVATAR_ROLL_HISTORY = 20;
export const AVATAR_ROLL_TTL_SECONDS = 24 * 60 * 60;

/** 套装：一组跨槽位的部件，抽取时与「通用件」同池。 */
export interface AvatarSetMeta {
  id: string;
  name: { zh: string; en: string };
  /** 成员部件编号：至少 3 件、至少跨 2 个槽位；成员之间必须互相兼容。 */
  members: string[];
  /** 封面用哪个成员渲染缩略图，不填取第一个成员。 */
  cover?: string;
  /** 套装在「多套装混抽」时的相对权重，默认 1。 */
  weight?: number;
  /** 本套外观相关、但仍留在通用池里的部件：用于图鉴展示与套装命中引导。 */
  extras?: string[];
}

/** 套装登记表：编号只增不删。 */
export const AVATAR_SETS: AvatarSetMeta[] = [
  { id: 'set-cat', name: { zh: '猫猫套', en: 'Cat' }, members: ['face-cat', 'face-cat-plain', 'eyes-beast', 'mouth-cat', 'mouth-meow', ...CAT_PALETTES], cover: 'face-cat' },
  ...CAT_BREED_SPECS.map(([breed, zh, en]) => ({
    id: `set-cat-${breed}`,
    name: { zh, en },
    members: [`pal-cat-${breed}`, 'face-cat-plain', 'mouth-meow'],
    extras: [`hair-cat-${breed}`, `eyes-cat-${breed}`],
    cover: `pal-cat-${breed}`,
  })),
  { id: 'set-winter-scarf', name: { zh: '冬日围巾套', en: 'Winter Scarf' }, members: ['pal-winter-scarf', 'face-plump', 'eyes-round-brown', 'hair-bob-brown', 'acc-scarf-red'], cover: 'acc-scarf-red' },
];

export const AVATAR_SET_BY_ID: Record<string, AvatarSetMeta> = Object.fromEntries(AVATAR_SETS.map(set => [set.id, set]));

/** 通用件：不属于任何套装的部件。 */
export const AVATAR_GENERIC_PARTS: AvatarPartMeta[] = (() => {
  const inSet = new Set(AVATAR_SETS.flatMap(set => set.members));
  return AVATAR_PARTS.filter(part => !inSet.has(part.id));
})();

/** 套装抽取池：套装成员 + 全部通用件；多套装时取成员并集。 */
export function avatarSetPool(setIds: string[]): Set<string> {
  const ids = new Set(AVATAR_GENERIC_PARTS.map(part => part.id));
  for (const setId of setIds) for (const member of AVATAR_SET_BY_ID[setId]?.members || []) ids.add(member);
  return ids;
}

/** 选了套装后，本套成员与 extras 的权重倍数。 */
export const AVATAR_SET_BOOST = 6;

/** 套装加权：被选套装的成员与 extras 乘 AVATAR_SET_BOOST，其余为 1；多套装取并集。 */
export function avatarSetBoost(setIds: string[]): (part: AvatarPartMeta) => number {
  const ids = new Set(setIds.flatMap(setId => [...(AVATAR_SET_BY_ID[setId]?.members || []), ...(AVATAR_SET_BY_ID[setId]?.extras || [])]));
  return part => (ids.has(part.id) ? AVATAR_SET_BOOST : 1);
}

/** 某部件属于哪些套装（反向索引）。 */
export const AVATAR_PART_SETS: Record<string, string[]> = (() => {
  const map: Record<string, string[]> = {};
  for (const set of AVATAR_SETS) for (const id of set.members) (map[id] ||= []).push(set.id);
  return map;
})();

/** 头像部件组合。 */
export interface AvatarSpecShape {
  v: number;
  seed: string;
  parts: Record<string, string>;
  palette: string;
  rarity: AvatarRarity;
  /** 幸运色（#RRGGBB）：渲染层替换品牌紫家族；可选，缺省为品牌紫。 */
  tint?: string;
}

export const AVATAR_PART_BY_ID: Record<string, AvatarPartMeta> = Object.fromEntries(AVATAR_PARTS.map(part => [part.id, part]));

const RARITY_RANK: Record<AvatarRarity, number> = { common: 0, rare: 1, epic: 2, legendary: 3 };

export function rarityRank(rarity: AvatarRarity) {
  return RARITY_RANK[rarity];
}

/** 按编号查部件；只认自有属性，拒绝 __proto__ 之类的键。 */
export function avatarPart(id: unknown): AvatarPartMeta | undefined {
  return typeof id === 'string' && Object.hasOwn(AVATAR_PART_BY_ID, id) ? AVATAR_PART_BY_ID[id] : undefined;
}

/** 两个部件能否同时出现：任一方声明了对另一方槽位的白名单时必须命中。 */
export function avatarPartsCompatible(a: AvatarPartMeta, b: AvatarPartMeta) {
  const allowA = a.allow?.[b.slot];
  if (allowA && !allowA.includes(b.id)) return false;
  const allowB = b.allow?.[a.slot];
  return !allowB || allowB.includes(a.id);
}

/** spec 展开成「槽位 → 部件编号」，配色也算一个槽位。 */
export function avatarSpecSlots(spec: Pick<AvatarSpecShape, 'parts' | 'palette'>): Partial<Record<AvatarSlot, string>> {
  const slots: Partial<Record<AvatarSlot, string>> = {};
  for (const slot of AVATAR_SLOTS) {
    const id = slot === 'palette' ? spec.palette : spec.parts?.[slot];
    if (avatarPart(id)?.slot === slot) slots[slot] = id;
  }
  return slots;
}

/** 一次抽取消耗的次数：基础 1 次，加上每个锁定部件按稀有度的额外消耗。 */
export function avatarRollCost(lockedIds: string[], lockCost: Record<AvatarRarity, number> = AVATAR_LOCK_COST) {
  return lockedIds.reduce((sum, id) => sum + (avatarPart(id) ? lockCost[avatarPart(id)!.rarity] : 0), 1);
}

/** 导出给对比的快照：编号、稀有度、权重、约束与抽取规则。 */
export function avatarCatalogSnapshot() {
  return {
    v: AVATAR_CATALOG_VERSION,
    rarities: AVATAR_RARITIES,
    rarityWeights: AVATAR_RARITY_WEIGHTS,
    rarityFactor: AVATAR_RARITY_FACTOR,
    slots: AVATAR_SLOTS,
    parts: AVATAR_PARTS,
    sets: AVATAR_SETS,
    dailyRolls: AVATAR_DAILY_ROLLS,
    initialRolls: AVATAR_INITIAL_ROLLS,
    lockCost: AVATAR_LOCK_COST,
    rollHistory: AVATAR_ROLL_HISTORY,
    rollTtlSeconds: AVATAR_ROLL_TTL_SECONDS,
  };
}
