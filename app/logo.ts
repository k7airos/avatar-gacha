import { renderAvatar } from '@akairos/avatar-gacha';

// 站点 logo：一只全传说头像，圆形；favicon 与顶栏品牌标记都用它（同一道渲染，不另做静态图）。
// 换 icon 只改下面这张表（槽位 → 部件编号）：新做了传说部件就填进来，页面与标签页图标一起变。
// 部件库里只有背景、配色、特效三个槽位有传说件，其余槽位取该槽位能拿到的最高档；
// 整体稀有度按最高档算，仍是传说。当前选型偏向小尺寸可辨认：深色星空底 + 金配色 + 金冠。
export const SITE_LOGO_PARTS = {
  bg: 'bg-starfield',
  palette: 'pal-gold',
  face: 'face-jaw',
  eyes: 'eyes-star',
  brows: 'brows-thick',
  mouth: 'mouth-goldtooth',
  hair: 'hair-ponytail',
  accessory: 'acc-shades',
  effect: 'fx-crown',
} as const;

/** 部件组合的短指纹（djb2）：换了部件就换值，用来给 favicon 地址加版本号绕开浏览器缓存。 */
export const SITE_LOGO_VERSION = (() => {
  const value = Object.values(SITE_LOGO_PARTS).join('|');
  let hash = 5381;
  for (let index = 0; index < value.length; index++) hash = ((hash << 5) + hash + value.charCodeAt(index)) >>> 0;
  return hash.toString(36);
})();

/** favicon 地址：带版本号，换部件后浏览器会当成新图标重新取。 */
export const SITE_LOGO_HREF = `/logo.svg?v=${SITE_LOGO_VERSION}`;

/** 渲染 logo；clipId 供同一页面多次使用时区分圆形裁切。 */
export function renderSiteLogo(size?: number, clipId = 'site-logo') {
  return renderAvatar(
    { v: 2, seed: 'avatar-gacha-logo', parts: { ...SITE_LOGO_PARTS }, rarity: 'legendary' },
    { shape: 'circle', size, clipId },
  );
}
