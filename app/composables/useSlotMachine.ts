import type { AvatarRarity, AvatarSlot, AvatarSpecShape } from '@akairos/avatar-gacha';
import { AVATAR_SLOTS, avatarPart, avatarSpecSlots } from '@akairos/avatar-gacha';

const SHARD_COUNT: Record<AvatarRarity, number> = { common: 0, rare: 10, epic: 16, legendary: 26 };
const SHARD_COLORS: Record<AvatarRarity, string[]> = {
  common: [],
  rare: ['var(--brand)', 'var(--marker)'],
  epic: ['var(--ink)', 'var(--brand)', 'var(--marker)'],
  legendary: ['#FFD23F', 'var(--ink)', 'var(--brand)', 'var(--marker)'],
};

/** 抽奖老虎机动画引擎：管理槽位逐格滚动、悬念减速、震动与揭晓特效。 */
export function useSlotMachine(
  initialSpec: AvatarSpecShape | undefined,
  pools: ComputedRef<Record<AvatarSlot, string[]>>,
) {
  const shown = ref<Partial<Record<AvatarSlot, string>>>(initialSpec ? avatarSpecSlots(initialSpec) : {});
  const rarity = ref<AvatarRarity>(initialSpec?.rarity || 'common');
  const revealed = ref(true);
  const animating = ref(false);
  const spinning = ref<AvatarSlot[]>([]);
  const holding = ref<AvatarSlot[]>([]);
  const ticks = reactive<Record<string, number>>({});
  const settles = reactive<Record<string, number>>({});

  const previewEl = ref<HTMLElement | null>(null);
  const shards = ref<{ id: number; style: Record<string, string> }[]>([]);
  const sheen = ref(false);
  const burst = ref(0);

  const reach = computed(() =>
    animating.value && holding.value.length > 0 && spinning.value.length > 0 && spinning.value.every(slot => holding.value.includes(slot)),
  );

  let frame = 0;
  let burstTimer: ReturnType<typeof setTimeout> | undefined;
  let finalSlots: Partial<Record<AvatarSlot, string>> = {};
  const stopAt: Partial<Record<AvatarSlot, number>> = {};
  const nextTick: Partial<Record<AvatarSlot, number>> = {};

  function jolt(strong = false) {
    previewEl.value?.animate(
      [{ transform: `translateY(${strong ? 4 : 2}px)` }, { transform: 'none' }],
      { duration: strong ? 240 : 160, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
  }

  function celebrate() {
    const tier = rarity.value;
    if (tier === 'common') return;
    previewEl.value?.animate(
      [{ transform: 'scale(1.07)' }, { transform: 'scale(0.98)' }, { transform: 'none' }],
      { duration: 380, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
    const colors = SHARD_COLORS[tier];
    const rect = previewEl.value?.getBoundingClientRect();
    const room = rect ? Math.max(0, Math.min(rect.left, window.innerWidth - rect.right) - 12) : 80;
    shards.value = Array.from({ length: SHARD_COUNT[tier] }, (_, index) => {
      const angle = (index / SHARD_COUNT[tier]) * Math.PI * 2 + Math.random() * 0.4;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const edge = 1 / Math.max(Math.abs(cos), Math.abs(sin));
      const travel = 24 + Math.random() * (tier === 'legendary' ? 56 : 36);
      return {
        id: index,
        style: {
          'left': `${50 + 50 * edge * cos}%`,
          'top': `${50 + 50 * edge * sin}%`,
          '--x': `${Math.max(-room, Math.min(room, cos * travel))}px`,
          '--y': `${sin * travel}px`,
          '--r': `${Math.round((Math.random() - 0.5) * 540)}deg`,
          '--s': `${4 + Math.round(Math.random() * (tier === 'legendary' ? 6 : 4))}px`,
          '--c': colors[index % colors.length]!,
          '--d': `${Math.round(Math.random() * 90)}ms`,
        },
      };
    });
    sheen.value = tier !== 'rare';
    burst.value += 1;
    clearTimeout(burstTimer);
    burstTimer = setTimeout(() => { shards.value = []; sheen.value = false; }, 1100);
  }

  function randomPart(slot: AvatarSlot) {
    const pool = pools.value[slot].filter(id => id !== shown.value[slot]);
    return pool[Math.floor(Math.random() * pool.length)] || shown.value[slot] || '';
  }

  function finish() {
    animating.value = false;
    revealed.value = true;
    holding.value = [];
  }

  function step(now: number) {
    for (const slot of [...spinning.value]) {
      const stop = stopAt[slot];
      const held = holding.value.includes(slot);
      if (stop !== undefined && now >= stop) {
        shown.value = { ...shown.value, [slot]: finalSlots[slot] };
        spinning.value = spinning.value.filter(item => item !== slot);
        settles[slot] = (settles[slot] || 0) + 1;
        jolt(held);
        continue;
      }
      if (now >= (nextTick[slot] || 0)) {
        shown.value = { ...shown.value, [slot]: randomPart(slot) };
        ticks[slot] = (ticks[slot] || 0) + 1;
        const span = held ? 1200 : 650;
        const progress = stop === undefined ? 0 : Math.min(1, Math.max(0, 1 - (stop - now) / span));
        nextTick[slot] = now + 55 + (held ? 300 : 150) * progress * progress;
      }
    }
    if (spinning.value.length) frame = requestAnimationFrame(step);
    else {
      finish();
      celebrate();
    }
  }

  async function spinTo<T extends { spec: AvatarSpecShape }>(
    rollFn: () => Promise<T | null>,
    slotsToSpin: AvatarSlot[],
  ): Promise<T | null> {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const before = { ...shown.value };
    const startedAt = performance.now();
    revealed.value = false;
    if (!reduce) {
      animating.value = true;
      spinning.value = slotsToSpin;
      for (const slot of slotsToSpin) { delete stopAt[slot]; nextTick[slot] = 0; }
      frame = requestAnimationFrame(step);
    }
    const result = await rollFn();
    if (!result) {
      cancelAnimationFrame(frame);
      spinning.value = [];
      shown.value = before;
      finish();
      return null;
    }
    finalSlots = avatarSpecSlots(result.spec);
    rarity.value = result.spec.rarity;
    if (reduce) {
      shown.value = { ...finalSlots };
      finish();
      return result;
    }
    const tier = result.spec.rarity;
    holding.value = tier === 'epic' || tier === 'legendary'
      ? slotsToSpin.filter(slot => avatarPart(finalSlots[slot])?.rarity === tier)
      : [];
    const order = [...slotsToSpin.filter(slot => !holding.value.includes(slot)), ...holding.value];
    const base = Math.max(performance.now(), startedAt + 520);
    const gap = Math.min(130, 900 / Math.max(slotsToSpin.length, 1));
    const suspense = tier === 'legendary' ? 1000 : 700;
    const free = order.length - holding.value.length;
    order.forEach((slot, index) => {
      const held = index - free;
      stopAt[slot] = base + index * gap + (held >= 0 ? suspense + held * 260 : 0);
    });
    return result;
  }

  function syncShown(spec: AvatarSpecShape | undefined) {
    if (!spec || animating.value) return;
    shown.value = avatarSpecSlots(spec);
    rarity.value = spec.rarity;
  }

  onBeforeUnmount(() => {
    cancelAnimationFrame(frame);
    clearTimeout(burstTimer);
  });

  return { shown, rarity, revealed, animating, spinning, holding, ticks, settles, previewEl, shards, sheen, burst, reach, spinTo, syncShown };
}
