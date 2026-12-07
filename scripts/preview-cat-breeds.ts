// 猫猫品种对照页：
//   preview/cat-breeds-parts.html —— 每个品种一行三件（face + eyes + mouth 同排），260px 方形，
//                                  浅肤与深肤各一套，用来检查单个部件在深浅底色上的可读性。
//   preview/cat-breeds-face.html —— 300px 放大脸特写（裁到头部），用来肉眼确认品种特征长在脸上。
//   preview/cat-breeds.html      —— 整只猫（方形 + 圆形）对照。
//   preview/cat-breeds-zoom.html —— 整只猫 260px 放大对照。
// 用法：node scripts/preview-cat-breeds.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { AVATAR_PALETTES, AVATAR_PART_ART, avatarPart, avatarPartLabel, renderAvatar, type AvatarColors } from '@akairos/avatar-gacha';

// 品种清单：所有品种共用同一张猫脸（face-cat-plain），差别在毛色（palette）、品种花纹（overlay）、瞳色（eyes）。
const BREEDS = [
  { zh: '狸花猫', en: 'Tabby', palette: 'pal-cat-tabby', face: 'face-cat-plain', hair: 'hair-cat-tabby', eyes: 'eyes-cat-tabby', mouth: 'mouth-meow', note: '棕底 + 额头三道顶端分叉的虎斑纹，黄绿竖瞳' },
  { zh: '蓝猫', en: 'Blue', palette: 'pal-cat-blue', face: 'face-cat-plain', hair: 'hair-cat-blue', eyes: 'eyes-cat-blue', mouth: 'mouth-meow', note: '偏蓝的蓝灰毛，通体一色不加花纹，亮黄铜竖瞳' },
  { zh: '布偶猫', en: 'Ragdoll', palette: 'pal-cat-ragdoll', face: 'face-cat-plain', hair: 'hair-cat-ragdoll', eyes: 'eyes-cat-ragdoll', mouth: 'mouth-meow', note: '奶白底 + 绕眼一圈的深色眼罩 + 中间一道白 V，蓝瞳' },
  { zh: '暹罗猫', en: 'Siamese', palette: 'pal-cat-siamese', face: 'face-cat-plain', hair: 'hair-cat-siamese', eyes: 'eyes-cat-siamese', mouth: 'mouth-meow', note: '淡奶油底 + 鼻梁最深、往两侧与耳根渐淡的深色面罩，宝石蓝竖瞳' },
  { zh: '三花猫', en: 'Calico', palette: 'pal-cat-calico', face: 'face-cat-plain', hair: 'hair-cat-calico', eyes: 'eyes-cat-calico', mouth: 'mouth-meow', note: '白底 + 左半脸一大块橘斑（含左眼）+ 右耳到右颊一小块黑斑，金黄竖瞳' },
];

// 深肤版本：同一品种的深色毛，用来检查部件在深底色上是否还看得清（只在预览里用，不进部件库）。
const DEEP: Record<string, Partial<AvatarColors>> = {
  'pal-cat-tabby': { skin: '#6E4A22', cheek: '#A46B63', feat: '#8E5A52', hair: '#33200E' },
  'pal-cat-blue': { skin: '#4E5D6E', cheek: '#8C7072', feat: '#3B444D', hair: '#333C46' },
  'pal-cat-ragdoll': { skin: '#D8C8B4', cheek: '#B98C86', feat: '#8E666C', hair: '#4A3222' },
  'pal-cat-siamese': { skin: '#B79A78', cheek: '#5E414A', feat: '#6B4549', hair: '#3A271D' },
  'pal-cat-calico': { skin: '#D9D2C6', cheek: '#8A5F5F', feat: '#2A2427', hair: '#A96628' },
};

// ── 编号校验：引用了不存在的编号就直接报错退出，绝不静默回退到默认部件 ──
const errors: string[] = [];

function checkPart(id: string, slot: string, where: string) {
  const meta = avatarPart(id);
  if (!meta) {
    errors.push(`${where}：部件编号不存在 → ${id}`);
    return;
  }
  if (meta.slot !== slot) errors.push(`${where}：${id} 的槽位是 ${meta.slot}，期望 ${slot}`);
  if (!AVATAR_PART_ART[id]) errors.push(`${where}：${id} 没有绘制内容（AVATAR_PART_ART 里缺这一件）`);
}

function checkPalette(id: string, where: string) {
  const meta = avatarPart(id);
  if (!meta) {
    errors.push(`${where}：配色编号不存在 → ${id}`);
    return;
  }
  if (meta.slot !== 'palette') errors.push(`${where}：${id} 的槽位是 ${meta.slot}，期望 palette`);
  if (!Object.hasOwn(AVATAR_PALETTES, id)) errors.push(`${where}：配色 ${id} 不在 AVATAR_PALETTES 里`);
}

for (const breed of BREEDS) {
  const where = `品种 ${breed.zh}`;
  checkPalette(breed.palette, where);
  checkPart(breed.face, 'face', where);
  checkPart(breed.hair, 'hair', where);
  checkPart(breed.eyes, 'eyes', where);
  checkPart(breed.mouth, 'mouth', where);
}
if (errors.length) {
  console.error('预览脚本编号校验失败：');
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

function colorsOf(paletteId: string, deep = false): AvatarColors {
  const base = AVATAR_PALETTES[paletteId]!;
  return deep ? { ...base, ...(DEEP[paletteId] || {}) } : base;
}

/** 单个部件的独立渲染：只画这一件，套在 128×128 的画布里。 */
function partSvg(id: string, colors: AvatarColors, size: number, title: string) {
  const art = AVATAR_PART_ART[id];
  const body = art?.front?.(colors) || art?.back?.(colors) || '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="${size}" height="${size}" role="img"><title>${title}</title>${body}</svg>`;
}

/** 整只猫的头部特写：把画布裁到头部（viewBox 26 20 76 76），放大看脸。 */
function faceCloseup(breed: (typeof BREEDS)[number], size: number, deep = false) {
  const spec = {
    v: 1,
    seed: 'cat-face',
    parts: { face: breed.face, hair: breed.hair, eyes: breed.eyes, mouth: breed.mouth, brows: 'brows-none' },
    palette: breed.palette,
    rarity: 'common' as const,
  };
  const svg = renderAvatar(spec, { size, shape: 'square', clipId: `cat-face-${breed.palette}` });
  return svg.replace('viewBox="0 0 128 128"', 'viewBox="24 18 80 80"');
}

function fullAvatar(breed: (typeof BREEDS)[number], size: number, shape: 'square' | 'circle', index: number) {
  const spec = {
    v: 1,
    seed: 'cat-breeds',
    parts: { face: breed.face, hair: breed.hair, eyes: breed.eyes, mouth: breed.mouth, brows: 'brows-none' },
    palette: breed.palette,
    rarity: 'common' as const,
  };
  return renderAvatar(spec, { size, shape, clipId: `cat-breeds-${index}` });
}

const PAGE_CSS = `
  body { margin: 0; padding: 32px; background: #F3F4F7; color: #12141A; font: 14px/1.6 system-ui, -apple-system, sans-serif; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .meta { color: #5b6070; margin: 0 0 24px; }
  h2 { font-size: 16px; margin: 28px 0 10px; }
  .breed { background: #fff; border: 1px solid #d8dbe4; padding: 16px; margin-bottom: 14px; }
  .breed__head { display: flex; align-items: baseline; gap: 12px; margin-bottom: 10px; }
  .breed__head h3 { font-size: 17px; margin: 0; }
  .breed__head small { color: #5b6070; font-weight: 400; }
  .note { color: #5b6070; margin: 0; font-size: 13px; }
  .ids code { background: #F3F4F7; padding: 1px 6px; border-radius: 3px; font-size: 12px; }
  .row { display: flex; gap: 12px; margin-top: 12px; align-items: flex-start; }
  .row__label { width: 64px; flex: 0 0 64px; font-size: 12px; color: #5b6070; padding-top: 6px; }
  .tile { width: 260px; background: #E6E8EE; border: 1px solid #d8dbe4; display: flex; flex-direction: column; }
  .tile__art { display: flex; align-items: center; justify-content: center; height: 260px; }
  .tile__art svg { display: block; }
  .tile figcaption { font-size: 11px; color: #5b6070; background: #fff; padding: 4px 8px; border-top: 1px solid #d8dbe4; }
  .face-grid { display: grid; grid-template-columns: repeat(3, 324px); gap: 16px; }
  .face-card { margin: 0; background: #fff; border: 1px solid #d8dbe4; padding: 12px; }
  .face-card svg { display: block; width: 300px; height: 300px; }
  .face-card figcaption { font-size: 12px; color: #5b6070; margin-top: 6px; }
`;

// ── 页 1：face + eyes + mouth 三件同排，260px 方形，浅肤深肤各一套 ──
const partsRows = BREEDS.map((breed, index) => {
  const tiles = (deep: boolean, label: string) => `
    <div class="row">
      <div class="row__label">${label}</div>
      ${(['face', 'eyes', 'mouth'] as const).map(slot => {
        const id = breed[slot];
        return `<figure class="tile">
          <div class="tile__art">${partSvg(id, colorsOf(breed.palette, deep), 260, `${breed.zh} ${slot}`)}</div>
          <figcaption>${slot} · <code>${id}</code></figcaption>
        </figure>`;
      }).join('')}
    </div>`;
  return `
  <section class="breed">
    <div class="breed__head">
      <h3>${breed.zh} <small>${breed.en}</small></h3>
      <p class="note">${breed.note}</p>
    </div>
    <p class="ids"><code>${breed.palette}</code>　<code>${breed.face}</code>　<code>${breed.hair}</code>　<code>${breed.eyes}</code>　<code>${breed.mouth}</code></p>
    ${tiles(false, '浅肤')}
    ${tiles(true, '深肤')}
  </section>`;
}).join('\n');

const partsHtml = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>猫猫品种部件对照 · cat-breeds-parts</title>
<style>${PAGE_CSS}</style>
</head>
<body>
<h1>猫猫品种 · face / eyes / mouth 三件对照</h1>
<p class="meta">每个品种三件同排（face + eyes + mouth），260px 方形；浅肤 = 品种本色，深肤 = 同品种的深色毛（只在预览里用）。</p>
${partsRows}
</body>
</html>
`;
writeFileSync('preview/cat-breeds-parts.html', partsHtml);
console.log('已生成 preview/cat-breeds-parts.html（三件同排 × 浅肤/深肤）。');

// ── 页 2：300px 放大脸特写 ──
const faceCards = BREEDS.map(breed => `
  <figure class="face-card">
    ${faceCloseup(breed, 300)}
    <figcaption>${breed.zh} · ${breed.palette}　<span class="note">${breed.note}</span></figcaption>
  </figure>`).join('\n');

const faceHtml = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>猫猫品种脸特写 · cat-breeds-face</title>
<style>${PAGE_CSS}</style>
</head>
<body>
<h1>猫猫品种 · 300px 脸特写</h1>
<p class="meta">画布裁到头部（viewBox 24 18 80 80），300px 方形，放大确认品种特征（虎斑纹 / 眼罩 / 面罩 / 橘斑黑斑）长在脸上。</p>
<div class="face-grid">
${faceCards}
</div>
</body>
</html>
`;
writeFileSync('preview/cat-breeds-face.html', faceHtml);
console.log('已生成 preview/cat-breeds-face.html（300px 脸特写）。');

// ── 附：整只猫对照（方形 + 圆形）与 260px 放大 ──
const fullRows = BREEDS.map((breed, index) => `
  <section class="breed">
    <div class="row">
      <div class="row__label">${breed.zh}</div>
      <figure class="tile" style="width:260px"><div class="tile__art">${fullAvatar(breed, 260, 'square', index * 2)}</div><figcaption>方形 260px</figcaption></figure>
      <figure class="tile is-circle" style="width:260px;border-radius:50%;overflow:hidden"><div class="tile__art">${fullAvatar(breed, 260, 'circle', index * 2 + 1)}</div></figure>
    </div>
  </section>`).join('\n');

writeFileSync('preview/cat-breeds.html', `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>猫猫品种对照 · cat-breeds</title><style>${PAGE_CSS}</style></head>
<body><h1>猫猫品种对照</h1><p class="meta">五个品种共用同一张猫脸，差别在毛色（palette）、品种花纹与瞳色（eyes）。</p>${fullRows}</body></html>
`);
writeFileSync('preview/cat-breeds-zoom.html', `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>猫猫品种放大对照 · cat-breeds-zoom</title><style>${PAGE_CSS}</style></head>
<body><h1>猫猫品种放大对照</h1><p class="meta">整只猫放大到 260px 方形。</p>${fullRows}</body></html>
`);
console.log('已生成 preview/cat-breeds.html 与 preview/cat-breeds-zoom.html。');
