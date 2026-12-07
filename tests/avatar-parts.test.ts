import { describe, expect, it } from 'vitest';
import { AVATAR_PALETTES, AVATAR_PARTS, AVATAR_SLOTS, avatarPart, avatarPartsCompatible, avatarSpecSlots, renderAvatar, rollAvatarSpec, type AvatarPartMeta, type AvatarSlot } from '@akairos/avatar-gacha';

// 部件组合测试：把每个部件固定在它的槽位上，其余槽位用种子随机组合（尊重该部件的组合约束），
// 验证 SVG 合法且部件真实画出。新增部件后无需改本文件，自动被覆盖。
// 与 tests/avatar.test.ts 的区别：那边测目录与渲染器本身，这边专测「部件 × 随机搭配」。

const COMBOS_PER_PART = 12;

function seeded(seed: number) {
  let state = seed || 1;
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

// 同槽位里挑一个不同的部件做对照：渲染输出必须不同，证明被测部件真实画出（含背层）。
function comparisonId(part: AvatarPartMeta) {
  if (part.slot === 'palette') {
    const other = Object.keys(AVATAR_PALETTES).find(id => id !== part.id);
    return other || part.id;
  }
  const other = AVATAR_PARTS.find(item => item.slot === part.slot && item.id !== part.id);
  return other?.id || part.id;
}

// 随机一只头像后，把指定部件钉进它的槽位，并应用该部件的组合约束（约束槽位只从允许列表里挑）。
function comboWithPart(part: AvatarPartMeta, rng: () => number) {
  const spec = rollAvatarSpec({ rng, member: false, seed: 'combo' });
  const slots = avatarSpecSlots(spec);
  slots[part.slot] = part.id;
  for (const [slot, allowed] of Object.entries(part.allow || {})) {
    if (slot === part.slot) continue; // 自己的槽位不覆盖，否则被钉住的部件会被 allow 列表换掉
    const pick = allowed?.[Math.floor(rng() * allowed.length)];
    if (pick && avatarPart(pick)?.slot === slot) slots[slot as AvatarSlot] = pick;
  }
  return { v: 1, seed: spec.seed, parts: slots as Record<string, string>, palette: slots.palette || 'pal-brand', rarity: 'common' as const };
}

describe('avatar parts × random combos', () => {
  for (const part of AVATAR_PARTS) {
    describe(`${part.id}（${part.slot}）`, () => {
      it(`固定该部件随机搭配 ${COMBOS_PER_PART} 次，渲染合法`, () => {
        const rng = seeded([...part.id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0));
        for (let index = 0; index < COMBOS_PER_PART; index++) {
          const spec = comboWithPart(part, rng);
          expect(Object.keys(avatarSpecSlots(spec)).length, `combo ${index}`).toBe(AVATAR_SLOTS.length);
          assertWellFormed(renderAvatar(spec));
        }
      });

      it('输出与同槽位其他部件不同，部件（含背层）真实画出', () => {
        const rng = seeded([...part.id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) + 1);
        const spec = comboWithPart(part, rng);
        const other = comparisonId(part);
        if (other === part.id) return; // 槽位只有一个部件时无从对照
        const swapped = part.slot === 'palette' ? { ...spec, palette: other } : { ...spec, parts: { ...spec.parts, [part.slot]: other } };
        expect(renderAvatar(spec), `${part.id} vs ${other}`).not.toBe(renderAvatar(swapped));
      });
    });
  }
});

describe('catalog constraints', () => {
  it('组合约束引用的编号都存在且属于声明的槽位', () => {
    for (const part of AVATAR_PARTS) {
      for (const [slot, allowed] of Object.entries(part.allow || {})) {
        for (const id of allowed || []) {
          const target = avatarPart(id);
          expect(target, `${part.id} allow ${id}`).toBeDefined();
          expect(target?.slot, `${part.id} allow ${id}`).toBe(slot);
        }
      }
    }
  });

  it('组合约束双向生效：A 允许 B，则 B 与 A 兼容', () => {
    for (const part of AVATAR_PARTS) {
      for (const [slot, allowed] of Object.entries(part.allow || {})) {
        for (const id of allowed || []) {
          const target = avatarPart(id);
          if (!target) continue;
          expect(avatarPartsCompatible(part, target), `${part.id} ↔ ${id} (${slot}`).toBe(true);
          expect(avatarPartsCompatible(target, part), `${id} ↔ ${part.id}`).toBe(true);
        }
      }
    }
  });

});
