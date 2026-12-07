// 套装预览：一个页面同时给「套装版」和「随机版」，用于判断可玩性。
// 套装版 = 套装池（成员 ∪ 通用件，通用件负责稀释）；随机版 = 全库随机，看与任意部件的兼容性。
// 用法：node scripts/preview-set.ts <套装编号> [--circle|--square]
// 输出 preview/sets/<套装编号>.html；组合由套装编号派生种子，重复运行结果一致。
import { mkdirSync, writeFileSync } from 'node:fs';
import { AVATAR_PARTS, AVATAR_SET_BY_ID, AVATAR_SETS, AVATAR_SLOTS, avatarPart, avatarPartLabel, avatarSetBoost, avatarSetPool, renderAvatar, rollAvatarSpec } from '@akairos/avatar-gacha';

const args = process.argv.slice(2);
const id = args.find(arg => !arg.startsWith('--'));
const circleOnly = args.includes('--circle');
const squareOnly = args.includes('--square');
const defaultView = circleOnly ? 'circle' : (squareOnly ? 'square' : 'compare');

if (!id) {
  console.error('用法：node scripts/preview-set.ts <套装编号> [--circle|--square]');
  console.error('示例：node scripts/preview-set.ts set-cat');
  console.error('所有套装见 app/avatar/catalog.ts 的 AVATAR_SETS：', AVATAR_SETS.map(set => set.id).join(', '));
  process.exit(1);
}

const set = AVATAR_SET_BY_ID[id];
if (!set) {
  console.error(`套装 ${id} 不存在。可用编号：${AVATAR_SETS.map(item => item.id).join(', ')}`);
  process.exit(1);
}

const COMBOS = 24;
const pool = avatarSetPool([set.id]);
const inPool = (part: { id: string }) => pool.has(part.id);

function seeded(seed: number) {
  let state = seed || 1;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
}

const seedOf = (extra: number) => [...set.id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) + extra;
const partLabel = (slot: string, spec: { parts: Record<string, string>; palette: string }) =>
  avatarPartLabel(slot === 'palette' ? spec.palette : spec.parts[slot]!, 'zh');

function renderCard(spec: ReturnType<typeof rollAvatarSpec>, index: number, prefix: string, note: string) {
  const label = AVATAR_SLOTS.filter(slot => slot !== 'palette').map(slot => partLabel(slot, spec)).join(' · ');
  const squareSvg = renderAvatar(spec, { size: 168, shape: 'square' });
  const circleSvg = renderAvatar(spec, { size: 168, shape: 'circle', clipId: `preview-${prefix}-c-${index}` });
  return `<figure class="card">
    <div class="art">
      <div class="art__item is-square" title="方形视角">${squareSvg}</div>
      <div class="art__item is-circle" title="圆形视角">${circleSvg}</div>
    </div>
    <figcaption><span class="idx">#${index + 1}</span> ${note}${label}</figcaption>
  </figure>`;
}

function buildSection(pooled: boolean, prefix: string) {
  const rng = seeded(seedOf(pooled ? 0 : 500));
  return Array.from({ length: COMBOS }, (_, index) => {
    const spec = rollAvatarSpec({ rng, member: false, seed: `preview-${prefix}-${index}`, pool: pooled ? inPool : undefined, boost: pooled ? avatarSetBoost([set.id]) : undefined });
    const tracked = [...set.members, ...(set.extras || [])];
    const hit = tracked.filter(member => Object.values(spec.parts).includes(member) || spec.palette === member).length;
    const note = pooled
      ? `<span class="hit">${hit}/${tracked.length}</span> 件套装成员 · `
      : `${hit > 0 ? `<span class="hit">${hit}/${tracked.length}</span> 件套装成员 · ` : ''}`;
    return renderCard(spec, index, prefix, note);
  }).join('\n');
}

const memberList = set.members
  .map(member => {
    const part = avatarPart(member);
    return `<li><code>${member}</code> · ${part?.slot} · ${part?.rarity} · ${avatarPartLabel(member, 'zh')}</li>`;
  })
  .join('');
const genericCount = AVATAR_PARTS.filter(part => pool.has(part.id) && !set.members.includes(part.id)).length;

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>套装预览 · ${set.id}</title>
<style>
  body { margin: 0; padding: 32px; background: #F3F4F7; color: #12141A; font: 14px/1.6 system-ui, -apple-system, sans-serif; }
  header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 16px; margin-bottom: 20px; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .meta { color: #5b6070; margin: 0; }
  .meta strong { color: #12141A; }
  .members { margin: 8px 0 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 12px; color: #5b6070; }
  .members code { background: #E6E8EE; padding: 1px 5px; border-radius: 3px; }
  .view-switch { display: inline-flex; gap: 4px; background: #E6E8EE; padding: 3px; border-radius: 4px; }
  .view-switch button { border: none; background: transparent; padding: 4px 12px; font-size: 12px; border-radius: 3px; cursor: pointer; color: #5b6070; font-family: inherit; }
  .view-switch button.active { background: #12141A; color: #fff; font-weight: 600; }
  h2 { font-size: 15px; margin: 24px 0 4px; }
  h2 small { font-weight: 400; color: #5b6070; font-size: 12px; margin-left: 8px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; margin-top: 12px; }
  body.view-square .grid, body.view-circle .grid { grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); }
  figure.card { margin: 0; background: #fff; border: 1px solid #d8dbe4; }
  .art { display: flex; gap: 8px; padding: 8px; justify-content: center; background: #FAFAFB; }
  .art__item { flex: 1; max-width: 168px; aspect-ratio: 1; }
  .art__item.is-circle { border-radius: 50%; overflow: hidden; }
  body.view-square .art__item.is-circle { display: none; }
  body.view-circle .art__item.is-square { display: none; }
  .art svg { display: block; width: 100%; height: auto; }
  figcaption { padding: 6px 10px; font-size: 11px; color: #5b6070; border-top: 1px solid #e8eaf1; word-break: break-all; }
  .idx { color: #12141A; font-weight: 600; }
  .hit { color: #750EE4; font-weight: 600; }
</style>
</head>
<body class="view-${defaultView}">
<header>
  <div>
    <h1>${set.id} · ${set.name.zh} / ${set.name.en}</h1>
    <p class="meta">成员 <strong>${set.members.length}</strong> 件 · 池子 <strong>${pool.size}</strong> 件（其中通用件 <strong>${genericCount}</strong> 件负责稀释）</p>
    <ul class="members">${memberList}</ul>
  </div>
  <div class="view-switch" role="tablist">
    <button type="button" id="btn-compare" class="${defaultView === 'compare' ? 'active' : ''}" onclick="setView('compare')">⇄ 双形态并排</button>
    <button type="button" id="btn-square" class="${defaultView === 'square' ? 'active' : ''}" onclick="setView('square')">▢ 仅看方形</button>
    <button type="button" id="btn-circle" class="${defaultView === 'circle' ? 'active' : ''}" onclick="setView('circle')">◯ 仅看圆形</button>
  </div>
</header>

<h2>套装版：只用「本套成员 + 通用件」抽 ${COMBOS} 次<small>看整套是否成立、有无穿模；每张卡标出本套成员命中件数</small></h2>
<div class="grid">
${buildSection(true, 'pool')}
</div>

<h2>随机版：全库随机 ${COMBOS} 次<small>看这套部件与其它风格的兼容性（命中件数不一定为 0）</small></h2>
<div class="grid">
${buildSection(false, 'any')}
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

mkdirSync('preview/sets', { recursive: true });
const out = `preview/sets/${set.id}.html`;
writeFileSync(out, html);
console.log(`已生成 ${out}（套装版 ${COMBOS} + 随机版 ${COMBOS}，池子 ${pool.size} 件）— 打开检查：套装是否成立、有无穿模、与随机风格是否冲突。`);
