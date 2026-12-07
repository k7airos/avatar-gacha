import { describe, expect, it } from 'vitest';
import type { AvatarPartMeta } from '@akairos/avatar-gacha/catalog';
import { AVATAR_PARTS, AVATAR_SETS, AVATAR_SLOTS, avatarPart, avatarPartsCompatible, avatarSetBoost, avatarSetPool, rollAvatarSpec } from '@akairos/avatar-gacha/catalog';

// 套装概率守门：套装池 = 套装成员 + 通用件（通用件负责稀释）。
// 任何套装只要让概率明显偏离全库基线，测试就会失败，用于拦住「失衡的套装不许上线」。
// 阈值来源：全库基线实测 ~0.0102 件传说/抽、传说档位 ~1%；只把某槽位的低档通用件拿走
// （只剩传说件）会让每抽传说件数涨到 ~0.0186（+83%），必然被下面的断言拦下。

const SAMPLE = 20_000;
const LEGENDARY_TOLERANCE = 1.2; // 每抽传说件数最多为基线的 1.2 倍
const TIER_TOLERANCE = 1.25; // 传说档位占比最多为基线的 1.25 倍

function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Stats {
  /** 平均每抽出现的传说件数（含主槽与其余槽位）。 */
  legendaryPerRoll: number;
  /** 整只头像被判定为传说的比例。 */
  legendarySpecRate: number;
  /** 各槽位是否都填上了部件（空槽说明池子有洞）。 */
  emptySlots: number;
  /** 套装成员同时出现的比例，仅用于报告，不做断言。 */
  fullSetRate: number;
  /** 平均每抽命中几件被观察的部件（套装成员 + extras）。 */
  hitsPerRoll: number;
}

function measure(pool: ((part: AvatarPartMeta) => boolean) | undefined, sample = SAMPLE, watch: string[] = [], boost?: (part: AvatarPartMeta) => number): Stats {
  const rng = seeded(20261106);
  let legendary = 0;
  let legendarySpec = 0;
  let empty = 0;
  let full = 0;
  let hits = 0;
  for (let index = 0; index < sample; index++) {
    const spec = rollAvatarSpec({ rng, member: false, seed: `balance-${index}`, pool, boost });
    let rolled = 0;
    for (const slot of AVATAR_SLOTS) {
      const id = slot === 'palette' ? spec.palette : spec.parts[slot];
      if (!avatarPart(id)) { empty++; continue; }
      if (avatarPart(id)!.rarity === 'legendary') rolled++;
    }
    legendary += rolled;
    if (spec.rarity === 'legendary') legendarySpec++;
    const ids = [...Object.values(spec.parts), spec.palette];
    hits += watch.filter(id => ids.includes(id)).length;
    if (watch.length && watch.every(id => ids.includes(id))) full++;
  }
  return {
    legendaryPerRoll: legendary / sample,
    legendarySpecRate: legendarySpec / sample,
    emptySlots: empty,
    fullSetRate: watch.length ? full / sample : 0,
    hitsPerRoll: hits / sample,
  };
}

const baseline = measure(undefined, SAMPLE);

describe('套装概率守门', () => {
  it('全库基线可复现（80/15/4/1 与传说产量）', () => {
    // 基线只做合理性锚点，避免阈值建立在错误前提上。
    expect(baseline.emptySlots).toBe(0);
    expect(baseline.legendarySpecRate).toBeGreaterThan(0.008);
    expect(baseline.legendarySpecRate).toBeLessThan(0.0125);
    expect(baseline.legendaryPerRoll).toBeGreaterThan(0.008);
    expect(baseline.legendaryPerRoll).toBeLessThan(0.014);
  });

  for (const set of AVATAR_SETS) {
    describe(`${set.id}（${set.name.zh}）`, () => {
      it('成员合法：存在、属于各自槽位、至少 3 件、至少跨 2 个槽位', () => {
        expect(set.members.length).toBeGreaterThanOrEqual(3);
        const slots = new Set<string>();
        for (const id of set.members) {
          const part = avatarPart(id);
          expect(part, `成员 ${id} 不存在于 AVATAR_PARTS`).toBeTruthy();
          slots.add(part!.slot);
        }
        expect(slots.size, '套装必须跨至少 2 个槽位').toBeGreaterThanOrEqual(2);
        expect(new Set(set.members).size, '成员不能重复').toBe(set.members.length);
        if (set.cover) expect(set.members).toContain(set.cover);
      });

      it('extras 合法：存在、仍是通用件、与全部成员互相兼容', () => {
        const pool = avatarSetPool([set.id]);
        for (const id of set.extras || []) {
          const part = avatarPart(id);
          expect(part, `extras 里的 ${id} 不存在于 AVATAR_PARTS`).toBeTruthy();
          expect(pool.has(id), `extras 里的 ${id} 不在本套卡池里，图鉴展示了却抽不到`).toBe(true);
          for (const memberId of set.members) {
            const member = avatarPart(memberId)!;
            if (member.slot === part!.slot) continue;
            expect(avatarPartsCompatible(part!, member), `extras 的 ${id} 与成员 ${memberId} 不能同时出现`).toBe(true);
          }
        }
      });

      it('成员之间互相兼容（不受 allow 约束互相排斥）', () => {
        const members = set.members.map(id => avatarPart(id)!);
        for (const a of members) {
          for (const b of members) {
            if (a === b) continue;
            expect(avatarPartsCompatible(a, b), `${a.id} 与 ${b.id} 不能同时出现`).toBe(true);
          }
        }
      });

      it('池内每个槽位都留有低档通用件（通用件负责稀释，缺了必然失衡）', () => {
        const pool = avatarSetPool([set.id]);
        for (const slot of AVATAR_SLOTS) {
          const candidates = AVATAR_PARTS.filter(part => part.slot === slot && pool.has(part.id) && !part.member);
          expect(candidates.length, `${slot} 槽位在套装池里没有候选`).toBeGreaterThan(0);
          // 必须至少有一件 common：否则该槽位只能出高档件，传说产量会被放大（实测 +83%）。
          expect(
            candidates.some(part => part.rarity === 'common'),
            `${slot} 槽位在套装池里缺少 common 兜底件`,
          ).toBe(true);
        }
      });

      it('选套装只缩小范围：池内抽取不锁定任何部件，同一套能抽出不同样子', () => {
        const pool = avatarSetPool([set.id]);
        const rng = seeded(20261109);
        const faces = new Set<string>();
        const palettes = new Set<string>();
        for (let index = 0; index < 500; index++) {
          const spec = rollAvatarSpec({ rng, member: false, seed: `pool-${index}`, pool: part => pool.has(part.id), boost: avatarSetBoost([set.id]) });
          for (const id of [...Object.values(spec.parts), spec.palette]) expect(pool.has(id), `${id} 不在 ${set.id} 卡池里`).toBe(true);
          faces.add(spec.parts.face!);
          palettes.add(spec.palette);
        }
        expect(faces.size, '脸型被固定了，套装不应锁部件').toBeGreaterThan(1);
        expect(palettes.size, '配色被固定了，套装不应锁部件').toBeGreaterThan(1);
      });

      it('套装加权让本套部件更常出现', () => {
        const pool = avatarSetPool([set.id]);
        const watch = [...set.members, ...(set.extras || [])];
        const plain = measure(part => pool.has(part.id), 5_000, watch);
        const boosted = measure(part => pool.has(part.id), 5_000, watch, avatarSetBoost([set.id]));
        expect(boosted.hitsPerRoll, '加权后本套部件命中没有明显提高').toBeGreaterThan(plain.hitsPerRoll * 1.5);
      });

      it('抽取概率不偏离全库基线（含套装加权）', () => {
        const pool = avatarSetPool([set.id]);
        const stats = measure(part => pool.has(part.id), SAMPLE, [...set.members, ...(set.extras || [])], avatarSetBoost([set.id]));
        expect(stats.emptySlots, '池子不能留下空槽').toBe(0);
        expect(
          stats.legendaryPerRoll,
          `每抽传说件数 ${stats.legendaryPerRoll.toFixed(4)} 超过基线 ${(baseline.legendaryPerRoll * LEGENDARY_TOLERANCE).toFixed(4)}`,
        ).toBeLessThanOrEqual(baseline.legendaryPerRoll * LEGENDARY_TOLERANCE);
        expect(
          stats.legendarySpecRate,
          `传说档位占比 ${(stats.legendarySpecRate * 100).toFixed(2)}% 超过基线 ${(baseline.legendarySpecRate * TIER_TOLERANCE * 100).toFixed(2)}%`,
        ).toBeLessThanOrEqual(baseline.legendarySpecRate * TIER_TOLERANCE);
      });
    });
  }

  it('多套装混抽：并集池不放大稀有度（套装数量增加后自动生效）', () => {
    // 混抽池 = 多个套装成员并集 + 通用件。候选只会变多不会变少，但仍要守住基线：
    // 全部套装一起混抽时池子等于全库，概率必须与基线一致。
    const allSets = avatarSetPool(AVATAR_SETS.map(set => set.id));
    const allStats = measure(part => allSets.has(part.id), SAMPLE, [], avatarSetBoost(AVATAR_SETS.map(set => set.id)));
    expect(allStats.emptySlots).toBe(0);
    expect(allStats.legendaryPerRoll).toBeLessThanOrEqual(baseline.legendaryPerRoll * LEGENDARY_TOLERANCE);
    expect(allStats.legendarySpecRate).toBeLessThanOrEqual(baseline.legendarySpecRate * TIER_TOLERANCE);

    if (AVATAR_SETS.length < 2) return;
    // 随机抽 2~3 个套装组合，逐一守门。
    const rng = seeded(778899);
    for (let round = 0; round < 6; round++) {
      const size = 2 + Math.floor(rng() * 2);
      const picked = [...AVATAR_SETS].sort(() => rng() - 0.5).slice(0, size).map(set => set.id);
      const pool = avatarSetPool(picked);
      const stats = measure(part => pool.has(part.id), Math.floor(SAMPLE / 2), [], avatarSetBoost(picked));
      expect(stats.emptySlots, `${picked.join('+')} 混抽出现空槽`).toBe(0);
      expect(
        stats.legendaryPerRoll,
        `${picked.join('+')} 混抽每抽传说件数 ${stats.legendaryPerRoll.toFixed(4)} 超阈`,
      ).toBeLessThanOrEqual(baseline.legendaryPerRoll * LEGENDARY_TOLERANCE);
    }
  });

  it('空套装池会被识别（没有通用件时不允许上线）', () => {
    // 人为构造「某槽位只剩传说件」的场景，确认守门断言能拦住它。
    const mouthLegendaryOnly = (part: AvatarPartMeta) => !(part.slot === 'mouth' && part.rarity !== 'legendary');
    const stats = measure(mouthLegendaryOnly);
    expect(stats.legendaryPerRoll).toBeGreaterThan(baseline.legendaryPerRoll * LEGENDARY_TOLERANCE);
  });
});
