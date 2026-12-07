// 真图对照页：左边放参考真图，右边放按套装成员画出来的成品，方便一眼比出像不像。
// 额外给「主识别配饰」单独放大一块，便于看清围巾这类大面积部件。
// 用法：node scripts/preview-compare.ts <套装编号> --ref <图片路径> [--ref <图片路径> ...]
// 输出 preview/<主题>-compare.html；参考图会复制到 preview/refs/ 供页面内引用。
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, extname, resolve } from 'node:path';
import { AVATAR_SET_BY_ID, avatarPart, avatarPartLabel, avatarSpecSlots, renderAvatar } from '@akairos/avatar-gacha';

const args = process.argv.slice(2);
const id = args.find(arg => !arg.startsWith('--'));
const refs: string[] = [];
for (let index = 0; index < args.length; index += 1) if (args[index] === '--ref' && args[index + 1]) refs.push(args[index + 1]!);
if (!id) {
  console.error('用法：node scripts/preview-compare.ts <套装编号> --ref <图片路径> [--ref <图片路径> ...]');
  process.exit(1);
}
const set = AVATAR_SET_BY_ID[id];
if (!set) {
  console.error(`套装 ${id} 不存在。可用编号：${Object.keys(AVATAR_SET_BY_ID).join(', ')}`);
  process.exit(1);
}

// 套装成员钉进各自的槽位；其余槽位用下面几组搭配补齐。
const members = set.members.map(id => avatarPart(id)).filter(Boolean);
const pinned = Object.fromEntries(members.map(part => [part!.slot, part!.id]));
const palette = pinned.palette;
const baseParts = {
  bg: 'bg-mist',
  face: 'face-round',
  eyes: 'eyes-dot',
  brows: 'brows-none',
  mouth: 'mouth-flat',
  hair: 'hair-none',
  accessory: 'acc-none',
  effect: 'fx-none',
  ...pinned,
};
const VARIANTS = [
  { label: '参考图那套：弯眉 + 微笑', brows: 'brows-arch', mouth: 'mouth-smile' },
  { label: '挑眉 + 坏笑', brows: 'brows-raised', mouth: 'mouth-smirk' },
  { label: '一字眉 + 平静', brows: 'brows-flat', mouth: 'mouth-flat' },
  { label: '挑眉 + 惊讶', brows: 'brows-raised', mouth: 'mouth-o' },
];

const variants = VARIANTS.map((variant, index) => {
  const spec = { v: 1, seed: `compare-${index}`, parts: { ...baseParts, brows: variant.brows, mouth: variant.mouth, bg: variant.bg || baseParts.bg }, palette, rarity: 'common' as const };
  return {
    label: variant.label,
    square: renderAvatar(spec, { size: 300, shape: 'square' }),
    circle: renderAvatar(spec, { size: 300, shape: 'circle', clipId: `cmp-c-${index}` }),
  };
});

// 主识别配饰单独放大：只留配饰，脸与头发用最素的中性件，避免干扰。
const focus = members.find(part => part!.slot === 'accessory') || members[0];
const focusSpec = {
  v: 1, seed: 'compare-focus',
  parts: { ...baseParts, bg: 'bg-mist', face: 'face-round', eyes: 'eyes-dot', brows: 'brows-none', mouth: 'mouth-flat', hair: 'hair-none', [focus!.slot]: focus!.id },
  palette, rarity: 'common' as const,
};

mkdirSync('preview/refs', { recursive: true });
const refTags = refs.map((ref, index) => {
  const target = `preview/refs/${index + 1}-${basename(ref)}`;
  copyFileSync(resolve(ref), target);
  return `<figure class="ref">
    <img src="refs/${basename(target)}" alt="参考图 ${index + 1}">
    <figcaption>参考图 ${index + 1} · ${basename(ref)}</figcaption>
  </figure>`;
}).join('\n');

const focusLabel = avatarPartLabel(focus!.id, 'zh');
const memberLine = set.members.map(id => `${avatarPartLabel(id, 'zh')}（${id}）`).join(' · ');

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>真图对照 · ${set.name.zh}</title>
<style>
  body { margin: 0; padding: 32px; background: #F3F4F7; color: #12141A; font: 14px/1.6 system-ui, -apple-system, sans-serif; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .meta { color: #5b6070; margin: 0 0 24px; }
  h2 { font-size: 15px; margin: 32px 0 12px; }
  .compare { display: grid; grid-template-columns: minmax(260px, 360px) 1fr; gap: 24px; align-items: start; }
  .refs { display: grid; gap: 16px; }
  figure { margin: 0; }
  .ref { background: #fff; border: 1px solid #d8dbe4; }
  .ref img { display: block; width: 100%; }
  figcaption { padding: 6px 10px; font-size: 11px; color: #5b6070; border-top: 1px solid #e8eaf1; }
  .shots { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
  .shot { background: #fff; border: 1px solid #d8dbe4; }
  .shot .art { display: flex; gap: 8px; padding: 8px; background: #FAFAFB; }
  .shot .art > div { flex: 1; max-width: 300px; }
  .shot .art .is-circle { border-radius: 50%; overflow: hidden; }
  .shot svg { display: block; width: 100%; height: auto; }
  .focus { display: flex; gap: 16px; flex-wrap: wrap; }
  .focus figure { background: #fff; border: 1px solid #d8dbe4; }
  .focus .art { padding: 10px; background: #FAFAFB; }
  .focus .is-circle { border-radius: 50%; overflow: hidden; }
  .focus svg { display: block; width: 380px; height: auto; }
</style>
</head>
<body>
<h1>真图对照 · ${set.name.zh}（${set.id}）</h1>
<p class="meta">套装成员：${memberLine}</p>

<h2>左：参考真图 ｜ 右：本次画出来的成品（方形 + 圆形）</h2>
<div class="compare">
  <div class="refs">
${refTags}
  </div>
  <div class="shots">
${variants.map(variant => `    <figure class="shot">
      <div class="art">
        <div class="is-square">${variant.square}</div>
        <div class="is-circle">${variant.circle}</div>
      </div>
      <figcaption>${variant.label}</figcaption>
    </figure>`).join('\n')}
  </div>
</div>

<h2>主识别配饰单独放大：${focusLabel}（${focus!.id}）</h2>
<div class="focus">
  <figure><div class="art is-square">${renderAvatar(focusSpec, { size: 380, shape: 'square' })}</div><figcaption>方形</figcaption></figure>
  <figure><div class="art is-circle">${renderAvatar(focusSpec, { size: 380, shape: 'circle', clipId: 'cmp-focus' })}</div><figcaption>圆形</figcaption></figure>
</div>
</body>
</html>
`;

mkdirSync('preview', { recursive: true });
const out = `preview/${id.replace(/^set-/, '')}-compare.html`;
writeFileSync(out, html);
console.log(`已生成 ${out}（真图 ${refs.length} 张 · 成品 ${variants.length} 组 · 放大件 ${focus!.id}）— 浏览器打开逐项比对。`);
