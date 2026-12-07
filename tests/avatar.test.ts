import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { AVATAR_PALETTES, AVATAR_PART_ART, AVATAR_PARTS, AVATAR_SLOTS, avatarCatalogSnapshot, avatarSpecSlots, renderAvatar, rollAvatarSpec } from '@akairos/avatar-gacha';

// 头像部件库：目录与快照一致、编号齐全、渲染稳定且输出合法。
const snapshot = JSON.parse(readFileSync(new URL('../packages/avatar/catalog.snapshot.json', import.meta.url), 'utf8'));
const sample = { v: 1, seed: 'fixed', parts: { bg: 'bg-starfield', face: 'face-shield', eyes: 'eyes-star', brows: 'brows-arch', mouth: 'mouth-tongue', hair: 'hair-bob', accessory: 'acc-glasses', effect: 'fx-crown' }, palette: 'pal-brand', rarity: 'legendary' as const };

function seeded(seed: number) {
  let state = seed;
  return () => { state = (state * 1103515245 + 12345) % 2147483648; return state / 2147483648; };
}

// 每个标签内属性名不能重复（重复属性会让 SVG 文件与 <img> 加载失败）。
function assertWellFormed(svg: string) {
  for (const tag of svg.match(/<[a-z][^>]*>/gi) || []) {
    const names = [...tag.matchAll(/\s([a-z-:]+)="/gi)].map(match => match[1]);
    expect(new Set(names).size, tag).toBe(names.length);
  }
  const opened = (svg.match(/<(?!\/)[a-z][^>]*[^/]>/gi) || []).length;
  const closed = (svg.match(/<\/[a-z]+>/gi) || []).length;
  expect(opened).toBe(closed);
}

describe('avatar catalog', () => {
  it('与部件库快照一致（catalog.ts 与三方副本同步的锚点）', () => {
    expect(JSON.parse(JSON.stringify(avatarCatalogSnapshot()))).toEqual(snapshot);
  });

  it('每个编号都有 SVG 部件，没有多余部件', () => {
    const ids = AVATAR_PARTS.filter(part => part.slot !== 'palette').map(part => part.id).sort();
    expect(Object.keys(AVATAR_PART_ART).sort()).toEqual(ids);
    expect(Object.keys(AVATAR_PALETTES).sort()).toEqual(AVATAR_PARTS.filter(part => part.slot === 'palette').map(part => part.id).sort());
  });
});

describe('renderAvatar', () => {
  it('同一组合输出完全相同，且与快照一致', () => {
    expect(renderAvatar(sample)).toBe(renderAvatar(structuredClone(sample)));
    expect(renderAvatar(sample)).toMatchSnapshot();
  });

  it('所有部件单独渲染都是合法 SVG', () => {
    const base = { bg: 'bg-mist', face: 'face-round', eyes: 'eyes-dot', brows: 'brows-flat', mouth: 'mouth-smile', hair: 'hair-crop', accessory: 'acc-none', effect: 'fx-none' };
    for (const part of AVATAR_PARTS) {
      const spec = part.slot === 'palette' ? { parts: base, palette: part.id } : { parts: { ...base, [part.slot]: part.id }, palette: 'pal-note' };
      for (const rarity of ['common', 'rare', 'epic', 'legendary'] as const) {
        for (const shape of ['square', 'circle'] as const) assertWellFormed(renderAvatar({ ...spec, rarity }, { shape }));
      }
    }
  });

  it('未知或恶意编号退回默认部件，不会把字符串写进输出', () => {
    const fallback = renderAvatar({ parts: {}, palette: '' });
    const hostile = renderAvatar({ parts: { bg: '<script>alert(1)</script>', face: '__proto__', hair: 'constructor' } as any, palette: 'toString', rarity: 'mythic' as any });
    expect(hostile).toBe(fallback);
    expect(hostile).not.toContain('script');
    expect(renderAvatar(null)).toBe(fallback);
    expect(renderAvatar(sample, { title: '<b>"x"</b>' })).toContain('<title>&lt;b&gt;&quot;x&quot;&lt;/b&gt;</title>');
  });

  it('幸运色：替换写死的品牌紫家族，非法输入保持品牌紫', () => {
    // acc-cap 同时含品牌紫 #750EE4 与深色档 #4E11A1；pal-note 衣服也是品牌紫。
    const purple = { v: 2, seed: '', parts: { accessory: 'acc-cap' }, palette: 'pal-note', rarity: 'common' as const };
    const original = renderAvatar(purple);
    expect(original).toContain('#750EE4');
    const tinted = renderAvatar(purple, { tint: '#ff0000' });
    expect(tinted).toContain('#FF0000');
    expect(tinted).not.toContain('#750EE4');
    expect(tinted).not.toContain('#4E11A1');
    // 非法颜色（含注入尝试）一律忽略，输出与默认一致。
    expect(renderAvatar(purple, { tint: 'red' })).toBe(original);
    expect(renderAvatar(purple, { tint: '" onload="alert(1)' })).toBe(original);
  });

  it('稀有度边框：普通无框，传说为金黄框；圆形时画圆环', () => {
    expect(renderAvatar({ ...sample, rarity: 'common' })).not.toContain('stroke-width="6"/>');
    expect(renderAvatar(sample)).toContain('stroke="#FFE45C" stroke-width="5"');
    expect(renderAvatar(sample, { shape: 'circle' })).toContain('<circle cx="64" cy="64" r="60"');
    expect(renderAvatar(sample, { frame: false })).not.toContain('r="60"');
  });

  it('圆形构图：裁剪为圆形，主体微缩上移，支持自定义并转义 clipId', () => {
    const square = renderAvatar(sample);
    const circle = renderAvatar(sample, { shape: 'circle' });
    expect(square).not.toContain('<clipPath');
    expect(square).not.toContain('scale(0.88)');
    expect(circle).toContain('<clipPath id="avatar-circle"><circle cx="64" cy="64" r="64"/></clipPath>');
    expect(circle).toContain('transform="translate(64 60) scale(0.88) translate(-64 -60)"');
    expect(circle).toContain('clip-path="url(#avatar-circle)"');

    const custom = renderAvatar(sample, { shape: 'circle', clipId: 'custom-<id>' });
    expect(custom).toContain('<clipPath id="custom-&lt;id&gt;">');
    expect(custom).toContain('clip-path="url(#custom-&lt;id&gt;)"');
  });

  it('旧版（v1）保存的组合按原编号渲染，不退回默认部件', () => {
    const v1 = { v: 1, seed: 'old', parts: { bg: 'bg-note', face: 'face-shield', eyes: 'eyes-wink', brows: 'brows-thick', mouth: 'mouth-cat', hair: 'hair-bun', accessory: 'acc-headphones', effect: 'fx-orbit' }, palette: 'pal-ink', rarity: 'epic' as const };
    const svg = renderAvatar(v1);
    for (const slot of Object.keys(v1.parts) as (keyof typeof v1.parts)[]) {
      // 把单个部件换成默认值后输出必须变化，说明原部件确实画出来了。
      expect(renderAvatar({ ...v1, parts: { ...v1.parts, [slot]: 'missing' } }), slot).not.toBe(svg);
    }
    expect(renderAvatar({ ...v1, palette: 'missing' })).not.toBe(svg);
  });

  it('抽取产出的组合都能完整渲染（游客视角：无会员部件）', () => {
    const rng = seeded(3);
    for (let index = 0; index < 300; index++) {
      const spec = rollAvatarSpec({ rng, member: false, seed: 'x' });
      expect(Object.keys(avatarSpecSlots(spec)).length).toBe(AVATAR_SLOTS.length);
      assertWellFormed(renderAvatar(spec));
    }
  });

  it('抽取不吐出会员专属部件', () => {
    const rng = seeded(7);
    const memberOnly = AVATAR_PARTS.filter(part => part.member).map(part => part.id);
    for (let index = 0; index < 500; index++) {
      const spec = rollAvatarSpec({ rng, member: false, seed: `s${index}` });
      for (const id of Object.values(spec.parts)) expect(memberOnly, id).not.toContain(id);
      expect(memberOnly).not.toContain(spec.palette);
    }
  });
});
