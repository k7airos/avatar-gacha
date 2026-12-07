import type { AvatarRarity, AvatarSpecShape } from './catalog.js';
import { AVATAR_FUN_RARITY_WEIGHTS } from './catalog.js';
import type { RenderAvatarOptions } from './render.js';
import { avatarToDataUri, renderAvatar } from './render.js';
import { rollAvatarSpec } from './roll.js';

export * from './catalog.js';
export * from './parts.js';
export * from './render.js';
export * from './roll.js';
export * from './rng.js';

export interface GenerateAvatarOptions extends RenderAvatarOptions {
  /** 指定风格套装（如 ['set-cat'] / ['set-winter-scarf']），缺省全库抽取。 */
  sets?: string[];
  /** 是否包含会员部件，默认 true。 */
  member?: boolean;
  /** 稀有度权重覆盖；默认使用趣味模式权重 (55/27/13/5)。 */
  rarityWeights?: Record<AvatarRarity, number>;
  /** 选套装时保底命中的本套兼容部件数，默认 2。 */
  setGuarantee?: number;
}

export interface GeneratedAvatar {
  spec: AvatarSpecShape;
  svg: string;
  dataUri: string;
}

/** 根据任意用户标识（userId / email / username）确定性生成一只趣味头像。 */
export function generateAvatar(seed: string, options: GenerateAvatarOptions = {}): GeneratedAvatar {
  const {
    sets,
    member = true,
    rarityWeights = AVATAR_FUN_RARITY_WEIGHTS,
    setGuarantee = sets?.length ? 2 : 0,
    frame = false,
    ...renderOpts
  } = options;
  const spec = rollAvatarSpec({
    seed,
    member,
    setIds: sets,
    setGuarantee,
    rarityWeights,
  });
  const svg = renderAvatar(spec, { ...renderOpts, frame });
  return { spec, svg, dataUri: avatarToDataUri(svg) };
}

/** 一行生成确定性头像 SVG 字符串，适合服务端直出或组件内联。 */
export function avatarSvg(seed: string, options?: GenerateAvatarOptions): string {
  return generateAvatar(seed, options).svg;
}

/** 一行生成可直接用于 <img src> 的 data URI，替代站点丑陋的默认头像。 */
export function avatarDataUri(seed: string, options?: GenerateAvatarOptions): string {
  return generateAvatar(seed, options).dataUri;
}
