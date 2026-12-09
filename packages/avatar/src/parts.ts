import type { AvatarSlot } from './catalog.js';

// 抽奖头像的 SVG 部件：编号与 catalog.ts 一一对应。
// 统一画布 0 0 128 128；扁平填色 + 3px 墨线，无渐变、无发光。头部中心约 (64, 64)，眼睛 y≈63，嘴 y≈80。

/** 一套配色：肤色/主色、描边、五官、头发、衣服、腮红。 */
export interface AvatarColors {
  skin: string;
  outline: string;
  feat: string;
  hair: string;
  shirt: string;
  cheek: string;
}

type Art = (c: AvatarColors) => string;

export interface AvatarPartArt {
  /** 中文与英文名，抽奖滚动时显示。 */
  label: { zh: string; en: string };
  /** 画在脸后面的部分（长发、发髻、轨道后半圈）。 */
  back?: Art;
  /** 画在脸前面的部分。 */
  front?: Art;
}

// 品牌色：与 @akairos/design 令牌取值一致，头像导出为图片时不依赖页面 CSS。
export const AVATAR_INK = '#12141A';
export const AVATAR_BRAND = '#750EE4';
export const AVATAR_MARKER = '#FFE45C';
const PAPER = '#FFFFFF';
const NOTE = '#FFF7D1';
const LILAC = '#E6D3FC';
const LILAC_SOFT = '#F1E8FB';
const LILAC_MID = '#CEAEF8';
const CORAL = '#FF8A6B';
const MINT = '#9BE0C0';
const GOLD = '#FFD23F';
const NIGHT = '#261049';
const MINT_SOFT = '#E6F6EE';
const SKY = '#CFE2FF';
const NAVY = '#2B3A67';
const BRAND_500 = '#914BF0';
const SOFT_PINK = '#F4C3C8'; // 淡粉腮红：与既有腮红取值一致
const BROWN_DARK = '#33201B'; // 深棕：暖调瞳色与五官
const SCARF_RED = '#D91417'; // 围巾主红
const SCARF_RED_DARK = '#A30508'; // 围巾褶皱与流苏

// 猫品种毛色与瞳色：按品种集中定义，部件里只引用常量，不在各处就地写死颜色。
const CAT_TABBY = '#A8783C'; // 狸花：棕底
const CAT_TABBY_DARK = '#4E3117'; // 狸花：深棕虎斑
const CAT_BLUE = '#7E93A8'; // 蓝猫：蓝灰（比灰猫更偏蓝）
const CAT_BLUE_DARK = '#5A6773'; // 蓝猫：暗部
const CAT_RAGDOLL = '#F8F1E6'; // 布偶：奶白
const CAT_RAGDOLL_DARK = '#D9B98D'; // 布偶：重点色（浅褐）
const CAT_RAGDOLL_POINT = '#6B4A34'; // 布偶：眼罩重点色（深褐，绕眼一圈的深色眼罩）
const CAT_SIAMESE = '#4A3326'; // 暹罗：重点色深棕（耳、面罩）
const CAT_SIAMESE_BASE = '#E7D2B4'; // 暹罗：淡奶油底
const CAT_CALICO_WHITE = '#F6F1E8'; // 三花：白底
const CAT_CALICO_ORANGE = '#DE8A3C'; // 三花：橘斑
const CAT_CALICO_BLACK = '#3A3236'; // 三花：黑斑
const CAT_EAR_INNER_PINK = '#D79A96'; // 狸花：粉内耳
const CAT_EAR_INNER_BLUE = '#C7A3A6'; // 蓝猫：灰粉内耳
const CAT_EAR_INNER_RAGDOLL = '#E3B7B1'; // 布偶：淡粉内耳
const CAT_EAR_INNER_SIAMESE = '#7A5560'; // 暹罗：深玫瑰棕内耳（同色系，不用腮红粉）
const CAT_EAR_INNER_CALICO = '#A87070'; // 三花：暗粉内耳
const CAT_NOSE_TABBY = '#C98A80'; // 狸花：砖粉鼻
const CAT_NOSE_RAGDOLL = '#C08C93'; // 布偶：玫瑰色鼻
const CAT_NOSE_SIAMESE = '#8A5A5E'; // 暹罗：深玫瑰色鼻
const CAT_EYE_YELLOW = '#C9B23F'; // 狸花：黄绿瞳
const CAT_EYE_AMBER = '#E2A83C'; // 蓝猫：亮黄铜瞳
const CAT_EYE_BLUE = '#5C8CC4'; // 布偶：蓝瞳
const CAT_EYE_SAPPHIRE = '#3F6EA8'; // 暹罗：宝石蓝瞳
const CAT_EYE_GOLD = '#DFA33C'; // 三花：金黄瞳

// 描边与五官的通用属性。
const line = (c: AvatarColors, width = 3) => `stroke="${c.outline}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
const pen = (color: string, width = 3, cap: 'round' | 'square' = 'round') => `fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="${cap}" stroke-linejoin="round"`;
/** 固定墨线：给不随配色变化的部件（围巾、蝴蝶结、围领）配描边。 */
const inkLine = (width = 3) => `stroke="${AVATAR_INK}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;

/** 四角星：二次曲线收向中心，用于星星、星星眼与闪光。 */
function star(cx: number, cy: number, r: number) {
  return `M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z`;
}

/** 方点阵：12px 间距的 2px 小方块。 */
function dotGrid() {
  let d = '';
  for (let x = 9; x < 128; x += 12) for (let y = 9; y < 128; y += 12) d += `M${x} ${y}h2v2h-2z`;
  return d;
}

/** 爆炸头：沿圆周排列的外凸小圆弧。 */
function scallops(cx: number, cy: number, radius: number, count: number) {
  const points = Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)].map(value => Math.round(value * 10) / 10);
  });
  const chord = 2 * radius * Math.sin(Math.PI / count);
  const bulge = Math.round(chord * 0.62 * 10) / 10;
  return `M${points[0]![0]} ${points[0]![1]}` + points.map((_, index) => {
    const next = points[(index + 1) % count]!;
    return `A${bulge} ${bulge} 0 0 1 ${next[0]} ${next[1]}`;
  }).join('') + 'Z';
}

/** 方格纸：16px 一格。 */
function gridLines() {
  let d = '';
  for (let at = 16; at < 128; at += 16) d += `M0 ${at}H128M${at} 0V128`;
  return d;
}

/** 错位波点。 */
function polka() {
  let d = '';
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const x = col * 18 + (row % 2 ? 9 : 0) + 4;
      const y = row * 17 + 6;
      d += `M${x - 3} ${y}a3 3 0 1 0 6 0a3 3 0 1 0 -6 0`;
    }
  }
  return d;
}

/** 斜条纹：宽 8，间距 20。 */
function stripes() {
  let d = '';
  for (let x = -128; x < 160; x += 20) d += `M${x} 128L${x + 128} 0h8L${x + 8} 128Z`;
  return d;
}

/** 卷刘海下沿：从右到左一串向下鼓的小弧。 */
function curlEdge(from: number, to: number, y: number, count: number) {
  const step = (from - to) / count;
  const radius = Math.round(step * 0.56 * 10) / 10;
  return Array.from({ length: count }, (_, index) => `A${radius} ${radius} 0 0 1 ${Math.round((from - step * (index + 1)) * 10) / 10} ${y}`).join('');
}

/** 键盘键帽：三排小方块。 */
function keyRows() {
  let d = '';
  for (let row = 0; row < 3; row += 1) for (let col = 0; col < 11; col += 1) d += `M${21 + col * 8 + (row === 1 ? 2 : 0)} ${110 + row * 5}h5v3h-5z`;
  return d;
}

/** 狼尾发尾：左半边三片层叠的发束，分别描边形成层次，末端向外上翘成尖梢；右半边用镜像复用。 */
function wolfLocks(c: AvatarColors) {
  const locks = [
    'M48 26C37 36 32 60 33 88L23 83C30 93 36 97 41 94C41 72 44 46 48 26Z',
    'M56 28C46 38 41 62 42 80L34 76C40 86 46 90 51 87C51 70 52 48 56 28Z',
    'M64 28C56 38 52 60 53 72L47 68C52 78 58 82 62 79C62 64 61 46 64 28Z',
  ];
  return locks.map(d => `<path d="${d}" fill="${c.hair}" ${line(c)}/>`).join('');
}

const DOTS = dotGrid();
/** 围巾流苏：末端一排短流苏，每根长度略有错开。 */
function fringeStrip(count: number, x0: number, x1: number, yTop: number, len: number, color: string, width: number) {
  const strands: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const x = x0 + ((x1 - x0) * index) / (count - 1);
    const drop = len * (0.84 + 0.16 * ((index % 3) / 2));
    strands.push(`<path d="M${x.toFixed(1)} ${yTop}V${(yTop + drop).toFixed(1)}"/>`);
  }
  return `<g fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round">${strands.join('')}</g>`;
}

const AFRO = scallops(64, 50, 34, 14);
const GRID = gridLines();
const POLKA = polka();
const STRIPES = stripes();
const KEYS = keyRows();

/** 波普半调：从四周向中心渐小的错位圆点阵。 */
function risoDots() {
  let d = '';
  for (let row = 0; row < 10; row += 1) {
    for (let col = 0; col < 10; col += 1) {
      const x = col * 12 + (row % 2 ? 6 : 0) + 8;
      const y = row * 12 + 8;
      const dist = Math.hypot(x - 64, y - 60);
      if (dist < 40) continue;
      const r = Math.min(4.2, Math.max(1.2, Math.round((dist - 40) * 1.4) / 10));
      d += `M${(x - r).toFixed(1)} ${y}a${r} ${r} 0 1 0 ${(r * 2).toFixed(1)} 0a${r} ${r} 0 1 0 -${(r * 2).toFixed(1)} 0`;
    }
  }
  return d;
}

const RISO_DOTS = risoDots();

/** 双麻花辫左侧编织节：4 段交错椭圆 + 尾端发束与品牌紫丝带结；右侧用镜像复用。 */
function braidLinks(c: AvatarColors) {
  return `<ellipse cx="29" cy="60" rx="6.2" ry="6.8" fill="${c.hair}" ${line(c, 2.6)}/>`
    + `<ellipse cx="26.5" cy="70" rx="5.8" ry="6.4" fill="${c.hair}" ${line(c, 2.6)}/>`
    + `<ellipse cx="28.5" cy="80" rx="5.4" ry="6" fill="${c.hair}" ${line(c, 2.6)}/>`
    + `<ellipse cx="26.5" cy="89.5" rx="4.8" ry="5.5" fill="${c.hair}" ${line(c, 2.6)}/>`
    + `<path d="M26.5 94C23 99 22 104 25 107C28 105 30 100 28.5 94Z" fill="${c.hair}" ${line(c, 2.5)}/>`
    + `<path d="M23 92L26.5 95L22 97ZM30 92L26.5 95L31 97Z" fill="${AVATAR_BRAND}" ${line(c, 2)}/>`
    + `<circle cx="26.5" cy="95" r="2.2" fill="${AVATAR_MARKER}" ${line(c, 1.6)}/>`;
}

/** 漫画集中线：以 (cx, cy) 为中心生成交替黑楔与可随幸运色变色的紫线，内端落在圆形安全区内。 */
function speedLines(cx = 64, cy = 60, count = 18) {
  let wedges = '';
  let accents = '';
  const spread = (2.2 * Math.PI) / 180;
  const pt = (r: number, a: number) => `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    if (i % 2 === 0) {
      const rIn = i % 4 === 0 ? 40 : 45;
      wedges += `M${pt(rIn, angle)}L${pt(76, angle - spread)}L${pt(76, angle + spread)}Z`;
    } else {
      accents += `M${pt(43, angle)}L${pt(68, angle)}`;
    }
  }
  return `<path d="${wedges}" fill="${AVATAR_INK}"/><path d="${accents}" fill="none" stroke="${BRAND_500}" stroke-width="2" stroke-linecap="round"/>`;
}

const SPEED_LINES = speedLines();

/** 左侧彩纸爆发簇：右侧通过镜像复用，再补一枚独立金三角保持自然。 */
function confettiBurst() {
  return `<path d="M22 60Q16 54 21 48Q26 42 20 36" fill="none" stroke="${AVATAR_INK}" stroke-width="4.4" stroke-linecap="round"/>`
    + `<path d="M22 60Q16 54 21 48Q26 42 20 36" fill="none" stroke="${AVATAR_MARKER}" stroke-width="2.2" stroke-linecap="round"/>`
    + `<rect x="24" y="34" width="9" height="4.5" rx="1" transform="rotate(-28 28.5 36.2)" fill="${CORAL}" stroke="${AVATAR_INK}" stroke-width="1.8"/>`
    + `<path fill-rule="evenodd" d="M24 70A5 5 0 1 0 24 80A5 5 0 1 0 24 70ZM24 73A2 2 0 1 1 24 77A2 2 0 1 1 24 73Z" fill="${MINT}" stroke="${AVATAR_INK}" stroke-width="1.8"/>`
    + `<path d="M31 21L37 25L31 29L25 25Z" fill="#AD7AEE" fill-opacity=".45"/>`
    + `<path d="${star(37, 19, 4.8)}" fill="${AVATAR_BRAND}" stroke="${AVATAR_INK}" stroke-width="1.6" stroke-linejoin="round"/>`;
}

// ── 猫猫零件 ──
// 猫冠路径：头顶毛冠，上缘贴着猫头的轮廓，下缘是发际线（略高于眉毛）。
const CAT_CROWN = 'M35 52C39 40 49 31 64 31C79 31 89 40 93 52Q64 44 35 52Z';
// 冠的上缘弧线：柔和冠只描上缘，下缘靠色阶淡出，避免额前留一道硬边像头盔。
const CAT_CROWN_TOP = 'M35 52C39 40 49 31 64 31C79 31 89 40 93 52';
// 三花：冠上的橘色块（冠的左半边），右半边另有一块黑。
const CAT_CALICO_ORANGE_CROWN = 'M35 52C39 40 49 31 53.1 31.6C59 37 60.5 43 60 49Q49.5 48 35 52Z';
// 三花：冠上的黑块，和橘色块左右对称。
const CAT_CALICO_BLACK_CROWN = 'M93 52C89 40 79 31 74.9 31.6C69 37 67.5 43 68 49Q78.5 48 93 52Z';

/**
 * 猫猫脸（face-cat）：这段造型是 7781273 的原版，原封不动搬回来，一像素没改 ——
 * 宽底三角耳 + 圆头 + 脸颊毛簇 + 短斜胡须 + 三角猫鼻。
 * 传说档 face-cat 与普通档 face-cat-plain 共用这一张脸；
 * 品种差异只由 palette（毛色）、hair（毛冠花纹）、eyes（瞳色）三个槽承担。
 */
function catFaceArt(c: AvatarColors) {
  return `<path d="M48 52L26 28L30 60ZM80 52L102 28L98 60Z" fill="${c.skin}" ${line(c)}/>`
    + `<path d="M45 50L31 31L34 55ZM83 50L97 31L94 55Z" fill="${c.cheek}" ${line(c, 2)}/>`
    + `<path d="M64 31C49 31 39 40 35 52C32 57 31 60 32 63L26 67L34 70L28 78L37 82C42 89 52 93 64 93C76 93 86 89 91 82L100 78L94 70L102 67L96 63C97 60 96 57 93 52C89 40 79 31 64 31Z" fill="${c.skin}" ${line(c)}/>`
    + `<path d="M26 71L17 69M26 76L17 78M102 71L111 69M102 76L111 78" ${pen(c.outline, 1.8)}/>`
    + `<path d="M61 70H67L64 74.2Z" fill="${c.feat}"/>`;
}

/** 虎斑额纹：一道连续的 M 形折线（真虎斑额纹是分叉的，不是三根直竖划）——
 *  三个峰、两个谷，横跨额头，看起来就是额头上的 M 形虎斑。
 *  画在眼睛那一层而不是毛冠上：毛冠可以不带（hair-none），挂在冠上会露馅。 */
const TABBY_FOREHEAD = 'M54 55.5C54.5 52 55 50 55.5 48.5C56.5 50 57.5 52.5 58 55C59 51.5 61.5 49 64 48.5C66.5 49 69 51.5 70 55C70.5 52.5 71.5 50 72.5 48.5C73 50 73.5 52 74 55.5';

/** 猫冠：头顶毛冠（毛色 + 品种花纹），压在猫头上面，给品种一层更明显的前额花纹。
 *  topOnly = true 时只描上缘弧线：冠底色与脸一致时不必再留一道横切脸部的硬线。 */
function catCrown(c: AvatarColors, fur: string, marks = '', topOnly = false) {
  return `<path d="${CAT_CROWN}" fill="${fur}"/>${marks}<path d="${topOnly ? CAT_CROWN_TOP : CAT_CROWN}" fill="none" ${line(c)}/>`;
}

/** 柔和冠：下缘逐层上抬、每层一点透明度 —— 额前重点色自然淡出，不留「头盔」硬边。 */
function catCrownSoft(c: AvatarColors, color: string) {
  const steps = 8;
  const layers: string[] = [];
  for (let i = 0; i < steps; i++) {
    const ctrl = 44 - (16 * i) / (steps - 1);
    layers.push(`<path d="M35 52C39 40 49 31 64 31C79 31 89 40 93 52Q64 ${ctrl.toFixed(1)} 35 52Z" fill="${color}" fill-opacity="0.2"/>`);
  }
  return `${layers.join('')}<path d="${CAT_CROWN_TOP}" fill="none" ${line(c)}/>`;
}

// ── 猫眼与品种重点色 ──
// 杏仁形猫眼：眼角在两侧偏上，上半段饱满、下半段收窄（真猫眼是上宽下窄的杏形）。
// pad > 0 时整体外扩 —— 用来在重点色 overlay 上挖洞，保证眼睛连同描边都不被盖住。
function catAlmond(cx: number, pad = 0) {
  const half = 6 + pad;
  const top = 54.8 - pad * 0.9;
  const low = 66.4 + pad * 0.9;
  const low2 = 68 + pad * 0.9;
  return `M${cx - half} 60.8C${cx - half + 0.6} ${top} ${cx + half - 0.6} ${top} ${cx + half} 60.8C${cx + half - 0.8} ${low} ${cx - half + 1.4} ${low2} ${cx - half} 60.8Z`;
}

/** 猫眼：杏仁形眼白 + 品种色虹膜 + 竖瞳（撑满杏仁中段）+ 高光。
 *  eyes-beast 的兽瞳保持原样，两者互不影响。 */
function catEyeAlmond(c: AvatarColors, iris: string) {
  const one = (cx: number) =>
    `<path d="${catAlmond(cx)}" fill="${PAPER}" stroke="${c.feat}" stroke-width="2.5"/>`
    + `<ellipse cx="${cx}" cy="60.8" rx="3.6" ry="4.5" fill="${iris}"/>`
    + `<rect x="${cx - 1.4}" y="57.4" width="2.8" height="6.8" rx="1.4" fill="${AVATAR_INK}"/>`
    + `<circle cx="${cx - 2.1}" cy="58.4" r="1.2" fill="${PAPER}"/>`;
  return one(52) + one(76);
}

/** 猫鼻：与猫脸里那颗完全一致（同一条 path、同一个颜色）——
 *  重点色 overlay 盖住鼻梁时，靠它把鼻子原样补回来。 */
function catNose(c: AvatarColors) {
  return `<path d="M61 70H67L64 74.2Z" fill="${c.feat}"/>`;
}

/** 暹罗面罩：鼻梁最深、往两侧与耳根渐淡的柔和重点色区（分层叠色，不用渐变）。 */
function siameseMask() {
  const layers: [string, number][] = [
    ['M64 31C78 31 90 42 91 55C92 67 85 77 74 80C64 83 54 81 47 77C40 73 37 61 38 50C39 39 51 31 64 31Z', 0.14],
    ['M64 37C76 37 87 46 88 57C89 66 83 74 72 77C63 79 55 77 49 73C42 69 40 59 42 49C45 41 54 37 64 37Z', 0.24],
    ['M64 43C73 43 81 49 82 57C83 65 78 71 70 73C63 75 57 73 52 70C46 66 45 58 47 51C50 45 56 43 64 43Z', 0.4],
  ];
  return layers.map(([d, op]) => `<path d="${d}" fill="${CAT_SIAMESE}" fill-opacity="${op}"/>`).join('');
}

/** 布偶眼罩：绕眼一圈的深色眼罩，中间一道白 V（倒 V 额纹，从两耳之间往下收拢，尖端收圆）。 */
function ragdollMask(c: AvatarColors) {
  const goggle = (cx: number) => `M${cx - 9} 52C${cx - 4} 47 ${cx + 5} 47 ${cx + 9} 52C${cx + 12} 56 ${cx + 10} 62 ${cx + 6} 67C${cx + 2} 72 ${cx - 5} 73 ${cx - 8} 68C${cx - 11} 63 ${cx - 11} 56 ${cx - 9} 52Z`;
  const blaze = 'M55 42C58 48 60.5 55 62 61.5C62.6 63.4 65.4 63.4 66 61.5C67.5 55 70 48 73 42C67 39.5 61 39.5 55 42Z';
  return `<path d="${goggle(52)}${goggle(76)}" fill="${CAT_RAGDOLL_POINT}"/>`
    + `<path d="${blaze}" fill="${c.skin}"/>`;
}

/** 三花：左半脸一大块橘斑（含左眼），右耳到右颊一小块黑斑，其余留白；橘斑不压耳朵。 */
function calicoMask() {
  const orange = 'M42 42C51 38 60 43 63 51C66 60 65 72 61 80C57 87 47 89 42 84C38 79 37 68 38 58C39 49 40 45 42 42Z';
  const black = 'M79 53L102 27L99 62C96 65 92 68 88 70C86 71 84 70 83 68C82 64 79 58 79 53Z';
  return `<path d="${orange}" fill="${CAT_CALICO_ORANGE}"/><path d="${black}" fill="${CAT_CALICO_BLACK}"/>`;
}

/** 猫眼 + 品种重点色：重点色先铺，眼睛与猫鼻再画在上面 —— 眼睛永远完整可见，
 *  也不需要在 overlay 上挖洞（洞落在 overlay 轮廓外时会被 evenodd 填成一块，反而盖住眼睛）。 */
function catEyeBreed(c: AvatarColors, iris: string, overlay = '') {
  if (!overlay) return catEyeAlmond(c, iris);
  return overlay + catEyeAlmond(c, iris) + catNose(c);
}

/** 配色槽位：spec.palette 的取值。 */
export const AVATAR_PALETTES: Record<string, AvatarColors & { label: { zh: string; en: string } }> = {
  'pal-note': { label: { zh: '便签', en: 'Note' }, skin: NOTE, outline: AVATAR_INK, feat: AVATAR_INK, hair: AVATAR_INK, shirt: AVATAR_BRAND, cheek: '#FFB4A2' },
  'pal-lilac': { label: { zh: '淡紫', en: 'Lilac' }, skin: LILAC, outline: AVATAR_INK, feat: AVATAR_INK, hair: AVATAR_BRAND, shirt: AVATAR_INK, cheek: '#F59BC0' },
  'pal-marker': { label: { zh: '荧光', en: 'Marker' }, skin: AVATAR_MARKER, outline: AVATAR_INK, feat: AVATAR_INK, hair: AVATAR_INK, shirt: PAPER, cheek: CORAL },
  'pal-mist': { label: { zh: '白纸', en: 'Paper' }, skin: PAPER, outline: AVATAR_INK, feat: AVATAR_INK, hair: CORAL, shirt: AVATAR_BRAND, cheek: '#FFC2B3' },
  'pal-ink': { label: { zh: '夜墨', en: 'Night ink' }, skin: '#34304C', outline: AVATAR_INK, feat: NOTE, hair: LILAC_MID, shirt: AVATAR_MARKER, cheek: '#6E4FA8' },
  'pal-brand': { label: { zh: '品牌紫', en: 'Brand' }, skin: AVATAR_BRAND, outline: AVATAR_INK, feat: PAPER, hair: AVATAR_INK, shirt: AVATAR_MARKER, cheek: '#B57CF5' },
  'pal-mint': { label: { zh: '薄荷', en: 'Mint' }, skin: '#BFEBD6', outline: AVATAR_INK, feat: AVATAR_INK, hair: AVATAR_INK, shirt: AVATAR_BRAND, cheek: CORAL },
  'pal-sky': { label: { zh: '天空蓝', en: 'Sky' }, skin: SKY, outline: AVATAR_INK, feat: AVATAR_INK, hair: NAVY, shirt: AVATAR_MARKER, cheek: '#FFB4A2' },
  'pal-coral': { label: { zh: '珊瑚', en: 'Coral' }, skin: '#FFB199', outline: AVATAR_INK, feat: AVATAR_INK, hair: AVATAR_BRAND, shirt: MINT, cheek: '#FF6F61' },
  'pal-gold': { label: { zh: '金箔', en: 'Gold leaf' }, skin: GOLD, outline: AVATAR_INK, feat: AVATAR_INK, hair: PAPER, shirt: NIGHT, cheek: CORAL },
  // 深海蓝：皮肤是深海蓝，五官走纸白（鲸腹的白），头发深靛、衣服浅蓝、腮红淡粉。
  'pal-deep-blue': { label: { zh: '深海蓝', en: 'Deep blue' }, skin: NAVY, outline: AVATAR_INK, feat: PAPER, hair: NIGHT, shirt: SKY, cheek: CORAL },
  // 柔粉奶油：低饱和的粉 / 奶油 / 薄荷三色。
  'pal-soft-pastel': { label: { zh: '柔粉奶油', en: 'Soft pastel' }, skin: '#F7E8D4', outline: AVATAR_INK, feat: AVATAR_INK, hair: '#DFA9B0', shirt: MINT, cheek: '#F8C6D0' },
  // 奶油柔白：冷白皮、深棕发、浅蓝衣、浅粉腮红，整体低饱和。
  'pal-cream-soft': { label: { zh: '奶油柔白', en: 'Cream soft' }, skin: '#F3ECE5', outline: AVATAR_INK, feat: AVATAR_INK, hair: '#5C4436', shirt: SKY, cheek: '#F4C3C8' },
  // 冬日围巾：冷白皮、深棕发、黑上衣、淡粉腮红。
  'pal-winter-scarf': { label: { zh: '冬日围巾', en: 'Winter scarf' }, skin: '#F7E4DA', outline: AVATAR_INK, feat: BROWN_DARK, hair: '#3A2119', shirt: '#1F1513', cheek: SOFT_PINK },
  // 焦糖可可：通用池暖调焦糖肤色 + 深棕五官/发色 + 清新薄荷衣。
  'pal-caramel': { label: { zh: '焦糖可可', en: 'Caramel' }, skin: CAT_RAGDOLL_DARK, outline: AVATAR_INK, feat: BROWN_DARK, hair: CAT_SIAMESE, shirt: MINT, cheek: CORAL },
  // 赛博夜曲：深紫夜幕肤色 + 薄荷五官；发色/衣色/腮红接入动态 tint 家族。
  'pal-cyber-night': { label: { zh: '赛博夜曲', en: 'Cyber night' }, skin: NIGHT, outline: AVATAR_INK, feat: MINT, hair: BRAND_500, shirt: AVATAR_BRAND, cheek: '#AD7AEE' },
  // 曜金皇紫：皇家深紫肤色（接入暗档 tint）+ 鎏金五官 + 纸白发。
  'pal-royal-gold': { label: { zh: '曜金皇紫', en: 'Royal gold' }, skin: '#4E11A1', outline: AVATAR_INK, feat: GOLD, hair: PAPER, shirt: AVATAR_BRAND, cheek: CORAL },
  // ── 猫品种配色 ──
  // skin 是猫的毛色（脸与脖子一起变色），hair 是品种花纹色（毛冠上的纹路），
  // feat 是鼻色，cheek 是内耳色 —— 一套配色就是一个品种。
  'pal-cat-tabby': { label: { zh: '狸花毛', en: 'Tabby fur' }, skin: CAT_TABBY, outline: AVATAR_INK, feat: CAT_NOSE_TABBY, hair: CAT_TABBY_DARK, shirt: MINT, cheek: CAT_EAR_INNER_PINK },
  'pal-cat-blue': { label: { zh: '蓝猫毛', en: 'Blue fur' }, skin: CAT_BLUE, outline: AVATAR_INK, feat: CAT_BLUE_DARK, hair: CAT_BLUE_DARK, shirt: PAPER, cheek: CAT_EAR_INNER_BLUE },
  'pal-cat-ragdoll': { label: { zh: '布偶毛', en: 'Ragdoll fur' }, skin: CAT_RAGDOLL, outline: AVATAR_INK, feat: CAT_NOSE_RAGDOLL, hair: CAT_RAGDOLL_DARK, shirt: LILAC_SOFT, cheek: CAT_EAR_INNER_RAGDOLL },
  'pal-cat-siamese': { label: { zh: '暹罗毛', en: 'Siamese fur' }, skin: CAT_SIAMESE_BASE, outline: AVATAR_INK, feat: CAT_NOSE_SIAMESE, hair: CAT_SIAMESE, shirt: NIGHT, cheek: CAT_EAR_INNER_SIAMESE },
  'pal-cat-calico': { label: { zh: '三花毛', en: 'Calico fur' }, skin: CAT_CALICO_WHITE, outline: AVATAR_INK, feat: CAT_CALICO_BLACK, hair: CAT_CALICO_ORANGE, shirt: SOFT_PINK, cheek: CAT_EAR_INNER_CALICO },
};

/** 身体（脖子与肩膀）每只头像都有，颜色跟随配色。 */
export const AVATAR_BODY: Art = c => `<path d="M22 128C22 111 38 101 64 101C90 101 106 111 106 128Z" fill="${c.shirt}" ${line(c)}/><path d="M55 84H73V104H55Z" fill="${c.skin}" ${line(c)}/>`;

/** 除配色外的部件。 */
export const AVATAR_PART_ART: Record<string, AvatarPartArt> = {
  // ── 背景 ──
  'bg-mist': { label: { zh: '方点', en: 'Dot grid' }, front: () => `<rect width="128" height="128" fill="#EEF0F4"/><path d="${DOTS}" fill="${AVATAR_INK}" fill-opacity=".16"/>` },
  'bg-note': { label: { zh: '横线便签', en: 'Ruled note' }, front: () => `<rect width="128" height="128" fill="${NOTE}"/><path d="M0 22H128M0 34H128M0 46H128M0 58H128M0 70H128M0 82H128M0 94H128M0 106H128M0 118H128" stroke="#EBDC9B" stroke-width="1.5"/><path d="M20 0V128" stroke="#F2A79F" stroke-width="1.5"/>` },
  'bg-lilac': { label: { zh: '紫色太阳', en: 'Lilac sun' }, front: () => `<rect width="128" height="128" fill="${LILAC_SOFT}"/><circle cx="98" cy="30" r="30" fill="${LILAC}"/><rect x="8" y="90" width="22" height="22" fill="${LILAC_MID}"/>` },
  'bg-marker': { label: { zh: '荧光笔划', en: 'Marker swash' }, front: () => `<rect width="128" height="128" fill="${PAPER}"/><path d="M-6 72L134 38V72L-6 106Z" fill="${AVATAR_MARKER}"/><path d="M12 16l8-8M21 16l8-8M30 16l8-8" stroke="${AVATAR_INK}" stroke-width="2.5" stroke-linecap="square"/>` },
  'bg-press': { label: { zh: '错位卡片', en: 'Offset card' }, front: () => `<rect width="128" height="128" fill="${LILAC_SOFT}"/><rect x="21" y="19" width="94" height="94" fill="${AVATAR_INK}"/><rect x="14" y="12" width="94" height="94" fill="${PAPER}" stroke="${AVATAR_INK}" stroke-width="2.5"/>` },
  'bg-blocks': { label: { zh: '几何夜色', en: 'Night blocks' }, front: () => `<rect width="128" height="128" fill="${AVATAR_INK}"/><path d="M8 36L23 9L38 36Z" fill="${AVATAR_MARKER}"/><rect x="96" y="10" width="20" height="20" fill="#AD7AEE" transform="rotate(12 106 20)"/><circle cx="14" cy="98" r="9" fill="${MINT}"/><path d="M128 72A14 14 0 0 0 128 100Z" fill="${CORAL}"/><path d="M106 48v9M101.5 52.5h9M20 58v7M16.5 61.5h7" stroke="${PAPER}" stroke-width="2.5"/>` },
  'bg-starfield': { label: { zh: '星空', en: 'Starfield' }, front: () => `<rect width="128" height="128" fill="${NIGHT}"/><circle cx="23" cy="24" r="11" fill="${AVATAR_MARKER}"/><circle cx="29" cy="19" r="9" fill="${NIGHT}"/><path d="${star(106, 20, 6)}${star(113, 50, 4)}${star(14, 62, 4)}${star(116, 90, 3)}${star(16, 94, 3)}" fill="${AVATAR_MARKER}"/><path d="M44 10h2v2h-2zM86 12h2v2h-2zM120 34h2v2h-2zM8 40h2v2h-2zM120 116h2v2h-2zM6 114h2v2h-2z" fill="${PAPER}" fill-opacity=".7"/>` },

  'bg-grid': { label: { zh: '方格纸', en: 'Graph paper' }, front: () => `<rect width="128" height="128" fill="${PAPER}"/><path d="${GRID}" stroke="#DCE0E8" stroke-width="1.2"/>` },
  'bg-polka': { label: { zh: '薄荷波点', en: 'Mint polka' }, front: () => `<rect width="128" height="128" fill="${MINT_SOFT}"/><path d="${POLKA}" fill="#BFEBD6"/>` },
  'bg-stripes': { label: { zh: '紫色斜纹', en: 'Lilac stripes' }, front: () => `<rect width="128" height="128" fill="${LILAC_SOFT}"/><path d="${STRIPES}" fill="${LILAC}"/>` },
  'bg-editor': { label: { zh: '编辑器', en: 'Editor' }, front: () => `<rect width="128" height="128" fill="#EEF0F4"/><rect x="9" y="9" width="110" height="110" fill="${PAPER}" stroke="${AVATAR_INK}" stroke-width="2.5"/><path d="M9 9H119V23H9Z" fill="${NOTE}" stroke="${AVATAR_INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M15 13.5h5v5h-5z" fill="${CORAL}"/><path d="M23 13.5h5v5h-5z" fill="${AVATAR_MARKER}"/><path d="M31 13.5h5v5h-5z" fill="${MINT}"/><path d="M15 31h14M15 39h8M15 47h12M15 55h6M15 63h13M15 71h9M104 33h9M100 41h13M106 49h7M102 57h11" stroke="${LILAC_MID}" stroke-width="3"/><path d="M15 31h5M15 47h4M104 33h4" stroke="${AVATAR_BRAND}" stroke-width="3"/>` },
  'bg-press-marker': { label: { zh: '荧光错位卡', en: 'Marker card' }, front: () => `<rect width="128" height="128" fill="${AVATAR_MARKER}"/><rect x="21" y="19" width="94" height="94" fill="${AVATAR_BRAND}"/><rect x="14" y="12" width="94" height="94" fill="${PAPER}" stroke="${AVATAR_INK}" stroke-width="2.5"/>` },
  'bg-terminal': { label: { zh: '终端', en: 'Terminal' }, front: () => `<rect width="128" height="128" fill="${AVATAR_INK}"/><path d="M12 14L19 19L12 24" ${pen(AVATAR_MARKER, 2.6, 'square')}/><path d="M23 22.5h9v2.6h-9z" fill="${MINT}"/><path d="M12 36h12M12 44h7M12 52h10M12 60h5M106 34h10M110 42h6M104 50h12M108 58h8M12 92h9M107 92h9" stroke="${MINT}" stroke-width="3" stroke-opacity=".75"/><path d="M12 68h9M104 66h12" stroke="#AD7AEE" stroke-width="3"/>` },
  'bg-sunrise': { label: { zh: '日出', en: 'Sunrise' }, front: () => `<rect width="128" height="128" fill="${AVATAR_BRAND}"/><path d="M64 108L-10 22V0H12ZM64 108L40 0H56ZM64 108L72 0H88ZM64 108L116 0H138V22Z" fill="${BRAND_500}"/><circle cx="64" cy="108" r="44" fill="${AVATAR_MARKER}" stroke="${AVATAR_INK}" stroke-width="3"/><path d="M8 116H120" stroke="${AVATAR_INK}" stroke-width="3"/>` },
  // 深海：深蓝底 + 4 条等距波纹线（线宽 2.5、波幅 3）。
  'bg-deep-sea': { label: { zh: '深海', en: 'Deep sea' }, front: () => `<rect width="128" height="128" fill="${NAVY}"/><path d="M-8 22q16-6 32 0t32 0t32 0t32 0t32 0M-8 48q16-6 32 0t32 0t32 0t32 0t32 0M-8 74q16-6 32 0t32 0t32 0t32 0t32 0M-8 100q16-6 32 0t32 0t32 0t32 0t32 0" fill="none" stroke="${SKY}" stroke-width="2.5"/>` },
  // 波普半调：米黄底 + 品牌紫半调网点（随 tint 变化）+ 错位浅紫圆底与中央纸白聚光圈。
  'bg-riso-halftone': {
    label: { zh: '波普半调', en: 'Riso halftone' },
    front: () => `<rect width="128" height="128" fill="${NOTE}"/><path d="${RISO_DOTS}" fill="${AVATAR_BRAND}" fill-opacity=".24"/><circle cx="67" cy="63" r="44" fill="#AD7AEE" fill-opacity=".4"/><circle cx="64" cy="60" r="44" fill="${PAPER}" stroke="${AVATAR_INK}" stroke-width="2"/>`,
  },
  // 霓虹地平线：复古合成器夜空扫描带 + 切片夕阳环（接入 tint 家族）+ 一点透视网格地板。
  'bg-synth-horizon': {
    label: { zh: '霓虹地平线', en: 'Synth horizon' },
    front: () => `<rect width="128" height="128" fill="${NIGHT}"/><path d="M0 10H128V13H0ZM0 22H128V25H0ZM0 34H128V37H0ZM0 46H128V49H0ZM0 58H128V61H0Z" fill="#4E11A1" fill-opacity=".45"/><circle cx="64" cy="58" r="41" fill="none" stroke="${BRAND_500}" stroke-width="2" stroke-dasharray="6 4"/><circle cx="64" cy="58" r="35" fill="${AVATAR_BRAND}" stroke="${AVATAR_INK}" stroke-width="2.5"/><circle cx="64" cy="58" r="26" fill="${AVATAR_MARKER}" fill-opacity=".9"/><path d="M27 66H101V69H27ZM27 73H101V77H27ZM27 80H101V85H27Z" fill="${NIGHT}"/><rect x="0" y="86" width="128" height="42" fill="${AVATAR_INK}"/><path d="M0 86H128" stroke="${AVATAR_MARKER}" stroke-width="2.5"/><path d="M31.5 86L-21 128M44.5 86L13 128M54.3 86L38.5 128M64 86V128M73.7 86L89.5 128M83.5 86L115 128M96.5 86L149 128M0 93H128M0 103H128M0 116H128" fill="none" stroke="${AVATAR_BRAND}" stroke-width="1.6"/>`,
  },
  // ── 脸型 ──
  'face-round': { label: { zh: '圆脸', en: 'Round' }, front: c => `<ellipse cx="64" cy="64" rx="27" ry="29" fill="${c.skin}" ${line(c)}/>` },
  'face-square': { label: { zh: '方脸', en: 'Square' }, front: c => `<rect x="37" y="35" width="54" height="58" rx="14" fill="${c.skin}" ${line(c)}/>` },
  'face-block': { label: { zh: '切角', en: 'Chamfer' }, front: c => `<path d="M49 35H79L91 47V81L79 93H49L37 81V47Z" fill="${c.skin}" ${line(c)}/>` },
  'face-shield': { label: { zh: '盾形', en: 'Shield' }, front: c => `<path d="M38 44L64 33L90 44V74L64 95L38 74Z" fill="${c.skin}" ${line(c)}/>` },

  'face-capsule': { label: { zh: '胶囊', en: 'Capsule' }, front: c => `<rect x="39" y="32" width="50" height="62" rx="25" fill="${c.skin}" ${line(c)}/>` },
  'face-wide': { label: { zh: '宽脸', en: 'Wide' }, front: c => `<rect x="34" y="38" width="60" height="54" rx="18" fill="${c.skin}" ${line(c)}/>` },
  // 蛋形脸：上窄下宽的竖向椭圆，最宽处落在可见脸部的下三分之一，下缘与脖颈连成一体。
  'face-egg': { label: { zh: '蛋形脸', en: 'Egg' }, front: c => `<ellipse cx="64" cy="70" rx="26" ry="30" fill="${c.skin}" ${line(c)}/>` },
  'face-jaw': { label: { zh: '方下巴', en: 'Jaw' }, front: c => `<path d="M43 35H85L92 78Q92 93 78 93H50Q36 93 36 78Z" fill="${c.skin}" ${line(c)}/>` },
  // 肉感圆鹅蛋脸：脸颊微鼓、横向略宽、额头饱满，下颌柔和收圆不尖。
  'face-plump': { label: { zh: '肉感鹅蛋脸', en: 'Plump' }, front: c => `<path d="M64 26C80 26 92 33 95 47C98 60 96 73 88 82C81 89 72 93 64 93C56 93 47 89 40 82C32 73 30 60 33 47C36 33 48 26 64 26Z" fill="${c.skin}" ${line(c)}/><ellipse cx="47" cy="71" rx="6.4" ry="4.2" fill="${c.cheek}" fill-opacity=".45"/><ellipse cx="81" cy="71" rx="6.4" ry="4.2" fill="${c.cheek}" fill-opacity=".45"/>` },
  // 精灵脸：太阳穴高度尖耳（避开帽檐与发际线）+ 收尖心形下颌 + 淡腮红。
  'face-elf': {
    label: { zh: '精灵脸', en: 'Elfin' },
    front: c => `<path d="M39 56L20 50C23 58 29 65 39 67ZM89 56L108 50C105 58 99 65 89 67Z" fill="${c.skin}" ${line(c)}/><path d="M24 53L36 60M104 53L92 60" ${pen(c.outline, 1.8)}/><path d="M64 32C81 32 91 41 91 57C91 74 79 88 64 94C49 88 37 74 37 57C37 41 47 32 64 32Z" fill="${c.skin}" ${line(c)}/><ellipse cx="47" cy="71" rx="5.2" ry="3.2" fill="${c.cheek}" fill-opacity=".45"/><ellipse cx="81" cy="71" rx="5.2" ry="3.2" fill="${c.cheek}" fill-opacity=".45"/>`,
  },
  // 机甲屏：复古 CRT 外壳 + 内嵌纯肤色屏幕（保证明暗配色下五官高对比度）+ 两侧耳栓与顶角铆钉。
  'face-bot': {
    label: { zh: '机甲屏', en: 'Retro bot' },
    front: c => `<rect x="29" y="54" width="8" height="18" rx="3" fill="${c.cheek}" ${line(c, 2.5)}/><rect x="91" y="54" width="8" height="18" rx="3" fill="${c.cheek}" ${line(c, 2.5)}/><rect x="34" y="33" width="60" height="60" rx="11" fill="${c.skin}" ${line(c)}/><rect x="35.5" y="34.5" width="57" height="57" rx="9.5" fill="${c.outline}" fill-opacity=".14"/><rect x="39" y="41" width="50" height="47" rx="7" fill="${c.skin}" ${line(c, 2.2)}/><circle cx="41" cy="37.5" r="1.4" fill="${c.outline}"/><circle cx="87" cy="37.5" r="1.4" fill="${c.outline}"/><path d="M43 49L47 45" fill="none" stroke="${PAPER}" stroke-width="2" stroke-linecap="round" stroke-opacity=".5"/>`,
  },
  // 猫猫脸：脸轮廓在脸颊两侧挑出毛簇，配宽底三角耳与猫鼻，靠「腮毛 + 耳朵 + 鼻」三件套读成猫；
  // 耳尖与毛簇都在圆形安全圈内（距中心 ≤52），压低头顶的发型与帽子也能露出耳朵。
  // 毛色不写死：skin 是毛色、cheek 是内耳色、feat 是鼻色，都跟着配色走。
  'face-cat': {
    label: { zh: '猫猫脸', en: 'Cat' },
    front: c => catFaceArt(c),
  },
  // 普通档的猫脸：造型与传说档的 face-cat 完全一致（同一段 catFaceArt），只是稀有度低一档，
  // 让占抽取量八成的 common 档也能抽到一只真正的猫。
  'face-cat-plain': {
    label: { zh: '普通猫猫脸', en: 'Plain cat face' },
    front: c => catFaceArt(c),
  },
  // ── 眼睛 ──
  'eyes-dot': { label: { zh: '豆豆眼', en: 'Dots' }, front: c => `<circle cx="52" cy="63" r="3.6" fill="${c.feat}"/><circle cx="76" cy="63" r="3.6" fill="${c.feat}"/>` },
  'eyes-happy': { label: { zh: '笑眼', en: 'Happy' }, front: c => `<ellipse cx="45" cy="73" rx="4.5" ry="2.6" fill="${c.cheek}"/><ellipse cx="83" cy="73" rx="4.5" ry="2.6" fill="${c.cheek}"/><path d="M47 65Q52 58 57 65M71 65Q76 58 81 65" ${pen(c.feat)}/>` },
  'eyes-square': { label: { zh: '方块眼', en: 'Pixel' }, front: c => `<rect x="48" y="59" width="8" height="8" fill="${c.feat}"/><rect x="72" y="59" width="8" height="8" fill="${c.feat}"/>` },
  'eyes-oval': { label: { zh: '椭圆眼', en: 'Oval' }, front: c => `<ellipse cx="52" cy="63" rx="3.2" ry="5.2" fill="${c.feat}"/><ellipse cx="76" cy="63" rx="3.2" ry="5.2" fill="${c.feat}"/>` },
  'eyes-wink': { label: { zh: '眨眼', en: 'Wink' }, front: c => `<circle cx="52" cy="63" r="3.6" fill="${c.feat}"/><path d="M80 59.5L72 63.5L80 67.5" ${pen(c.feat)}/>` },
  'eyes-star': { label: { zh: '星星眼', en: 'Starry' }, front: c => `<path d="${star(52, 63, 6.5)}${star(76, 63, 6.5)}" fill="${c.feat}"/>` },

  'eyes-sleepy': { label: { zh: '困困眼', en: 'Sleepy' }, front: c => `<path d="M47 62H57A5 5 0 0 1 47 62ZM71 62H81A5 5 0 0 1 71 62Z" fill="${c.feat}" stroke="${c.feat}" stroke-width="2" stroke-linejoin="round"/>` },
  'eyes-big': { label: { zh: '圆圆大眼', en: 'Big' }, front: c => `<circle cx="52" cy="63" r="6.5" fill="${PAPER}" stroke="${c.feat}" stroke-width="2.5"/><circle cx="76" cy="63" r="6.5" fill="${PAPER}" stroke="${c.feat}" stroke-width="2.5"/><circle cx="53.5" cy="64" r="3" fill="${AVATAR_INK}"/><circle cx="77.5" cy="64" r="3" fill="${AVATAR_INK}"/>` },
  // 大而圆的深棕眼：眼白露在虹膜两侧，上方一道粗睫毛弧，虹膜里留一枚小高光。
  'eyes-round-brown': {
    label: { zh: '圆棕大眼', en: 'Round brown' },
    front: c => `<ellipse cx="48" cy="63" rx="9" ry="9.2" fill="${PAPER}" stroke="${c.feat}" stroke-width="1.8"/><circle cx="48" cy="63.8" r="7.4" fill="${BROWN_DARK}"/><circle cx="48" cy="64" r="3.7" fill="${AVATAR_INK}"/><circle cx="44.4" cy="59.4" r="2.7" fill="${PAPER}"/><circle cx="51.8" cy="68" r="1.2" fill="${PAPER}" fill-opacity=".8"/><path d="M38.8 59C40 55 43.6 53 48 53C52.4 53 56 55 57.2 59C53.4 57.2 50.6 56.2 48 56.2C45.4 56.2 42.6 57.2 38.8 59Z" fill="${c.feat}"/><path d="M39.6 58L35.6 54.8" ${pen(c.feat, 2.6)}/><ellipse cx="80" cy="63" rx="9" ry="9.2" fill="${PAPER}" stroke="${c.feat}" stroke-width="1.8"/><circle cx="80" cy="63.8" r="7.4" fill="${BROWN_DARK}"/><circle cx="80" cy="64" r="3.7" fill="${AVATAR_INK}"/><circle cx="76.4" cy="59.4" r="2.7" fill="${PAPER}"/><circle cx="83.8" cy="68" r="1.2" fill="${PAPER}" fill-opacity=".8"/><path d="M89.2 59C88 55 84.4 53 80 53C75.6 53 72 55 70.8 59C74.6 57.2 77.4 56.2 80 56.2C82.6 56.2 85.4 57.2 89.2 59Z" fill="${c.feat}"/><path d="M88.4 58L92.4 54.8" ${pen(c.feat, 2.6)}/>`,
  },
  'eyes-line': { label: { zh: '一字眼', en: 'Lines' }, front: c => `<path d="M47 63H57M71 63H81" ${pen(c.feat, 3.4)}/>` },
  'eyes-cross': { label: { zh: '叉叉眼', en: 'Crossed' }, front: c => `<path d="M48 59L56 67M56 59L48 67M72 59L80 67M80 59L72 67" ${pen(c.feat, 3)}/>` },
  // 偏移点瞳：直径只有 3.6，中心明显偏外侧（靠脸颊），没有高光也没有眼白。
  'eyes-offset-dot': { label: { zh: '偏移点瞳', en: 'Offset dots' }, front: c => `<circle cx="44.5" cy="63" r="1.8" fill="${c.feat}"/><circle cx="83.5" cy="63" r="1.8" fill="${c.feat}"/>` },
  'eyes-heart': { label: { zh: '爱心眼', en: 'Hearts' }, front: c => `<path d="M52 69L46 63A3.4 3.4 0 0 1 52 58.6A3.4 3.4 0 0 1 58 63ZM76 69L70 63A3.4 3.4 0 0 1 76 58.6A3.4 3.4 0 0 1 82 63Z" fill="#FF5C7A" stroke="${c.outline}" stroke-width="1.8" stroke-linejoin="round"/>` },
  // 兽瞳：白色眼白 + 金色虹膜 + 竖瞳 + 白高光；金虹膜与竖瞳是整个眼睛部件的识别点。
  'eyes-beast': { label: { zh: '兽瞳', en: 'Beast eyes' }, front: c => `<ellipse cx="52" cy="63" rx="6" ry="7.6" fill="${PAPER}" stroke="${c.feat}" stroke-width="2.5"/><ellipse cx="76" cy="63" rx="6" ry="7.6" fill="${PAPER}" stroke="${c.feat}" stroke-width="2.5"/><ellipse cx="52" cy="63" rx="4.2" ry="5.6" fill="${AVATAR_MARKER}"/><ellipse cx="76" cy="63" rx="4.2" ry="5.6" fill="${AVATAR_MARKER}"/><rect x="50.5" y="57.6" width="3" height="10.8" rx="1.5" fill="${AVATAR_INK}"/><rect x="74.5" y="57.6" width="3" height="10.8" rx="1.5" fill="${AVATAR_INK}"/><circle cx="49.8" cy="60.4" r="1.3" fill="${PAPER}"/><circle cx="73.8" cy="60.4" r="1.3" fill="${PAPER}"/>` },
  // 蚊香眼：白底描边圆片 + 1.25 圈墨线螺旋，深浅皮肤与 40px 小尺寸下都清晰。
  'eyes-spiral': {
    label: { zh: '蚊香眼', en: 'Hypno spirals' },
    front: c => {
      const one = (cx: number) =>
        `<circle cx="${cx}" cy="63" r="6.8" fill="${PAPER}" ${line(c, 2.2)}/>`
        + `<path d="M${cx} 63C${cx + 2} 63 ${cx + 2} 60 ${cx - 0.5} 60C${cx - 3.8} 60 ${cx - 3.8} 66.5 ${cx + 0.5} 66.5C${cx + 4.8} 66.5 ${cx + 5.2} 61.5 ${cx + 4.2} 58.5" ${pen(AVATAR_INK, 2.2)}/>`;
      return one(52) + one(76);
    },
  },
  // 战术目镜：暗夜切角镜框 + 左眼可随 tint 变色的瞄准环 + 右眼薄荷遥测条与星标。
  'eyes-hud': {
    label: { zh: '战术目镜', en: 'Cyber reticle' },
    front: c =>
      `<path d="M46.5 56.5H57.5L60 59V67L57.5 69.5H46.5L44 67V59Z" fill="${NIGHT}" ${line(c, 2.2)}/>`
      + `<circle cx="52" cy="63" r="4.2" fill="none" stroke="${AVATAR_BRAND}" stroke-width="1.8"/>`
      + `<circle cx="52" cy="63" r="1.7" fill="${AVATAR_MARKER}"/>`
      + `<path d="M52 57.5V59.5M52 66.5V68.5M46.5 63H48.5M55.5 63H57.5" ${pen(PAPER, 1.4, 'square')}/>`
      + `<path d="M70.5 56.5H81.5L84 59V67L81.5 69.5H70.5L68 67V59Z" fill="${NIGHT}" ${line(c, 2.2)}/>`
      + `<path d="M71.5 60H75.5M71.5 63H74.5M71.5 66H76" ${pen(MINT, 1.8, 'square')}/>`
      + `<path d="${star(79, 63, 3.8)}" fill="${AVATAR_MARKER}"/>`,
  },
  // 星芒醒目：浓密上睫 + 深瞳双阶虹膜月牙（支持 tint）+ 中心荧光四角星高光。
  'eyes-glint': {
    label: { zh: '星芒醒目', en: 'Starlight glint' },
    front: c => {
      const one = (cx: number) =>
        `<ellipse cx="${cx}" cy="63" rx="6.8" ry="7.6" fill="${PAPER}" ${line(c, 2.2)}/>`
        + `<ellipse cx="${cx}" cy="63.5" rx="4.8" ry="5.6" fill="${NIGHT}"/>`
        + `<path d="M${cx - 4.2} 64.5A4.4 4.4 0 0 0 ${cx + 4.2} 64.5A5.2 3.2 0 0 1 ${cx - 4.2} 64.5Z" fill="${AVATAR_BRAND}"/>`
        + `<path d="M${cx - 2.8} 66.2A3.4 3.4 0 0 0 ${cx + 2.8} 66.2A4 2.2 0 0 1 ${cx - 2.8} 66.2Z" fill="#AD7AEE"/>`
        + `<path d="${star(cx, 63, 4.3)}" fill="${AVATAR_MARKER}"/>`
        + `<circle cx="${cx - 2.4}" cy="60.2" r="1.4" fill="${PAPER}"/>`
        + `<path d="M${cx - 7.5} 61C${cx - 5.5} 54.5 ${cx + 5.5} 54.5 ${cx + 7.5} 61" ${pen(c.outline, 3)}/>`;
      return one(52) + one(76);
    },
  },
  // 猫瞳：杏仁形眼白 + 竖瞳 + 品种瞳色（狸花黄绿 / 蓝猫黄铜 / 布偶蓝 / 暹罗宝石蓝 / 三花金黄）。
  // 重点色 overlay 也画在这一层（眼睛之后）：这一层被 allow 绑死在同一个品种配色上，
  // 所以「品种配色 ↔ 品种花纹 ↔ 品种瞳色」永远成套出现；overlay 在同层里挖洞露出眼睛。
  'eyes-cat-tabby': { label: { zh: '狸花眼', en: 'Tabby eyes' }, front: c => catEyeBreed(c, CAT_EYE_YELLOW, `<path d="${TABBY_FOREHEAD}" ${pen(c.hair, 2.7)}/>`) },
  'eyes-cat-blue': { label: { zh: '蓝猫眼', en: 'Blue cat eyes' }, front: c => catEyeBreed(c, CAT_EYE_AMBER) },
  'eyes-cat-ragdoll': { label: { zh: '布偶眼', en: 'Ragdoll eyes' }, front: c => catEyeBreed(c, CAT_EYE_BLUE, ragdollMask(c)) },
  'eyes-cat-siamese': { label: { zh: '暹罗眼', en: 'Siamese eyes' }, front: c => catEyeBreed(c, CAT_EYE_SAPPHIRE, siameseMask()) },
  'eyes-cat-calico': { label: { zh: '三花眼', en: 'Calico eyes' }, front: c => catEyeBreed(c, CAT_EYE_GOLD, calicoMask()) },
  // ── 眉毛 ──
  'brows-none': { label: { zh: '无眉', en: 'None' } },
  'brows-flat': { label: { zh: '一字眉', en: 'Flat' }, front: c => `<path d="M46 52H57M71 52H82" ${pen(c.feat, 3, 'square')}/>` },
  'brows-arch': { label: { zh: '弯眉', en: 'Arched' }, front: c => `<path d="M46 53Q51.5 48 57 53M71 53Q76.5 48 82 53" ${pen(c.feat)}/>` },
  'brows-angry': { label: { zh: '认真眉', en: 'Focused' }, front: c => `<path d="M46 48.5L57 52.5M71 52.5L82 48.5" ${pen(c.feat, 3.4)}/>` },
  'brows-thick': { label: { zh: '粗眉', en: 'Bold' }, front: c => `<rect x="45" y="48" width="13" height="5" fill="${c.feat}"/><rect x="70" y="48" width="13" height="5" fill="${c.feat}"/>` },

  'brows-dots': { label: { zh: '点点眉', en: 'Dots' }, front: c => `<rect x="49" y="48" width="5" height="5" fill="${c.feat}"/><rect x="74" y="48" width="5" height="5" fill="${c.feat}"/>` },
  'brows-raised': { label: { zh: '挑眉', en: 'Raised' }, front: c => `<path d="M46 52.5H57M71 50Q76.5 43 82 48" ${pen(c.feat, 3)}/>` },
  // 创可贴眉：左眉挑弧 + 右眉斜贴珊瑚色创可贴。
  'brows-bandaid': {
    label: { zh: '创可贴眉', en: 'Bandaid brow' },
    front: c =>
      `<path d="M46 52Q51.5 47.5 57 51.5" ${pen(c.feat, 3.2)}/>`
      + `<g transform="rotate(-15 76 49.5)">`
      + `<rect x="67.5" y="45.5" width="17" height="8" rx="3.5" fill="${CORAL}" ${line(c, 2.2)}/>`
      + `<rect x="72.5" y="46" width="7" height="7" fill="${NOTE}" stroke="${c.outline}" stroke-width="1.6"/>`
      + `</g>`,
  },
  // 闪电眉：宽腰荧光黄 Z 形漫画闪电。
  'brows-bolt': {
    label: { zh: '闪电眉', en: 'Bolt brows' },
    front: c =>
      `<path d="M42 48L52.5 43.5L50.8 47.5L58.5 49.5L48.5 54L50.2 50ZM86 48L75.5 43.5L77.2 47.5L69.5 49.5L79.5 54L77.8 50Z" fill="${AVATAR_MARKER}" ${line(c, 2.2)}/>`,
  },
  // 燃魂眉：对称双叉火焰眉（外焰支持 tint，内焰荧光黄 + 眉梢星火）。
  'brows-flame': {
    label: { zh: '燃魂眉', en: 'Blaze brows' },
    front: c => {
      const half =
        `<path d="M58 51.5C55 48.5 51 45 45.5 41.5C47 44 46.5 45.5 44.5 46C43 44.8 41.5 44.2 39.5 44.5C42.5 47.5 43.5 50 42 52.5C47.5 51 53 52 58 53Z" fill="${AVATAR_BRAND}" ${line(c, 2.2)}/>`
        + `<path d="M55.5 51.5C52.5 49 49.5 46.8 46.5 45.2C47.2 47.2 46 48.2 44 48C45.5 49.8 46 51 45.5 51.8C49 51 52.5 51.5 55.5 51.5Z" fill="${AVATAR_MARKER}"/>`
        + `<path d="${star(39, 41, 2.5)}" fill="${AVATAR_MARKER}"/>`;
      return `${half}<g transform="translate(128 0) scale(-1 1)">${half}</g>`;
    },
  },
  // ── 嘴 ──
  'mouth-smile': { label: { zh: '微笑', en: 'Smile' }, front: c => `<path d="M56 78Q64 85 72 78" ${pen(c.feat)}/>` },
  'mouth-flat': { label: { zh: '平静', en: 'Calm' }, front: c => `<path d="M58 80H70" ${pen(c.feat)}/>` },
  'mouth-o': { label: { zh: '惊讶', en: 'Oh' }, front: c => `<ellipse cx="64" cy="80" rx="3.6" ry="4.2" fill="${c.feat}"/>` },
  'mouth-grin': { label: { zh: '大笑', en: 'Grin' }, front: c => `<path d="M54 76H74Q74 87 64 87Q54 87 54 76Z" fill="${c.feat}"/><rect x="57" y="76" width="14" height="3.5" fill="${PAPER}"/>` },
  // 猫猫嘴（传说）：ω 形嘴加粗到 3.6px，两角各一颗须根点，小尺寸下也不糊。
  'mouth-cat': { label: { zh: '猫猫嘴', en: 'Cat' }, front: c => `<path d="M55 78Q59.5 83 64 78Q68.5 83 73 78" ${pen(c.feat, 3.6)}/><circle cx="54" cy="77" r="1.5" fill="${c.feat}"/><circle cx="74" cy="77" r="1.5" fill="${c.feat}"/>` },
  // 喵嘴（普通档）：ω 形嘴，比传说档的猫猫嘴细一点，让普通档也能读出猫。
  'mouth-meow': { label: { zh: '喵嘴', en: 'Meow' }, front: c => `<path d="M55 78Q59.5 83 64 78Q68.5 83 73 78" ${pen(c.feat, 3.1)}/>` },
  'mouth-tongue': { label: { zh: '吐舌', en: 'Tongue' }, front: c => `<path d="M60 81V84.5Q60 89 64.5 89Q69 89 69 84.5V81" fill="${CORAL}" stroke="${c.outline}" stroke-width="2.5" stroke-linejoin="round"/><path d="M55 77Q64 86 73 77" ${pen(c.feat)}/>` },

  'mouth-whistle': { label: { zh: '吹口哨', en: 'Whistle' }, front: c => `<circle cx="66" cy="80" r="3" fill="none" stroke="${c.feat}" stroke-width="2.6"/>` },
  'mouth-smirk': { label: { zh: '坏笑', en: 'Smirk' }, front: c => `<path d="M57 80Q66 82.5 72 76" ${pen(c.feat)}/>` },
  'mouth-teeth': { label: { zh: '龇牙', en: 'Teeth' }, front: c => `<rect x="54" y="75.5" width="20" height="10" rx="2" fill="${PAPER}" stroke="${c.feat}" stroke-width="2.5"/><path d="M54 80.5H74M60.7 75.5V85.5M67.3 75.5V85.5" stroke="${c.feat}" stroke-width="1.6"/>` },
  'mouth-mustache': { label: { zh: '八字胡', en: 'Mustache' }, front: c => `<path d="M51 78Q57 70 64 74.5Q71 70 77 78Q70 76 64 78Q58 76 51 78Z" fill="${c.hair}" ${line(c, 2)}/><path d="M60 83Q64 85.5 68 83" ${pen(c.feat, 2.6)}/>` },
  'mouth-goldtooth': { label: { zh: '金牙', en: 'Gold tooth' }, front: c => `<path d="M54 76H74Q74 87 64 87Q54 87 54 76Z" fill="${c.feat}"/><rect x="57" y="76" width="14" height="3.5" fill="${PAPER}"/><rect x="65.5" y="76" width="4" height="4.5" fill="${GOLD}" stroke="${AVATAR_INK}" stroke-width="1"/>` },
  // 小虎牙：墨色口腔 + 一对白尖牙 + 珊瑚舌尖，全配色高对比。
  'mouth-fangs': {
    label: { zh: '小虎牙', en: 'Vampire fangs' },
    front: c =>
      `<path d="M54 77H74C74 84.5 69.5 87 64 87C58.5 87 54 84.5 54 77Z" fill="${AVATAR_INK}" ${line(c, 2.2)}/>`
      + `<path d="M59 85.5Q64 81.5 69 85.5Q64 87 59 85.5Z" fill="${CORAL}"/>`
      + `<path d="M56.8 77.2H61.2L59 83.2ZM66.8 77.2H71.2L69 83.2Z" fill="${PAPER}"/>`
      + `<path d="M52.5 76.5Q54 77 55 77.5M75.5 76.5Q74 77 73 77.5" ${pen(c.feat, 2.4)}/>`,
  },
  // 泡泡糖：嘟嘴吹出带高光弧的珊瑚色大泡泡。
  'mouth-bubblegum': {
    label: { zh: '泡泡糖', en: 'Bubblegum' },
    front: c =>
      `<path d="M57.5 78.2Q61.5 79.2 59.5 80.5Q61.5 81.8 57.5 82.8" ${pen(c.feat, 2.5)}/>`
      + `<circle cx="68.5" cy="81" r="7.8" fill="${CORAL}" ${line(c, 2.5)}/>`
      + `<path d="M67 76A4.8 4.8 0 0 1 73.1 79.8" ${pen(PAPER, 2.1)}/>`
      + `<circle cx="73.4" cy="82.4" r="1.1" fill="${PAPER}"/>`,
  },
  // ── 发型 ──
  'hair-none': { label: { zh: '光头', en: 'Bald' } },
  'hair-crop': { label: { zh: '寸头', en: 'Crop' }, front: c => `<path d="M35 58V50C35 36 47 28 64 28C81 28 93 36 93 50V58H87L85 46H43L41 58Z" fill="${c.hair}" ${line(c)}/>` },
  'hair-bob': { label: { zh: '齐刘海', en: 'Bob' }, back: c => `<path d="M30 90V52C30 34 45 25 64 25C83 25 98 34 98 52V90Z" fill="${c.hair}" ${line(c)}/>`, front: c => `<path d="M34 52C34 35 47 27 64 27C81 27 94 35 94 52Z" fill="${c.hair}" ${line(c)}/>` },
  'hair-swoop': { label: { zh: '侧分', en: 'Swoop' }, front: c => `<path d="M35 58C33 38 46 27 64 27C82 27 94 37 93 52C78 52 64 47 55 38C51 47 44 54 35 58Z" fill="${c.hair}" ${line(c)}/>` },
  'hair-bun': { label: { zh: '丸子头', en: 'Bun' }, back: c => `<circle cx="64" cy="24" r="11" fill="${c.hair}" ${line(c)}/>`, front: c => `<path d="M36 54C36 37 48 30 64 30C80 30 92 37 92 54C84 46 74 43 64 43C54 43 44 46 36 54Z" fill="${c.hair}" ${line(c)}/><rect x="57" y="30" width="14" height="4.5" fill="${AVATAR_MARKER}" ${line(c, 2)}/>` },
  'hair-spiky': { label: { zh: '刺猬头', en: 'Spiky' }, front: c => `<path d="M35 56V45L28 34L41 35L42 21L53 29L62 14L71 28L83 19L85 34L99 32L93 45V56L87 47H41Z" fill="${c.hair}" ${line(c)}/>` },
  'hair-afro': { label: { zh: '爆炸头', en: 'Afro' }, back: c => `<path d="${AFRO}" fill="${c.hair}" ${line(c)}/>`, front: c => `<path d="M38 52C40 40 50 34 64 34C78 34 88 40 90 52C80 45 72 43 64 43C56 43 48 45 38 52Z" fill="${c.hair}" ${line(c)}/>` },

  'hair-long': { label: { zh: '长直发', en: 'Long' }, back: c => `<path d="M30 106V54C30 34 45 25 64 25C83 25 98 34 98 54V106Z" fill="${c.hair}" ${line(c)}/>`, front: c => `<path d="M34 62C34 38 46 27 64 27C82 27 94 38 94 62C90 50 81 42 67 40L64 35L61 40C47 42 38 50 34 62Z" fill="${c.hair}" ${line(c)}/>` },
  'hair-curls': { label: { zh: '卷刘海', en: 'Curls' }, front: c => `<path d="M35 52C35 36 47 28 64 28C81 28 93 36 93 52${curlEdge(93, 35, 52, 6)}Z" fill="${c.hair}" ${line(c)}/>` },
  'hair-ponytail': { label: { zh: '马尾', en: 'Ponytail' }, back: c => `<path d="M89 44C110 46 114 70 104 98C100 84 96 70 88 58Z" fill="${c.hair}" ${line(c)}/>`, front: c => `<path d="M36 54C36 37 48 30 64 30C80 30 92 37 92 54C84 46 74 43 64 43C54 43 44 46 36 54Z" fill="${c.hair}" ${line(c)}/><rect x="88" y="42" width="7" height="8" fill="${AVATAR_MARKER}" ${line(c, 2)}/>` },
  'hair-twintails': { label: { zh: '双马尾', en: 'Twintails' }, back: c => `<path d="M38 46C20 50 16 72 24 94C30 80 34 68 40 58ZM90 46C108 50 112 72 104 94C98 80 94 68 88 58Z" fill="${c.hair}" ${line(c)}/>`, front: c => `<path d="M34 52C34 35 47 27 64 27C81 27 94 35 94 52Z" fill="${c.hair}" ${line(c)}/><rect x="30" y="43" width="8" height="8" fill="${AVATAR_MARKER}" ${line(c, 2)}/><rect x="90" y="43" width="8" height="8" fill="${AVATAR_MARKER}" ${line(c, 2)}/>` },
  'hair-mohawk': { label: { zh: '莫西干', en: 'Mohawk' }, front: c => `<path d="M55 46V24L58 13L64 7L70 13L73 24V46Z" fill="${c.hair}" ${line(c)}/>` },
  // 深棕齐下巴短波波头：后层是包住头侧的整片发量；前层是偏分刘海（分缝在头顶偏右）、
  // 左侧一大片盖过脸颊垂到下巴的发绺、右侧头发别到耳后，不再单独画耳朵（耳朵融进发型轮廓）。
  'hair-bob-brown': {
    label: { zh: '深棕波波头', en: 'Brown bob' },
    back: c => `<path d="M31 86C29 58 33 35 48 25C58 19 73 19 85 26C98 35 101 58 99 86C91 80 37 80 31 86Z" fill="${c.hair}" ${line(c)}/>`,
    front: c => `<path d="M41 93C31 87 26 70 29 54C31 33 46 22 63 21C77 20 90 27 95 40C98 48 98 56 95 63C92 51 90 42 86 36C82 30 76 26 70 25C61 31 51 40 45 49C40 60 39 79 41 93Z" fill="${c.hair}" ${line(c)}/><path d="M46 30C56 24 72 22 84 27" fill="none" stroke="${PAPER}" stroke-width="5" stroke-linecap="round" stroke-opacity=".2"/><path d="M35 55C33 66 33 76 35 85" fill="none" stroke="${PAPER}" stroke-width="3" stroke-linecap="round" stroke-opacity=".12"/><path d="M70 26C63 30 57 34 52 39" fill="none" stroke="${c.outline}" stroke-width="1.6" stroke-linecap="round" stroke-opacity=".28"/>`,
  },
  // 蓬蓬云朵发：棉花糖般的连绵积云发团，右上方悬浮一朵小云。
  'hair-cloud': {
    label: { zh: '蓬蓬云朵发', en: 'Cloud hair' },
    back: c => `<path d="M32 54C25 50 24 38 34 32C34 22 46 16 56 18C61 12 71 12 76 18C86 16 96 24 94 34C104 40 102 52 94 56C96 70 88 84 84 86L44 86C40 84 32 70 34 54Z" fill="${c.hair}" ${line(c)}/>`,
    front: c => `<path d="M34 50C36 42 46 42 48 48C51 38 64 38 66 48C69 40 82 40 84 48C88 44 94 48 94 54C82 50 46 50 34 54Z" fill="${c.hair}" ${line(c)}/><path d="M82 14C80 11 83 8 86 8C88 6 92 6 94 8C97 8 99 11 98 14C100 15 99 18 97 19C95 20 83 20 82 19C80 18 80 15 82 14Z" fill="${PAPER}" stroke="${c.outline}" stroke-width="2" stroke-linejoin="round"/>`,
  },
  // 狼尾：后层三片层叠发尾（右侧镜像，保证对称）+ 右发尾挑染；前层厚刘海带斜切口 + 左刘海挑染 + 呆毛。
  'hair-wolf': {
    label: { zh: '狼尾挑染', en: 'Wolf cut' },
    back: c => `${wolfLocks(c)}<g transform="translate(128 0) scale(-1 1)">${wolfLocks(c)}</g><path d="M92 76C94 84 95 90 93 97L88 96C90 89 89 84 87 77Z" fill="${AVATAR_MARKER}" ${line(c, 2)}/>`,
    front: c => `<path d="M34 54C34 34 47 26 64 26C81 26 94 34 94 54L85 47L78 53L66 46L57 53L47 47Z" fill="${c.hair}" ${line(c)}/><path d="M48 27L53 30L45 46L41 43Z" fill="${AVATAR_MARKER}" ${line(c, 2)}/><path d="M62 30C58 25 54.5 21 56 14C59.5 12 63 15 62 20C61.4 23.5 64.5 27 66 30Z" fill="${c.hair}" ${line(c)}/>`,
  },
  // 双丸子头：后层对称高丸子配螺旋发纹，前层中分八字刘海 + 斜绑品牌紫发圈（支持幸运色 tint）。
  'hair-space-buns': {
    label: { zh: '双丸子头', en: 'Space buns' },
    back: c => `<circle cx="39" cy="29" r="10" fill="${c.hair}" ${line(c)}/><circle cx="89" cy="29" r="10" fill="${c.hair}" ${line(c)}/><path d="M35.5 27.5C36.5 24 41.5 24 42.5 28C42.5 31 39 32.5 37 31" ${pen(c.outline, 1.8)}/><path d="M92.5 27.5C91.5 24 86.5 24 85.5 28C85.5 31 89 32.5 91 31" ${pen(c.outline, 1.8)}/>`,
    front: c => `<path d="M35 54C35 37 47 29 64 29C81 29 93 37 93 54C83 48 72 44 64 38C56 44 45 48 35 54Z" fill="${c.hair}" ${line(c)}/><rect x="38" y="33" width="12" height="5" rx="2.5" transform="rotate(-36 44 35.5)" fill="${AVATAR_BRAND}" ${line(c, 2)}/><rect x="78" y="33" width="12" height="5" rx="2.5" transform="rotate(36 84 35.5)" fill="${AVATAR_BRAND}" ${line(c, 2)}/>`,
  },
  // 公主切：后层微张长直发，前层齐刘海 + 垂颊直角切发 + 品牌紫一字发夹。
  'hair-hime': {
    label: { zh: '公主切', en: 'Hime cut' },
    back: c => `<path d="M27 106L30 52C30 34 45 25 64 25C83 25 98 34 98 52L101 106Z" fill="${c.hair}" ${line(c)}/>`,
    front: c => `<path d="M31 86V50C31 34 45 27 64 27C83 27 97 34 97 50V86H88V45H40V86Z" fill="${c.hair}" ${line(c)}/><path d="M43 38H85" fill="none" stroke="${PAPER}" stroke-width="3" stroke-linecap="round" stroke-opacity=".18"/><rect x="33" y="50" width="6" height="3.2" rx="1" fill="${AVATAR_BRAND}" ${line(c, 1.8)}/><rect x="89" y="50" width="6" height="3.2" rx="1" fill="${AVATAR_BRAND}" ${line(c, 1.8)}/>`,
  },
  // 双麻花辫：后层四节编织辫配蝴蝶结，前层中分弧形刘海与编发纹。
  'hair-braids': {
    label: { zh: '双麻花辫', en: 'Twin braids' },
    back: c => `<path d="M32 60C32 37 45 26 64 26C83 26 96 37 96 60Z" fill="${c.hair}" ${line(c)}/>${braidLinks(c)}<g transform="translate(128 0) scale(-1 1)">${braidLinks(c)}</g>`,
    front: c => `<path d="M34 52C34 35 46 27 64 27C82 27 94 35 94 52C85 45 73 43 64 38C55 43 43 45 34 52Z" fill="${c.hair}" ${line(c)}/><path d="M64 28V38M46 33C49 37 53 38 56 35M82 33C79 37 75 38 72 35" ${pen(c.outline, 2)}/>`,
  },
  // 闪电呆毛（传说）：后层后掠利落鬓角尖梢，前层不对称锯齿刘海 + 双色可染色挑染 + 荧光黄闪电呆毛。
  'hair-lightning': {
    label: { zh: '闪电呆毛', en: 'Lightning cut' },
    back: c => `<path d="M34 44C26 52 22 68 23 82L18 76C22 86 28 91 34 89L39 74Z" fill="${c.hair}" ${line(c)}/><path d="M94 44C102 52 106 68 105 82L110 76C106 86 100 91 94 89L89 74Z" fill="${c.hair}" ${line(c)}/><path d="M33 56C33 35 46 26 64 26C82 26 95 35 95 56Z" fill="${c.hair}" ${line(c)}/>`,
    front: c => `<path d="M33 56C33 35 46 26 64 26C82 26 95 35 95 54L87 46L81 52L70 43L61 52L51 44L41 53Z" fill="${c.hair}" ${line(c)}/><path d="M47 28L55 31L46 49L40 46Z" fill="${AVATAR_BRAND}" ${line(c, 2)}/><path d="M48 31L52 32.5L46 45L43 44Z" fill="${BRAND_500}"/><path d="M61 28L57 18L64 18L61 10L74 16L66 17L70 28Z" fill="${AVATAR_MARKER}" ${line(c, 2.4)}/>`,
  },
  // ── 猫猫品种毛冠（普通档）：只盖住猫头顶，品种花纹画在前额 ──
  // 冠底色跟着配色走（skin 是毛色），花纹用配色的花纹色（hair），
  // 所以毛冠永远和脸是同一个毛色；品种之间的差别在花纹形状上。
  // 毛冠是猫脸的配件，只能配猫脸：帽檐类配件会压住猫耳，同样不与毛冠同框。
  'hair-cat-tabby': {
    label: { zh: '狸花虎斑冠', en: 'Tabby crown' },
    // topOnly：只描冠的上缘弧线。冠底色和脸同色时，把发际线整条描出来会变成「戴头箍」。
    // 毛冠本身是同色毛，额头上的虎斑纹画在眼睛那一层（与其它品种的重点色同层），冠不带也有。
    front: c => catCrown(c, c.skin, '', true),
  },
  // 蓝猫：通体一色的蓝灰毛，冠只是把头顶分出一条发际线，没有花纹。
  'hair-cat-blue': {
    label: { zh: '蓝猫冠', en: 'Blue cat crown' },
    front: c => catCrown(c, c.skin, '', true),
  },
  // 布偶：毛冠本身是奶白（同毛色），品种特征改由眼睛那一层的深色眼罩 + 白 V 承担。
  'hair-cat-ragdoll': {
    label: { zh: '布偶冠', en: 'Ragdoll crown' },
    front: c => catCrown(c, c.skin, '', true),
  },
  // 暹罗：额前重点色下缘自然淡出，不留「头盔」硬边。
  'hair-cat-siamese': {
    label: { zh: '暹罗冠', en: 'Siamese crown' },
    front: c => catCrownSoft(c, c.hair),
  },
  // 三花：冠的左半边是橘色，右半边是黑，中间留白。
  'hair-cat-calico': {
    label: { zh: '三花冠', en: 'Calico crown' },
    front: c => catCrown(c, c.skin, `<path d="${CAT_CALICO_ORANGE_CROWN}" fill="${c.hair}"/><path d="${CAT_CALICO_BLACK_CROWN}" fill="${CAT_CALICO_BLACK}"/>`, true),
  },
  // ── 配饰 ──
  'acc-none': { label: { zh: '无', en: 'None' } },
  'acc-glasses': { label: { zh: '方框眼镜', en: 'Glasses' }, front: c => `<g ${pen(c.feat)}><rect x="42" y="56" width="19" height="14" rx="2"/><rect x="67" y="56" width="19" height="14" rx="2"/><path d="M61 61H67M42 60H37M86 60H91"/></g>` },
  'acc-beanie': { label: { zh: '毛线帽', en: 'Beanie' }, front: c => `<circle cx="64" cy="17" r="6" fill="${AVATAR_MARKER}" ${line(c)}/><path d="M33 50C33 30 46 19 64 19C82 19 95 30 95 50Z" fill="${AVATAR_MARKER}" ${line(c)}/><rect x="30" y="44" width="68" height="11" rx="2" fill="${AVATAR_MARKER}" ${line(c)}/><path d="M40 47.5v4M48 47.5v4M56 47.5v4M64 47.5v4M72 47.5v4M80 47.5v4M88 47.5v4" ${pen(c.outline, 2)}/>` },
  'acc-pin': { label: { zh: '会员徽章', en: 'Member pin' }, front: () => `<rect x="38" y="110" width="13" height="13" fill="${PAPER}" stroke="${AVATAR_INK}" stroke-width="2.5"/><path d="M44.5 112.5L48 116.5L44.5 120.5L41 116.5Z" fill="${AVATAR_BRAND}"/>` },
  'acc-cap': { label: { zh: '棒球帽', en: 'Cap' }, front: c => `<path d="M35 47C35 30 48 22 64 22C80 22 93 30 93 47Z" fill="${AVATAR_BRAND}" ${line(c)}/><rect x="58" y="31" width="12" height="8" fill="${AVATAR_MARKER}" ${line(c, 2)}/><path d="M33 47H95C95 53 88 56 80 56H48C40 56 33 53 33 47Z" fill="#4E11A1" ${line(c)}/>` },
  'acc-headphones': { label: { zh: '耳机', en: 'Headphones' }, front: c => `<path d="M33 62V52C33 32 46 22 64 22C82 22 95 32 95 52V62" ${pen(c.outline, 5)}/><rect x="27" y="54" width="12" height="22" rx="3" fill="${AVATAR_BRAND}" ${line(c)}/><rect x="89" y="54" width="12" height="22" rx="3" fill="${AVATAR_BRAND}" ${line(c)}/>` },
  'acc-shades': { label: { zh: '墨镜', en: 'Shades' }, front: c => `<path d="M37 57H91V61C91 69 85 73 79 73C73 73 68 69 67 63H61C60 69 55 73 49 73C43 73 37 69 37 61Z" fill="${AVATAR_INK}" ${line(c, 2)}/><path d="M43 68L49 60M47.5 68L51.5 62.5M73 68L79 60" stroke="${AVATAR_MARKER}" stroke-width="2.5" stroke-linecap="square"/>` },
  // 金边墨镜（传说）：黑镜片外再套一圈金边（先画 7px 金线、再压 3px 墨线，只露金环），每片镜面一颗四角星反光。
  'acc-shades-gold': { label: { zh: '金边墨镜', en: 'Gold shades' }, front: c => `<path d="M37 57H91V61C91 69 85 73 79 73C73 73 68 69 67 63H61C60 69 55 73 49 73C43 73 37 69 37 61Z" fill="${AVATAR_INK}" stroke="${GOLD}" stroke-width="7" stroke-linejoin="round"/><path d="M37 57H91V61C91 69 85 73 79 73C73 73 68 69 67 63H61C60 69 55 73 49 73C43 73 37 69 37 61Z" fill="${AVATAR_INK}" stroke="${AVATAR_INK}" stroke-width="3" stroke-linejoin="round"/><path d="${star(48, 64, 5)}${star(80, 64, 5)}" fill="${AVATAR_MARKER}"/>` },

  'acc-round-glasses': { label: { zh: '圆框眼镜', en: 'Round glasses' }, front: c => `<g ${pen(c.feat)}><circle cx="52" cy="63" r="8.5"/><circle cx="76" cy="63" r="8.5"/><path d="M60.5 62Q64 59.5 67.5 62M43.5 61H37M84.5 61H91"/></g>` },
  'acc-earring': { label: { zh: '耳环', en: 'Hoops' }, front: () => `<g fill="none"><circle cx="37.5" cy="77" r="3.6" stroke="${AVATAR_INK}" stroke-width="4.6"/><circle cx="37.5" cy="77" r="3.6" stroke="${AVATAR_MARKER}" stroke-width="2.2"/><circle cx="90.5" cy="77" r="3.6" stroke="${AVATAR_INK}" stroke-width="4.6"/><circle cx="90.5" cy="77" r="3.6" stroke="${AVATAR_MARKER}" stroke-width="2.2"/></g>` },
  'acc-pencil': { label: { zh: '耳后铅笔', en: 'Pencil' }, front: () => `<g transform="rotate(-38 98 44)" stroke="${AVATAR_INK}" stroke-width="2" stroke-linejoin="round"><path d="M84 40.5H110V47.5H84Z" fill="${AVATAR_MARKER}"/><path d="M110 40.5L117 44L110 47.5Z" fill="${NOTE}"/><path d="M84 40.5H89V47.5H84Z" fill="${CORAL}"/></g>` },
  'acc-bucket': { label: { zh: '渔夫帽', en: 'Bucket hat' }, front: c => `<path d="M38 44C38 29 50 22 64 22C78 22 90 29 90 44Z" fill="${MINT}" ${line(c)}/><path d="M27 54L37 42H91L101 54Z" fill="${MINT}" ${line(c)}/><path d="M38.5 40.5H89.5" stroke="${AVATAR_BRAND}" stroke-width="4"/>` },
  'acc-lanyard': { label: { zh: '会员挂绳', en: 'Member lanyard' }, front: () => `<path d="M55 101L60 108M73 101L68 108" ${pen(AVATAR_BRAND, 3)}/><rect x="55" y="107" width="18" height="14" fill="${PAPER}" stroke="${AVATAR_INK}" stroke-width="2"/><path d="M55 107H73V111H55Z" fill="${AVATAR_BRAND}"/><path d="M59 115h10M59 118h6" stroke="${AVATAR_INK}" stroke-width="1.5"/>` },
  'acc-monocle': { label: { zh: '单片眼镜', en: 'Monocle' }, front: () => `<circle cx="76" cy="63" r="9" fill="none" stroke="${AVATAR_INK}" stroke-width="5"/><circle cx="76" cy="63" r="9" fill="none" stroke="${GOLD}" stroke-width="2.4"/><path d="M84 68Q93 84 87 100" fill="none" stroke="${AVATAR_INK}" stroke-width="1.6" stroke-dasharray="2.5 2"/>` },
  'acc-vr': { label: { zh: 'VR 眼镜', en: 'VR headset' }, front: c => `<path d="M33 63H95" stroke="${c.outline}" stroke-width="4"/><rect x="38" y="52" width="52" height="22" rx="5" fill="${AVATAR_BRAND}" ${line(c)}/><rect x="44" y="58" width="40" height="6" fill="${AVATAR_MARKER}"/>` },
  'acc-pin-gold': { label: { zh: '金色会员徽章', en: 'Gold member pin' }, front: () => `<rect x="36" y="107" width="16" height="16" fill="${GOLD}" stroke="${AVATAR_INK}" stroke-width="2.5"/><path d="${star(44, 115, 5.5)}" fill="${AVATAR_INK}"/>` },
  'acc-bell': { label: { zh: '铃铛项圈', en: 'Bell collar' }, front: c => `<rect x="50" y="90.5" width="28" height="7" fill="${AVATAR_BRAND}" ${line(c)}/><circle cx="64" cy="104.5" r="5.5" fill="${GOLD}" ${line(c)}/><path d="M64 100.5V108.5M61 104.5H67" ${pen(c.outline, 2)}/><path d="${star(48, 104, 3)}${star(80, 104, 3)}" fill="${AVATAR_MARKER}"/>` },
  // 歪贝雷帽：椭圆帽体整体倾斜约 12°，下缘压一道窄帽带。
  'acc-beret': { label: { zh: '歪贝雷帽', en: 'Beret' }, front: c => `<g transform="rotate(12 62 29)"><ellipse cx="62" cy="29" rx="27" ry="19" fill="${c.shirt}" ${line(c)}/><path d="M42 37C49 43 75 43 82 37L80 41C72 46 52 46 44 41Z" fill="${c.hair}" ${line(c, 2)}/></g>` },
  // 小蝴蝶结：两个三角 + 中点结，落在胸前 x∈[36,92]、y≤122 的安全范围内。
  'acc-bowtie': { label: { zh: '小蝴蝶结', en: 'Bow tie' }, front: c => `<path d="M61 112L50 106V118Z" fill="${c.cheek}" ${line(c, 2.5)}/><path d="M67 112L78 106V118Z" fill="${c.cheek}" ${line(c, 2.5)}/><rect x="59.5" y="107.5" width="9" height="9" rx="2.5" fill="${c.feat}" ${line(c, 2.5)}/>` },
  // 大红围巾：先画右侧垂下来的宽飘带与末端流苏，再画绕颈一圈的厚脖圈（cowl）压在上面，
  // 于是飘带的根部被脖圈盖住、看着像从脖圈下边穿出来；脖圈本体是颈侧两三层横向褶皱撑起的大色块。
  'acc-scarf-red': {
    label: { zh: '红围巾', en: 'Red scarf' },
    front: () => `${fringeStrip(10, 68, 96, 120, 7.4, SCARF_RED_DARK, 3)}${fringeStrip(10, 68, 96, 120, 7.4, SCARF_RED, 1.8)}<path d="M56 90C70 90 82 94 88 100C95 107 100 114 101 120L64 120C64 109 59 99 56 90Z" fill="${SCARF_RED}" ${inkLine(2.5)}/><path d="M76 99C86 106 94 113 96 119" fill="none" stroke="${SCARF_RED_DARK}" stroke-width="2" stroke-linecap="round" stroke-opacity=".38"/><path d="M32 98C33 91 40 86 50 86C58 86 58 91 64 91.5C70 91 70 86 78 86C85 86 92 90 93 96C94 102 88 106 76 108C60 110 44 109 35 105C31 102 30 100 32 98Z" fill="${SCARF_RED}" ${inkLine(2.5)}/><path d="M75 112C83 109 89 105 93 100" fill="none" stroke="${SCARF_RED_DARK}" stroke-width="5" stroke-linecap="round" stroke-opacity=".28"/><path d="M36 93C48 99 80 99 92 93C91 97 80 103 64 103C48 103 37 97 36 93Z" fill="${SCARF_RED_DARK}" fill-opacity=".4"/><path d="M37 101C49 107 79 107 91 101C90 105 79 110 64 110C49 110 38 105 37 101Z" fill="${SCARF_RED_DARK}" fill-opacity=".4"/><path d="M38 90C47 86 81 86 89 90" fill="none" stroke="${PAPER}" stroke-width="3" stroke-linecap="round" stroke-opacity=".16"/>`,
  },
  // 赛博双球耳麦：面部两侧悬浮的机械发光双球与连接杆。
  'acc-cyber-globes': {
    label: { zh: '赛博双球耳麦', en: 'Cyber globes' },
    front: c => `<path d="M28 64H38M100 64H90" fill="none" stroke="${c.outline}" stroke-width="4.5" stroke-linecap="round"/><path d="M28 64H37M100 64H91" fill="none" stroke="${AVATAR_BRAND}" stroke-width="2.4" stroke-linecap="round"/><circle cx="28" cy="64" r="8.5" fill="${AVATAR_BRAND}" stroke="${c.outline}" stroke-width="2.8"/><circle cx="100" cy="64" r="8.5" fill="${AVATAR_BRAND}" stroke="${c.outline}" stroke-width="2.8"/><circle cx="28" cy="64" r="5" fill="${NIGHT}" stroke="${AVATAR_MARKER}" stroke-width="1.8"/><circle cx="100" cy="64" r="5" fill="${NIGHT}" stroke="${AVATAR_MARKER}" stroke-width="1.8"/><circle cx="28" cy="64" r="2.5" fill="${GOLD}"/><circle cx="100" cy="64" r="2.5" fill="${GOLD}"/><path d="M23 60C24 57 28 56.5 31 58M95 60C96 57 100 56.5 103 58" fill="none" stroke="${PAPER}" stroke-width="1.8" stroke-linecap="round"/>`,
  },
  // 创可贴：右颊斜贴的卡通创可贴，避开眼镜与嘴巴。
  'acc-bandaid': {
    label: { zh: '创可贴', en: 'Bandaid' },
    front: c => `<g transform="rotate(-18 81 75)"><rect x="74" y="71.6" width="14" height="6.8" rx="3" fill="${PAPER}" ${line(c, 2.2)}/><rect x="78.5" y="72" width="5" height="6" fill="${CORAL}" stroke="${c.outline}" stroke-width="1.5"/><path d="M76.2 74h.1M76.2 76h.1M85.8 74h.1M85.8 76h.1" ${pen(c.outline, 1.4)}/></g>`,
  },
  // 头顶小鸭：趴在头顶的荧光黄小鸭，仅搭配有平顺发顶的发型避免悬空。
  'acc-duckling': {
    label: { zh: '头顶小鸭', en: 'Head duckling' },
    front: c => `<path d="M55 29C51 29 49 25 51 21C52 19 55 19 56 20C57 15 61 13 65 13C70 13 73 16 73 21C73 26 70 29 65 29Z" fill="${AVATAR_MARKER}" ${line(c, 2.5)}/><path d="M72 17L78 18.5L72 20.5Z" fill="${CORAL}" ${line(c, 2)}/><path d="M56 23C58 26 63 26 64 23" ${pen(c.outline, 2)}/><circle cx="68" cy="17.5" r="1.4" fill="${AVATAR_INK}"/><path d="M58 29.5H61M64 29.5H67" ${pen(CORAL, 2.4)}/>`,
  },
  // 赛博护目镜：三层可染色紫调镜片（#750EE4/#914BF0/#AD7AEE）配荧光黄 HUD 准星与斜切高光。
  'acc-visor': {
    label: { zh: '赛博护目镜', en: 'Cyber visor' },
    front: c => `<rect x="33" y="58.5" width="6" height="7.5" rx="1.5" fill="${NIGHT}" ${line(c, 2.2)}/><rect x="89" y="58.5" width="6" height="7.5" rx="1.5" fill="${NIGHT}" ${line(c, 2.2)}/><path d="M37 56H91L88 67L72 68L64 64L56 68L40 67Z" fill="${AVATAR_BRAND}" ${line(c, 2.5)}/><path d="M40 58H88L87 60.5H41Z" fill="#AD7AEE"/><path d="M42 63.5H56L54.5 66H43Z" fill="${BRAND_500}"/><path d="M45 65.5L51 58.5M49.5 65.5L54 60" stroke="${PAPER}" stroke-width="2" stroke-linecap="round"/><path d="M77 60.5H83V64.5" ${pen(AVATAR_MARKER, 1.8, 'square')}/><circle cx="75" cy="62.5" r="1.3" fill="${AVATAR_MARKER}"/>`,
  },
  // 复古相机（传说）：胸前安全区 [36,92]×[98,122] 内的旁轴相机挂件，含品牌紫家族可染色挂绳与镜头镀膜。
  'acc-camera': {
    label: { zh: '复古相机', en: 'Vintage camera' },
    front: () => `<path d="M51 98V105M77 98V105" ${pen(AVATAR_BRAND, 3, 'square')}/><rect x="50" y="100.5" width="5" height="3" rx="1" fill="${CORAL}" ${inkLine(1.8)}/><rect x="46" y="103" width="36" height="19" rx="3" fill="${AVATAR_BRAND}" ${inkLine(2.4)}/><path d="M46 106C46 104.3 47.3 103 49 103H79C80.7 103 82 104.3 82 106V108.5H46Z" fill="${PAPER}" ${inkLine(2.4)}/><rect x="51" y="104.5" width="5" height="3" fill="${AVATAR_INK}"/><rect x="72" y="104.5" width="5" height="3" fill="${AVATAR_MARKER}" stroke="${AVATAR_INK}" stroke-width="1.2"/><rect x="74" y="109.5" width="6.5" height="11" rx="1.2" fill="#4E11A1"/><circle cx="63" cy="114.5" r="6.8" fill="${PAPER}" ${inkLine(2.2)}/><circle cx="63" cy="114.5" r="4.6" fill="${AVATAR_INK}"/><circle cx="63" cy="114.5" r="2.6" fill="#AD7AEE"/><circle cx="61.5" cy="113" r="1.1" fill="${PAPER}"/>`,
  },
  // ── 特效 ──
  'fx-none': { label: { zh: '无', en: 'None' } },
  // 气泡：三颗大小不一的空心圆沿右上→左下的弧线排布，最大径 8。
  'fx-bubble': { label: { zh: '气泡', en: 'Bubbles' }, front: () => `<circle cx="93" cy="15" r="4" fill="${PAPER}" stroke="${AVATAR_INK}" stroke-width="2.5"/><circle cx="86" cy="22" r="3" fill="${PAPER}" stroke="${AVATAR_INK}" stroke-width="2.5"/><circle cx="80" cy="30" r="2" fill="${PAPER}" stroke="${AVATAR_INK}" stroke-width="2.5"/>` },
  // 爱心：实体心形，两段圆弧 + 顶部 90° 尖角。
  'fx-heart-shape': { label: { zh: '爱心', en: 'Heart' }, front: () => `<path d="M103 48C97 43 91 37 91 31C91 26 94 23 97.5 24L103 29.5L108.5 24C112 23 115 26 115 31C115 37 109 43 103 48Z" fill="${CORAL}" stroke="${AVATAR_INK}" stroke-width="2.5" stroke-linejoin="round"/>` },
  'fx-sparkle': { label: { zh: '闪闪', en: 'Sparkle' }, front: () => `<path d="${star(103, 24, 9)}${star(114, 43, 5)}${star(22, 30, 5)}" fill="${AVATAR_MARKER}" stroke="${AVATAR_INK}" stroke-width="2" stroke-linejoin="round"/>` },
  'fx-code': { label: { zh: '代码气泡', en: 'Code bubble' }, front: () => `<path d="M84 12H118V33H99L93 39V33H84Z" fill="${PAPER}" stroke="${AVATAR_INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M95 18.5L91 22.5L95 26.5M107 18.5L111 22.5L107 26.5M103 17.5L99 27.5" ${pen(AVATAR_BRAND, 2.5, 'square')}/>` },
  'fx-orbit': { label: { zh: '轨道', en: 'Orbit' }, back: () => `<ellipse cx="64" cy="66" rx="52" ry="13" transform="rotate(-12 64 66)" ${pen(AVATAR_BRAND, 3.5)}/>`, front: () => `<g transform="rotate(-12 64 66)"><path d="M12 66A52 13 0 0 0 116 66" ${pen(AVATAR_BRAND, 3.5)}/><circle cx="109.6" cy="72.2" r="5.5" fill="${AVATAR_MARKER}" stroke="${AVATAR_INK}" stroke-width="2"/></g>` },
  'fx-halo': { label: { zh: '荧光笔光环', en: 'Marker halo' }, front: () => `<ellipse cx="64" cy="16" rx="23" ry="6.5" fill="none" stroke="${AVATAR_INK}" stroke-width="8.5"/><ellipse cx="64" cy="16" rx="23" ry="6.5" fill="none" stroke="${AVATAR_MARKER}" stroke-width="5"/>` },
  'fx-hello': { label: { zh: '打招呼', en: 'Hello' }, front: () => `<path d="M84 12H118V33H99L93 39V33H84Z" fill="${AVATAR_MARKER}" stroke="${AVATAR_INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M93 17V28M93 22.5H101M101 17V28M108 21.5V28" ${pen(AVATAR_INK, 2.6, 'square')}/><rect x="106.7" y="16" width="2.6" height="2.6" fill="${AVATAR_INK}"/>` },
  'fx-steam': { label: { zh: '热咖啡', en: 'Coffee' }, front: () => `<path d="M101 99q-3-4 0-8t0-8M109 99q-3-4 0-8t0-8" ${pen(AVATAR_INK, 2)}/><path d="M116 108h4v8h-4" ${pen(AVATAR_INK, 2.5, 'square')}/><rect x="96" y="103" width="20" height="18" fill="${PAPER}" stroke="${AVATAR_INK}" stroke-width="2.5"/><path d="M96 108H116V112H96Z" fill="${AVATAR_BRAND}"/>` },
  'fx-underline': { label: { zh: '荧光笔划线', en: 'Marker line' }, back: () => `<path d="M-4 98L132 88V104L-4 114Z" fill="${AVATAR_MARKER}"/>` },
  'fx-music': {
    label: { zh: '律动音符', en: 'Music' },
    front: () => `<ellipse cx="24" cy="38" rx="4.8" ry="3.6" transform="rotate(-25 24 38)" fill="${AVATAR_BRAND}" stroke="${AVATAR_INK}" stroke-width="2.5"/><path d="M27.5 36V18C31.5 20 34.5 24 32.5 29" fill="none" stroke="${AVATAR_INK}" stroke-width="2.6" stroke-linecap="round"/><circle cx="17" cy="23" r="2.2" fill="${AVATAR_BRAND}" stroke="${AVATAR_INK}" stroke-width="1.8"/><ellipse cx="91" cy="39" rx="4.8" ry="3.6" transform="rotate(-25 91 39)" fill="${AVATAR_BRAND}" stroke="${AVATAR_INK}" stroke-width="2.5"/><ellipse cx="104" cy="33" rx="4.8" ry="3.6" transform="rotate(-25 104 33)" fill="${AVATAR_BRAND}" stroke="${AVATAR_INK}" stroke-width="2.5"/><path d="M94.5 37V20M107.5 31V14" stroke="${AVATAR_INK}" stroke-width="2.6" stroke-linecap="round"/><path d="M93.5 20L108.5 14M93.5 25.5L108.5 19.5" stroke="${AVATAR_INK}" stroke-width="3.2" stroke-linecap="round"/><path d="M14 29C12 33 12 37 14 41M113 25C115.5 28 115.5 32 113 35M85 24L87 22M86 28L88 26" ${pen(AVATAR_INK, 2)}/>`,
  },
  'fx-bulb': { label: { zh: '灵光一闪', en: 'Idea' }, front: () => `<path d="M104 8V4M92 13L89 10M116 13L119 10M90 25H86M118 25H122" ${pen(AVATAR_INK, 2.2, 'square')}/><circle cx="104" cy="25" r="9" fill="${AVATAR_MARKER}" stroke="${AVATAR_INK}" stroke-width="2.5"/><path d="M100 25l2 3 2-3 2 3 2-3" ${pen(AVATAR_INK, 1.6)}/><rect x="99.5" y="33" width="9" height="6" fill="${PAPER}" stroke="${AVATAR_INK}" stroke-width="2"/>` },
  'fx-keyboard': { label: { zh: '键盘', en: 'Keyboard' }, front: () => `<rect x="16" y="105" width="96" height="21" fill="#2B2E38" stroke="${AVATAR_INK}" stroke-width="2.5"/><path d="${KEYS}" fill="${PAPER}" fill-opacity=".85"/><rect x="40" y="121" width="48" height="2.5" fill="${AVATAR_MARKER}"/>` },
  'fx-rainbow': { label: { zh: '彩虹光环', en: 'Rainbow halo' }, front: () => `<ellipse cx="64" cy="16" rx="24" ry="7" fill="none" stroke="${AVATAR_INK}" stroke-width="12"/><ellipse cx="64" cy="16" rx="24" ry="7" fill="none" stroke="${MINT}" stroke-width="9"/><ellipse cx="64" cy="16" rx="24" ry="7" fill="none" stroke="${AVATAR_MARKER}" stroke-width="6"/><ellipse cx="64" cy="16" rx="24" ry="7" fill="none" stroke="${AVATAR_BRAND}" stroke-width="2.6"/>` },
  'fx-crown': { label: { zh: '皇冠', en: 'Crown' }, front: () => `<path d="M45 37L43 15L54 25L64 10L74 25L85 15L83 37Z" fill="${GOLD}" stroke="${AVATAR_INK}" stroke-width="3" stroke-linejoin="round"/><circle cx="64" cy="29" r="3.4" fill="${AVATAR_BRAND}"/><rect x="50" y="29" width="4" height="4" fill="${PAPER}"/><rect x="74" y="29" width="4" height="4" fill="${PAPER}"/>` },
  'fx-manga-speed': {
    label: { zh: '漫画速度线', en: 'Speedlines' },
    back: () => SPEED_LINES,
  },
  'fx-raincloud': {
    label: { zh: '小乌云', en: 'Raincloud' },
    back: () => `<path d="M41 28V96M87 28V96" fill="none" stroke="${BRAND_500}" stroke-width="2.4" stroke-dasharray="4 5" stroke-linecap="round" stroke-opacity=".65"/>`,
    front: () => `<path d="M47 23C43 23 41 19 44 16C44 12 49 10 53 12C56 8 63 8 66 12C70 9 76 11 77 15C81 15 84 19 81 23Z" fill="${SKY}" stroke="${AVATAR_INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M46 21C54 22.5 72 22.5 80 21" fill="none" stroke="#AD7AEE" stroke-width="2.5" stroke-linecap="round"/><path d="M51 26V35M63 26V35M75 26V35" fill="none" stroke="${AVATAR_INK}" stroke-width="4.2" stroke-dasharray="3 3.5" stroke-linecap="round"/><path d="M51 26V35M63 26V35M75 26V35" fill="none" stroke="${SKY}" stroke-width="2" stroke-dasharray="3 3.5" stroke-linecap="round"/>`,
  },
  'fx-retro-popup': {
    label: { zh: '复古弹窗', en: 'Retro popup' },
    front: () => `<rect x="76.5" y="25.5" width="25" height="16" fill="${AVATAR_INK}"/><rect x="74" y="23" width="25" height="16" fill="${PAPER}" stroke="${AVATAR_INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M74 23H99V28.5H74Z" fill="${AVATAR_BRAND}" stroke="${AVATAR_INK}" stroke-width="2" stroke-linejoin="round"/><path d="M94 24.7L96.6 27.3M96.6 24.7L94 27.3" fill="none" stroke="${PAPER}" stroke-width="1.4" stroke-linecap="round"/><rect x="77.5" y="31.5" width="18" height="4" fill="#AD7AEE" fill-opacity=".35"/><path d="M78.5 33.5H94.5" fill="none" stroke="${AVATAR_BRAND}" stroke-width="2.2" stroke-dasharray="3 2" stroke-linecap="butt"/><path d="M93 34L93 45L96.2 42L98.5 46.5L100.5 45.5L98.2 41L102 40.5Z" fill="${AVATAR_MARKER}" stroke="${AVATAR_INK}" stroke-width="1.8" stroke-linejoin="round"/>`,
  },
  'fx-paper-plane': {
    label: { zh: '纸飞机', en: 'Paper plane' },
    back: () => `<path d="M98 92C112 78 110 52 96 40C78 24 44 24 28 42C14 58 16 80 32 94" fill="none" stroke="${AVATAR_INK}" stroke-width="5" stroke-dasharray="5 4.5" stroke-linecap="round"/><path d="M98 92C112 78 110 52 96 40C78 24 44 24 28 42C14 58 16 80 32 94" fill="none" stroke="${BRAND_500}" stroke-width="2.6" stroke-dasharray="5 4.5" stroke-linecap="round"/>`,
    front: () => `<path d="M32 94C52 108 82 106 96 86C106 72 102 50 86 33" fill="none" stroke="${AVATAR_INK}" stroke-width="5" stroke-dasharray="5 4.5" stroke-linecap="round"/><path d="M32 94C52 108 82 106 96 86C106 72 102 50 86 33" fill="none" stroke="${BRAND_500}" stroke-width="2.6" stroke-dasharray="5 4.5" stroke-linecap="round"/><path d="M79 30L99 22L88 33Z" fill="${PAPER}" stroke="${AVATAR_INK}" stroke-width="2" stroke-linejoin="round"/><path d="M84 31L99 22L92 38Z" fill="#AD7AEE" stroke="${AVATAR_INK}" stroke-width="2" stroke-linejoin="round"/><path d="M84 31L88 33L90 36Z" fill="${AVATAR_BRAND}"/>`,
  },
  'fx-confetti': {
    label: { zh: '彩纸喷射', en: 'Confetti burst' },
    back: () => `<path d="M13 102L21 94L24 104Z" fill="#AD7AEE" fill-opacity=".4"/><path d="M115 102L107 94L104 104Z" fill="${AVATAR_MARKER}" fill-opacity=".45"/>`,
    front: () => `${confettiBurst()}<g transform="translate(128 0) scale(-1 1)">${confettiBurst()}</g><path d="M94 46L101 50L93 53Z" fill="${AVATAR_MARKER}" stroke="${AVATAR_INK}" stroke-width="1.8" stroke-linejoin="round"/>`,
  },
  'fx-vinyl-aura': {
    label: { zh: '黑胶光环', en: 'Vinyl aura' },
    back: () => `<circle cx="64" cy="60" r="51" fill="none" stroke="${BRAND_500}" stroke-width="3"/><path fill-rule="evenodd" d="M64 10A50 50 0 1 0 64 110A50 50 0 1 0 64 10ZM64 46A14 14 0 1 1 64 74A14 14 0 1 1 64 46Z" fill="${NIGHT}" stroke="${AVATAR_INK}" stroke-width="2.5"/><circle cx="64" cy="60" r="44" fill="none" stroke="#AD7AEE" stroke-width="1.5" stroke-opacity=".55" stroke-dasharray="18 8 42 10" stroke-linecap="butt"/><circle cx="64" cy="60" r="38" fill="none" stroke="${PAPER}" stroke-width="1.4" stroke-opacity=".35" stroke-dasharray="26 14" stroke-linecap="butt"/><circle cx="64" cy="60" r="32" fill="none" stroke="${BRAND_500}" stroke-width="1.8" stroke-opacity=".6" stroke-dasharray="14 22" stroke-linecap="butt"/><path d="M75 40.9L88 18.4A48 48 0 0 1 104.7 34.6L82.7 48.3A22 22 0 0 0 75 40.9ZM53 79.1L40 101.6A48 48 0 0 1 23.3 85.4L45.3 71.7A22 22 0 0 0 53 79.1Z" fill="${PAPER}" fill-opacity=".14"/><circle cx="64" cy="60" r="24" fill="${AVATAR_BRAND}" stroke="${AVATAR_MARKER}" stroke-width="2"/><path d="M98 26L104 44L101 53" fill="none" stroke="${AVATAR_INK}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M98 26L104 44L101 53" fill="none" stroke="${PAPER}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="98" cy="26" r="4.5" fill="${GOLD}" stroke="${AVATAR_INK}" stroke-width="2"/><rect x="98" y="50.5" width="5" height="6" rx="1" transform="rotate(16 100.5 53.5)" fill="${AVATAR_MARKER}" stroke="${AVATAR_INK}" stroke-width="1.6"/>`,
    front: () => `<path d="M20 34A51 51 0 0 1 32 21M108 86A51 51 0 0 1 96 99" fill="none" stroke="${AVATAR_INK}" stroke-width="5" stroke-linecap="round"/><path d="M20 34A51 51 0 0 1 32 21M108 86A51 51 0 0 1 96 99" fill="none" stroke="${AVATAR_MARKER}" stroke-width="2.6" stroke-linecap="round"/><path d="${star(26, 25, 4.5)}" fill="${AVATAR_MARKER}" stroke="${AVATAR_INK}" stroke-width="1.6" stroke-linejoin="round"/>`,
  },
};

/** 部件中文/英文名，配色与其他部件统一查询。 */
export function avatarPartLabel(id: string, locale: string) {
  const entry = Object.hasOwn(AVATAR_PALETTES, id) ? AVATAR_PALETTES[id] : Object.hasOwn(AVATAR_PART_ART, id) ? AVATAR_PART_ART[id] : null;
  return entry ? (locale === 'en' ? entry.label.en : entry.label.zh) : id;
}

/** 槽位名。 */
export const AVATAR_SLOT_LABELS: Record<AvatarSlot, { zh: string; en: string }> = {
  bg: { zh: '背景', en: 'Background' },
  palette: { zh: '配色', en: 'Colors' },
  face: { zh: '脸型', en: 'Face' },
  eyes: { zh: '眼睛', en: 'Eyes' },
  brows: { zh: '眉毛', en: 'Brows' },
  mouth: { zh: '嘴巴', en: 'Mouth' },
  hair: { zh: '发型', en: 'Hair' },
  accessory: { zh: '配饰', en: 'Accessory' },
  effect: { zh: '特效', en: 'Effect' },
};
