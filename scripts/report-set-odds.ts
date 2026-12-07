// 套装概率报告：开发一个套装后跑一次，确认没有把稀有度经济带偏。
// 用法：node scripts/report-set-odds.ts [套装编号...]（不填=全部套装）
import { AVATAR_PARTS, AVATAR_SETS, AVATAR_SLOTS, avatarPart, avatarSetBoost, avatarSetPool, rollAvatarSpec } from '@akairos/avatar-gacha/catalog'

const SAMPLE = 60_000
function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function measure(pool?: (part: any) => boolean, watch: string[] = [], boost?: (part: any) => number) {
  const rng = seeded(20261106)
  let legendary = 0
  let legendarySpec = 0
  let full = 0
  let empty = 0
  for (let index = 0; index < SAMPLE; index++) {
    const spec = rollAvatarSpec({ rng, member: false, seed: `report-${index}`, pool, boost })
    for (const slot of AVATAR_SLOTS) {
      const id = slot === 'palette' ? spec.palette : spec.parts[slot]
      const part = avatarPart(id)
      if (!part) { empty++; continue }
      if (part.rarity === 'legendary') legendary++
    }
    if (spec.rarity === 'legendary') legendarySpec++
    if (watch.length && watch.every(id => Object.values(spec.parts).includes(id) || spec.palette === id)) full++
  }
  return {
    legendaryPerRoll: legendary / SAMPLE,
    legendarySpecRate: legendarySpec / SAMPLE,
    fullSetRate: watch.length ? full / SAMPLE : 0,
    empty,
  }
}

const only = process.argv.slice(2).filter(arg => !arg.startsWith('--'))
const sets = only.length ? AVATAR_SETS.filter(set => only.includes(set.id)) : AVATAR_SETS
if (!sets.length) {
  console.error('没有匹配的套装。可用编号：', AVATAR_SETS.map(set => set.id).join(', '))
  process.exit(1)
}

const base = measure()
const pct = (value: number) => `${(value * 100).toFixed(2)}%`
const ratio = (value: number, baseValue: number) => baseValue > 0 ? `${(value / baseValue).toFixed(2)}×` : '—'

console.log(`基线（全库 ${AVATAR_PARTS.length} 件，${SAMPLE} 抽）：传说档位 ${pct(base.legendarySpecRate)}，每抽传说件数 ${base.legendaryPerRoll.toFixed(4)}\n`)
console.log('套装'.padEnd(12), '池大小'.padEnd(8), '传说档位'.padEnd(10), '相对基线'.padEnd(10), '每抽传说件数'.padEnd(14), '相对基线'.padEnd(10), '齐套率')
for (const set of sets) {
  const pool = avatarSetPool([set.id])
  const stats = measure(part => pool.has(part.id), [...set.members, ...(set.extras || [])], avatarSetBoost([set.id]))
  console.log(
    set.id.padEnd(12),
    String(pool.size).padEnd(8),
    pct(stats.legendarySpecRate).padEnd(10),
    ratio(stats.legendarySpecRate, base.legendarySpecRate).padEnd(10),
    stats.legendaryPerRoll.toFixed(4).padEnd(14),
    ratio(stats.legendaryPerRoll, base.legendaryPerRoll).padEnd(10),
    stats.fullSetRate > 0 ? pct(stats.fullSetRate) : '≈0',
  )
}
console.log('\n判定：传说档位与每抽传说件数相对基线超过 1.2× 时，vitest 的 set-balance 会失败，该套装不能上线。')
