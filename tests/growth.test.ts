import { describe, expect, test } from 'vitest';
import { AVATAR_PART_AUTHORS, AVATAR_CONTRIBUTOR_ROLLS_PER_PART, avatarContributorStats } from '~/avatar/growth.ts';
import { avatarPart } from '@akairos/avatar-gacha/catalog';

// 增长机制：署名表只登记真实存在的部件编号，贡献者统计按人汇总。
describe('growth', () => {
  test('署名的部件编号必须存在于部件目录', () => {
    for (const id of Object.keys(AVATAR_PART_AUTHORS)) {
      expect(avatarPart(id), `署名部件不存在：${id}`).toBeDefined();
    }
  });

  test('贡献者统计按 GitHub 用户名汇总件数', () => {
    const stats = avatarContributorStats();
    const total = Object.values(stats).reduce((sum, count) => sum + count, 0);
    expect(total).toBe(Object.keys(AVATAR_PART_AUTHORS).length);
  });

  test('贡献奖励为正整数', () => {
    expect(AVATAR_CONTRIBUTOR_ROLLS_PER_PART).toBeGreaterThan(0);
    expect(Number.isInteger(AVATAR_CONTRIBUTOR_ROLLS_PER_PART)).toBe(true);
  });
});
