// 套装低档体检页：把抽取池限制到 common 件，抽出来的头像全是低档，
// 用来确认「套装在 common 档也能被认出来」，而不是一整套通用件拼的。
// 用法：node scripts/preview-set-common.ts <套装编号> [--count=12]
// 输出 preview/<套装编号>-check.html；组合由套装编号派生种子，重复运行结果一致。
import { mkdirSync, writeFileSync } from 'node:fs';
import { AVATAR_SET_BY_ID, AVATAR_SETS, AVATAR_SLOTS, avatarPart, avatarPartLabel, avatarSetPool, renderAvatar, rollAvatarSpec } from '@akairos/avatar-gacha';

const args = process.argv.slice(2);
const id = args.find(arg => !arg.startsWith('--'));
const countArg = args.find(arg => arg.startsWith('--count='));
const COUNT = countArg ? Number(countArg.split('=')[1]) : 12;

if (!id) {
  console.error('用法：node scripts/preview-set-common.ts <套装编号> [--count=12]');
  console.error('示例：node scripts/preview-set-common.ts set-winter-scarf');
  console.error('所有套装见 packages/avatar/src/catalog.ts 的 AVATAR_SETS：', AVATAR_SETS.map(set => set.id).join(', '));
  process.exit(1);
}

const set = AVATAR_SET_BY_ID[id];
if (!set) {
  console.error(`套装 ${id} 不存在。可用编号：${AVATAR_SETS.map(item => item.id).join(', ')}`);
  process.exit(1);
}

// 池子 = 套装池里所有 common 件：抽出来的每一档都是 common，等价于强制 common 档。
const pool = avatarSetPool([set.id]);
const commonIds = new Set([...pool].filter(partId => avatarPart(partId)?.rarity === 'common'));
const inPool = (part: { id: string }) => commonIds.has(part.id);

function seeded(seed: number) {
  let state = seed || 1;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
}

const seedOf = (extra: number) => [...set.id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) + extra;
const rng = seeded(seedOf(0));

const cards = Array.from({ length: COUNT }, (_, index) => {
  const spec = rollAvatarSpec({ rng, member: false, seed: `common-${index}`, pool: inPool });
  const ids = [spec.palette, ...Object.values(spec.parts)];
  const members = set.members.filter(member => ids.includes(member));
  const hit = members.length;
  const square = renderAvatar(spec, { size: 190, shape: 'square' });
  const circle = renderAvatar(spec, { size: 190, shape: 'circle', clipId: `common-${index}` });
  const parts = AVATAR_SLOTS
    .filter(slot => slot !== 'palette')
    .map(slot => {
      const partId = spec.parts[slot];
      const part = avatarPart(partId);
      const isMember = part && set.members.includes(part.id);
      return `<li class="${isMember ? 'hit' : ''}">${part ? avatarPartLabel(part.id, 'zh') : '—'}<span>${part?.rarity ?? ''}</span></li>`;
    })
    .join('');
  const paletteHit = set.members.includes(spec.palette);
  return `<figure class="card">
    <div class="art"><div class="sq">${square}</div><div class="ci">${circle}</div></div>
    <figcaption><span class="idx">#${index + 1}</span> 命中 <span class="hit">${hit}/${set.members.length}</span> 件套装成员${members.length ? `：${members.map(m => avatarPartLabel(m, 'zh')).join('、')}` : ''}</figcaption>
    <ul class="parts">${paletteHit ? `<li class="hit">${avatarPartLabel(spec.palette, 'zh')}<span>palette</span></li>` : ''}${parts}</ul>
  </figure>`;
}).join('\n');

const memberLine = set.members.map(member => {
  const part = avatarPart(member);
  return `<li><code>${member}</code> · ${part?.slot} · ${part?.rarity} · ${avatarPartLabel(member, 'zh')}</li>`;
}).join('');

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>套装低档体检 · ${set.id}</title>
<style>
  body { margin: 0; padding: 32px; background: #F3F4F7; color: #12141A; font: 14px/1.6 system-ui, -apple-system, sans-serif; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .meta { color: #5b6070; margin: 0 0 8px; }
  .members { margin: 8px 0 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 12px; color: #5b6070; }
  .members code { background: #E6E8EE; padding: 1px 5px; border-radius: 3px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; margin-top: 16px; }
  figure.card { margin: 0; background: #fff; border: 1px solid #d8dbe4; }
  .art { display: flex; gap: 8px; padding: 8px; justify-content: center; background: #FAFAFB; }
  .art > div { flex: 1; max-width: 190px; }
  .ci { border-radius: 50%; overflow: hidden; }
  .art svg { display: block; width: 100%; height: auto; }
  figcaption { padding: 6px 10px; font-size: 11px; color: #5b6070; border-top: 1px solid #e8eaf1; }
  .idx { color: #12141A; font-weight: 600; }
  .hit { color: #750EE4; font-weight: 600; }
  .parts { margin: 0; padding: 6px 10px 10px; list-style: none; border-top: 1px dashed #e8eaf1; font-size: 11px; color: #8b90a0; }
  .parts li { display: flex; justify-content: space-between; }
  .parts li.hit { color: #750EE4; font-weight: 600; }
</style>
</head>
<body>
<h1>${set.id} · ${set.name.zh} / ${set.name.en} — common 档体检</h1>
<p class="meta">池子限定在 <strong>common</strong> 件（套装池 ${pool.size} 件里的低档件 ${commonIds.size} 件），抽 ${COUNT} 次，全部落在低档；看每张卡命中几件套装成员。</p>
<ul class="members">${memberLine}</ul>
<div class="grid">
${cards}
</div>
</body>
</html>
`;

mkdirSync('preview', { recursive: true });
const out = `preview/${id}-check.html`;
writeFileSync(out, html);
console.log(`已生成 ${out}（强制 common 档 ${COUNT} 张，池子 ${commonIds.size} 件低档件）— 打开确认低档能不能认出套装身份。`);
