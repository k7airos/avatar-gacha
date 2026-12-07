import type { AvatarRarity, AvatarSlot, AvatarSpecShape } from './catalog.js';
import { AVATAR_PARTS, avatarPart } from './catalog.js';
import { AVATAR_BODY, AVATAR_BRAND, AVATAR_INK, AVATAR_MARKER, AVATAR_PALETTES, AVATAR_PART_ART } from './parts.js';

// 纯函数渲染器：spec → SVG 字符串，服务端与客户端通用。
// 只按编号查表拼接自有部件，spec 里的任何字符串都不会进入输出，未知编号退回该槽位的默认部件。

export interface RenderAvatarOptions {
  /** 输出 width/height；不传时随容器缩放。 */
  size?: number;
  /** 方形或圆形：圆形时内容做圆形裁切与构图微调，稀有度边框画成圆环。 */
  shape?: 'square' | 'circle';
  /** 是否画稀有度边框，默认画。 */
  frame?: boolean;
  /** 无障碍名称。 */
  title?: string;
  /** 圆形裁切路径的 DOM id，默认为 'avatar-circle'。 */
  clipId?: string;
  /** 幸运色：替换部件里写死的品牌紫家族（浅/中/深档），只接受 #RRGGBB；不传保持品牌紫。 */
  tint?: string;
}

/** 幸运色派生：以用户颜色为基准给出浅/中/深档；非法输入返回 null，保持品牌紫。 */
function tintShades(tint: string) {
  if (!/^#[0-9A-Fa-f]{6}$/.test(tint)) return null;
  const n = parseInt(tint.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d !== 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  const hex = (lightness: number) => {
    const cl = Math.min(0.92, Math.max(0.08, lightness));
    const a = s * Math.min(cl, 1 - cl);
    const channel = (k: number) => {
      const hue = (k + h / 30) % 12;
      const v = cl - a * Math.max(-1, Math.min(hue - 3, 9 - hue, 1));
      return Math.round(v * 255).toString(16).padStart(2, '0');
    };
    return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
  };
  return { lighter: hex(l + 0.18), light: hex(l + 0.09), base: hex(l), dark: hex(l - 0.16) };
}

/** 部件里写死的品牌紫家族：映射到幸运色的浅/中/深档（单遍替换，不会级联）。 */
const TINT_SOURCES: Record<string, 'lighter' | 'light' | 'base' | 'dark'> = {
  '#AD7AEE': 'lighter',
  '#914BF0': 'light',
  '#750EE4': 'base',
  '#4E11A1': 'dark',
};

/** 每个槽位的默认部件：第一个非会员普通部件。 */
const DEFAULTS = Object.fromEntries(AVATAR_PARTS.filter(part => part.rarity === 'common' && !part.member).reverse().map(part => [part.slot, part.id])) as Record<AvatarSlot, string>;

function resolve(slot: AvatarSlot, id: unknown) {
  return avatarPart(id)?.slot === slot ? (id as string) : DEFAULTS[slot];
}

/** 稀有度边框：普通无框；稀有品牌紫；史诗墨色加紫线；传说金黄框加墨线与角块。 */
function rarityFrame(rarity: AvatarRarity, shape: 'square' | 'circle') {
  if (rarity === 'common') return '';
  const ring = (inset: number, color: string, width: number) => (shape === 'circle'
    ? `<circle cx="64" cy="64" r="${64 - inset}" fill="none" stroke="${color}" stroke-width="${width}"/>`
    : `<rect x="${inset}" y="${inset}" width="${128 - inset * 2}" height="${128 - inset * 2}" fill="none" stroke="${color}" stroke-width="${width}"/>`);
  if (rarity === 'rare') return ring(3, AVATAR_BRAND, 6);
  if (rarity === 'epic') return ring(3, AVATAR_INK, 6) + ring(7, AVATAR_BRAND, 2);
  const corners = shape === 'circle' ? '' : `<path d="M0 0h12v12H0zM116 0h12v12h-12zM0 116h12v12H0zM116 116h12v12h-12z" fill="${AVATAR_INK}"/>`;
  return ring(4, AVATAR_INK, 8) + ring(4, AVATAR_MARKER, 5) + ring(8.5, AVATAR_INK, 1.5) + corners;
}

export function renderAvatar(spec: Partial<AvatarSpecShape> | null | undefined, options: RenderAvatarOptions = {}) {
  const parts = (spec?.parts && typeof spec.parts === 'object' ? spec.parts : {}) as Record<string, unknown>;
  const ids = {
    bg: resolve('bg', parts.bg),
    face: resolve('face', parts.face),
    eyes: resolve('eyes', parts.eyes),
    brows: resolve('brows', parts.brows),
    mouth: resolve('mouth', parts.mouth),
    hair: resolve('hair', parts.hair),
    accessory: resolve('accessory', parts.accessory),
    effect: resolve('effect', parts.effect),
  };
  const colors = AVATAR_PALETTES[resolve('palette', spec?.palette)]!;
  const art = (id: string, layer: 'back' | 'front') => AVATAR_PART_ART[id]?.[layer]?.(colors) || '';
  const rarity: AvatarRarity = ['rare', 'epic', 'legendary'].includes(spec?.rarity as string) ? (spec!.rarity as AvatarRarity) : 'common';
  const shape = options.shape === 'circle' ? 'circle' : 'square';
  const character = [
    art(ids.effect, 'back'),
    art(ids.hair, 'back'),
    AVATAR_BODY(colors),
    shape === 'circle' ? `<path d="M20 125H108V145H20Z" fill="${colors.shirt}"/>` : '',
    art(ids.face, 'front'),
    art(ids.eyes, 'front'),
    art(ids.brows, 'front'),
    art(ids.mouth, 'front'),
    art(ids.hair, 'front'),
    art(ids.accessory, 'front'),
    art(ids.effect, 'front'),
  ].join('');
  const frame = options.frame === false ? '' : rarityFrame(rarity, shape);
  const clipId = escapeText(options.clipId || 'avatar-circle');
  const body = shape === 'circle'
    ? `<defs><clipPath id="${clipId}"><circle cx="64" cy="64" r="64"/></clipPath></defs><g clip-path="url(#${clipId})">${art(ids.bg, 'front')}<g transform="translate(64 60) scale(0.88) translate(-64 -60)">${character}</g></g>${frame}`
    : `${art(ids.bg, 'front')}${character}${frame}`;
  const size = options.size ? ` width="${Math.round(options.size)}" height="${Math.round(options.size)}"` : '';
  const title = options.title ? `<title>${escapeText(options.title)}</title>` : '';
  const a11y = options.title ? 'role="img"' : 'aria-hidden="true"';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"${size} ${a11y} focusable="false">${title}${body}</svg>`;
  const shades = options.tint ? tintShades(options.tint) : null;
  if (!shades) return svg;
  return svg.replace(/#(?:AD7AEE|914BF0|750EE4|4E11A1)/g, hit => shades[TINT_SOURCES[hit]!]);
}

/** 将 SVG 字符串转为可直接赋给 <img src> 的 data URI（SSR / 浏览器通用）。 */
export function avatarToDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function escapeText(value: string) {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}
