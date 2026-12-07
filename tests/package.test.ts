import { describe, expect, it } from 'vitest';
import {
  AVATAR_FUN_RARITY_WEIGHTS,
  AVATAR_SET_BY_ID,
  AVATAR_SETS,
  avatarDataUri,
  avatarPart,
  avatarPartsCompatible,
  avatarSvg,
  generateAvatar,
  rarityRank,
  rollAvatarSpec,
} from '@akairos/avatar-gacha';
import { createSeededRng, rollAvatarSpec as rollCatalogOnly } from '@akairos/avatar-gacha/catalog';

describe('@akairos/avatar-gacha package', () => {
  it('相同 seed 在任何环境下生成完全一致的默认头像', () => {
    const a = generateAvatar('user_42', { shape: 'circle', tint: '#3B82F6' });
    const b = generateAvatar('user_42', { shape: 'circle', tint: '#3B82F6' });
    const c = generateAvatar('user_43', { shape: 'circle', tint: '#3B82F6' });

    expect(a.spec).toEqual(b.spec);
    expect(a.svg).toBe(b.svg);
    expect(a.dataUri).toBe(b.dataUri);
    expect(a.dataUri.startsWith('data:image/svg+xml;utf8,')).toBe(true);
    expect(a.svg).toContain('#3B82F6');
    expect(a.svg).toContain('<clipPath');
    expect(a.svg).not.toContain('stroke-width="6"/>');
    expect(a.spec.parts).not.toEqual(c.spec.parts);
    expect(avatarSvg('user_42', { shape: 'circle', tint: '#3B82F6' })).toBe(a.svg);
    expect(avatarDataUri('user_42', { shape: 'circle', tint: '#3B82F6' })).toBe(a.dataUri);
  });

  it('./catalog 子路径可独立完成抽取，且不含 SVG 渲染依赖', () => {
    const spec = rollCatalogOnly({
      rng: createSeededRng('backend-user-1'),
      rarityWeights: AVATAR_FUN_RARITY_WEIGHTS,
      seed: 'backend-user-1',
    });
    expect(spec.palette).toBeTruthy();
    expect(Object.keys(spec.parts).length).toBe(8);
  });

  it('软/硬保底：达到阈值时必然出对应或更高档位', () => {
    const rng = createSeededRng('pity-check');
    const rarePity = rollAvatarSpec({
      rng,
      seed: 'p1',
      pity: { dryRare: 4, rareAt: 5, epicAt: 12, legendaryAt: 25 },
    });
    expect(rarityRank(rarePity.rarity)).toBeGreaterThanOrEqual(rarityRank('rare'));

    const epicPity = rollAvatarSpec({
      rng,
      seed: 'p2',
      pity: { dryRare: 11, dryEpic: 11, rareAt: 5, epicAt: 12, legendaryAt: 25 },
    });
    expect(rarityRank(epicPity.rarity)).toBeGreaterThanOrEqual(rarityRank('epic'));

    const legPity = rollAvatarSpec({
      rng,
      seed: 'p3',
      pity: { dryRare: 24, dryEpic: 24, dryLegendary: 24, rareAt: 5, epicAt: 12, legendaryAt: 25 },
    });
    expect(legPity.rarity).toBe('legendary');
  });

  it('套装保底命中本套兼容部件，且严格遵守双向兼容约束', () => {
    for (const set of AVATAR_SETS) {
      const setIds = new Set([...set.members, ...(set.extras || [])]);
      const rng = createSeededRng(`guarantee-${set.id}`);
      let totalHits = 0;
      for (let i = 0; i < 100; i++) {
        const spec = rollAvatarSpec({
          rng,
          seed: `g-${set.id}-${i}`,
          setIds: [set.id],
          setGuarantee: 2,
          rarityWeights: AVATAR_FUN_RARITY_WEIGHTS,
        });
        const allIds = [...Object.values(spec.parts), spec.palette];
        const parts = allIds.map(id => avatarPart(id)!);
        expect(parts.every(Boolean)).toBe(true);
        // 两两必须完全兼容（修复 fallback 绕过 allow 的旧缺陷）
        for (let a = 0; a < parts.length; a++) {
          for (let b = a + 1; b < parts.length; b++) {
            expect(avatarPartsCompatible(parts[a]!, parts[b]!), `${set.id}: ${parts[a]!.id} vs ${parts[b]!.id}`).toBe(true);
          }
        }
        const hits = allIds.filter(id => setIds.has(id)).length;
        expect(hits, `${set.id} roll ${i} missed set guarantee`).toBeGreaterThanOrEqual(2);
        totalHits += hits;
      }
      expect(totalHits / 100).toBeGreaterThanOrEqual(2);
    }
    expect(AVATAR_SET_BY_ID['set-winter-scarf']).toBeDefined();
  });

  it('avoid 降低连续抽中相同部件的频率', () => {
    const first = rollAvatarSpec({ rng: createSeededRng('avoid-base'), seed: 'avoid-0' });
    const avoid = { ...first.parts, palette: first.palette };
    let sameWithAvoid = 0;
    let sameWithoutAvoid = 0;
    for (let i = 0; i < 300; i++) {
      const withAvoid = rollAvatarSpec({ rng: createSeededRng(`a-${i}`), seed: `a-${i}`, avoid });
      const withoutAvoid = rollAvatarSpec({ rng: createSeededRng(`a-${i}`), seed: `a-${i}` });
      if (withAvoid.parts.face === avoid.face) sameWithAvoid++;
      if (withoutAvoid.parts.face === avoid.face) sameWithoutAvoid++;
    }
    expect(sameWithAvoid).toBeLessThan(sameWithoutAvoid);
  });
});
