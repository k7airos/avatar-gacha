// 部件预览：把指定部件固定住，其余槽位随机组合，生成 HTML 供人眼检查穿模与遮挡。
// 支持方形与圆形并排对照，或通过 --circle / --square 指定默认视角。
// 用法：node scripts/preview-part.ts <部件编号> [--circle|--square]  （如 node scripts/preview-part.ts hair-bun --circle）
// 输出 preview/<部件编号>.html；组合由部件编号派生种子，重复运行结果一致。
import { mkdirSync, writeFileSync } from 'node:fs';
import { AVATAR_PARTS, AVATAR_SLOTS, avatarPart, avatarPartLabel, avatarSpecSlots, renderAvatar, rollAvatarSpec, type AvatarPartMeta, type AvatarSlot } from '@akairos/avatar-gacha';

const args = process.argv.slice(2);
const id = args.find(arg => !arg.startsWith('--'));
const circleOnly = args.includes('--circle');
const squareOnly = args.includes('--square');
const defaultView = circleOnly ? 'circle' : (squareOnly ? 'square' : 'compare');

if (!id) {
  console.error('用法：node scripts/preview-part.ts <部件编号> [--circle|--square]');
  console.error('示例：node scripts/preview-part.ts hair-bun');
  console.error('      node scripts/preview-part.ts hair-bun --circle');
  console.error('所有编号见 app/avatar/catalog.ts 的 AVATAR_PARTS。');
  process.exit(1);
}
const part = avatarPart(id);
if (!part) {
  console.error(`部件 ${id} 不存在（catalog.ts 的 AVATAR_PARTS 里没有这个编号）。`);
  process.exit(1);
}

function seeded(seed: number) {
  let state = seed || 1;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
}

const seedOf = (extra: number) => [...part.id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) + extra;

// 与 tests/avatar-parts.test.ts 相同的组合理智：钉住部件并应用其组合约束。
function comboWithPart(rng: () => number) {
  const spec = rollAvatarSpec({ rng, member: false, seed: 'preview' });
  const slots = avatarSpecSlots(spec);
  slots[part.slot] = part.id;
  for (const [slot, allowed] of Object.entries(part.allow || {})) {
    if (slot === part.slot) continue; // 自己的槽位不覆盖，否则被钉住的部件会被 allow 列表换掉
    const pick = allowed?.[Math.floor(rng() * allowed.length)];
    if (pick && avatarPart(pick)?.slot === slot) slots[slot as AvatarSlot] = pick;
  }
  return { v: 1, seed: spec.seed, parts: slots as Record<string, string>, palette: slots.palette || 'pal-brand', rarity: 'common' as const };
}

const COMBOS = 24;
const rng = seeded(seedOf(0));
const cards = Array.from({ length: COMBOS }, (_, index) => {
  const spec = comboWithPart(rng);
  const label = AVATAR_SLOTS.filter(slot => slot !== 'palette').map(slot => avatarPartLabel((spec.parts as Record<string, string>)[slot]!, 'zh')).join(' · ');
  const squareSvg = renderAvatar(spec, { size: 168, shape: 'square' });
  const circleSvg = renderAvatar(spec, { size: 168, shape: 'circle', clipId: `preview-c-${index}` });
  return `<figure class="card">
    <div class="art">
      <div class="art__item is-square" title="方形视角">${squareSvg}</div>
      <div class="art__item is-circle" title="圆形视角">${circleSvg}</div>
    </div>
    <figcaption>#${index + 1} ${label}</figcaption>
  </figure>`;
}).join('\n');

const rarity = part.rarity;
const member = part.member ? ' · <strong>会员专属</strong>' : '';
const allow = Object.entries(part.allow || {}).map(([slot, ids]) => `${slot} ∈ {${ids?.join(', ')}}`).join('；');

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>部件预览 · ${part.id}</title>
<style>
  body { margin: 0; padding: 32px; background: #F3F4F7; color: #12141A; font: 14px/1.6 system-ui, -apple-system, sans-serif; }
  header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 16px; margin-bottom: 24px; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .meta { color: #5b6070; margin: 0; }
  .meta strong { color: #12141A; }
  .view-switch { display: inline-flex; gap: 4px; background: #E6E8EE; padding: 3px; border-radius: 4px; }
  .view-switch button { border: none; background: transparent; padding: 4px 12px; font-size: 12px; border-radius: 3px; cursor: pointer; color: #5b6070; font-family: inherit; }
  .view-switch button.active { background: #12141A; color: #fff; font-weight: 600; }
  h2 { font-size: 15px; margin: 20px 0 12px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; }
  body.view-square .grid, body.view-circle .grid { grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); }
  figure.card { margin: 0; background: #fff; border: 1px solid #d8dbe4; }
  .art { display: flex; gap: 8px; padding: 8px; justify-content: center; background: #FAFAFB; }
  .art__item { flex: 1; max-width: 168px; aspect-ratio: 1; }
  .art__item.is-circle { border-radius: 50%; overflow: hidden; }
  body.view-square .art__item.is-circle { display: none; }
  body.view-circle .art__item.is-square { display: none; }
  .art svg { display: block; width: 100%; height: auto; }
  figcaption { padding: 6px 10px; font-size: 11px; color: #5b6070; border-top: 1px solid #e8eaf1; word-break: break-all; }
</style>
</head>
<body class="view-${defaultView}">
<header>
  <div>
    <h1>${part.id}</h1>
    <p class="meta">槽位 <strong>${part.slot}</strong> · 稀有度 <strong>${rarity}</strong> · 名称 ${avatarPartLabel(part.id, 'zh')} / ${avatarPartLabel(part.id, 'en')}${member}${allow ? `<br>组合约束：${allow}` : ''}</p>
  </div>
  <div class="view-switch" role="tablist">
    <button type="button" id="btn-compare" class="${defaultView === 'compare' ? 'active' : ''}" onclick="setView('compare')">⇄ 双形态并排</button>
    <button type="button" id="btn-square" class="${defaultView === 'square' ? 'active' : ''}" onclick="setView('square')">▢ 仅看方形</button>
    <button type="button" id="btn-circle" class="${defaultView === 'circle' ? 'active' : ''}" onclick="setView('circle')">◯ 仅看圆形</button>
  </div>
</header>
<h2>固定本部件，其余槽位随机组合 × ${COMBOS}（种子固定，可复现）</h2>
<div class="grid">
${cards}
</div>
<script>
function setView(view) {
  document.body.className = 'view-' + view;
  document.querySelectorAll('.view-switch button').forEach(b => b.classList.remove('active'));
  document.getElementById('btn-' + view).classList.add('active');
}
</script>
</body>
</html>
`;

mkdirSync('preview', { recursive: true });
const out = `preview/${part.id}.html`;
writeFileSync(out, html);
console.log(`已生成 ${out}（${COMBOS} 个随机组合，视图：${defaultView}）— 浏览器打开检查：方形与圆形裁切、有无穿模、遮挡是否合理。`);
