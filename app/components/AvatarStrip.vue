<script setup lang="ts">
import type { AvatarPartMeta, AvatarRarity, AvatarSpecShape } from '@akairos/avatar-gacha';
import { AVATAR_PARTS, avatarPart, avatarPartsCompatible, createSeededRng, renderAvatar, rollAvatarSpec } from '@akairos/avatar-gacha';

// 滚动头像带：展示真实合法的头像抽取组合，首尾相接无限横向滚动。
// 画卷负责让访客眼馋并产生抽取欲望：高频穿插史诗与传说头像。
// 高光位不写死编号，而是按稀有度从部件池里挑一件做锚再补全其余槽位——
// 新加部件自动进画卷，也不会因为编号改名而静默失效。

interface StripAvatar {
  key: string;
  svg: string;
  rarity: AvatarRarity;
  shape: 'square' | 'circle';
}

const props = withDefaults(
  defineProps<{ reverse?: boolean; count?: number; salt?: number }>(),
  { count: 12, salt: 0 },
);

// 高光锚候选：按稀有度取全库部件（本站没有会员体系，会员款也进画卷，与线上抽取一致）。
const anchorPools: Record<'rare' | 'epic' | 'legendary', AvatarPartMeta[]> = {
  legendary: AVATAR_PARTS.filter(part => part.rarity === 'legendary'),
  epic: AVATAR_PARTS.filter(part => part.rarity === 'epic'),
  rare: AVATAR_PARTS.filter(part => part.rarity === 'rare'),
};

// 稀有度编排：12 个位置里传说 3 位、史诗 4 位、稀有 3 位，其余自然随机（营销位，比线上 1% 高）。
const HIGHLIGHT_SLOTS: Record<'rare' | 'epic' | 'legendary', number[]> = {
  legendary: [1, 5, 9],
  epic: [2, 4, 7, 11],
  rare: [0, 3, 8],
};

// 画卷按自然日轮换：同一天 SSR 与客户端算出的路径一致（不会 hydration 不一致），
// 隔天则换一批锚点，新加的部件最多十几天内一定会被排上画卷。
const DAY_BUCKET = Math.floor(Date.now() / 86_400_000);

// 返回该位置的档位与「本档内第几位」：后者用来轮换锚点，保证同一档的部件轮流上画卷，
// 不会因为伪随机的巧合让新加的部件永远排不上。
function highlightOf(index: number, salt: number): { tier: 'rare' | 'epic' | 'legendary'; position: number } | null {
  const slot = (index + salt * 3) % 12;
  for (const tier of ['legendary', 'epic', 'rare'] as const) {
    const position = HIGHLIGHT_SLOTS[tier].indexOf(slot);
    if (position >= 0) return { tier, position };
  }
  return null;
}

// 组合是否成立：所有部件两两兼容。锚定高档件后某些槽位可能凑不出兼容项，
// rollAvatarSpec 会退回不兼容的普通件，这里挡掉，避免画卷展示抽不出来的样子。
function compatible(spec: AvatarSpecShape) {
  const parts = [...Object.values(spec.parts), spec.palette].map(id => avatarPart(id)).filter((part): part is AvatarPartMeta => Boolean(part));
  return parts.every((a, i) => parts.every((b, j) => i === j || avatarPartsCompatible(a, b)));
}

const avatars = computed<StripAvatar[]>(() => {
  return Array.from({ length: props.count }, (_, index) => {
    const base = index + props.salt * 137 + (props.reverse ? 100 : 0);
    const seed = `strip-${props.salt}-${index}`;
    const highlight = highlightOf(index, props.salt);

    let spec: AvatarSpecShape | undefined;
    if (highlight) {
      const { tier, position } = highlight;
      const pool = anchorPools[tier];
      // 步长与池长度互质，逐位轮换取锚点：三行画卷里的同档位置不重复，并随日期整体后移。
      const anchor = pool[(DAY_BUCKET + props.salt * 3 + position) * 5 % pool.length]!;
      // 换个随机流重试几次，仍凑不出合法组合就放弃锚定，回到自然随机。
      for (let attempt = 0; attempt < 4 && !spec; attempt++) {
        const rng = createSeededRng(`${seed}-a${attempt}-${base}`);
        const candidate = rollAvatarSpec({ rng, member: true, locked: { [anchor.slot]: anchor.id }, seed });
        if (candidate.rarity === tier && compatible(candidate)) spec = candidate;
      }
    }
    if (!spec) {
      spec = rollAvatarSpec({ rng: createSeededRng(`${seed}-free-${base}`), member: true, seed });
    }

    // 交错呈现方形与圆形头像，直观展示对双形态的天然支持。
    const shape: 'square' | 'circle' = (index + props.salt) % 2 === 1 ? 'circle' : 'square';
    const clipId = `strip-${props.salt}-${props.reverse ? 'r' : 'f'}-${index}`;
    return {
      key: `${index}`,
      svg: renderAvatar(spec, { shape, frame: spec.rarity !== 'common', clipId }),
      rarity: spec.rarity,
      shape,
    };
  });
});

// 复制两份首尾相接，translateX(-50%) 即无缝循环。
const doubled = computed(() => [...avatars.value, ...avatars.value]);
</script>

<template>
  <div class="avatar-strip" :class="{ 'is-reverse': reverse }" aria-hidden="true">
    <div class="avatar-strip__track">
      <span
        v-for="(avatar, i) in doubled"
        :key="`${avatar.key}-${i}`"
        class="avatar-strip__item"
        :class="[`is-${avatar.rarity}`, `is-${avatar.shape}`]"
        v-html="avatar.svg"
      />
    </div>
  </div>
</template>

<style scoped>
.avatar-strip {
  overflow: hidden;
  padding: 8px 0;
  /* 两端柔和透明渐变渐隐，像在无边界展廊中穿梭。 */
  mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent);
}

.avatar-strip__track {
  display: flex;
  gap: 16px;
  width: max-content;
  animation: avatar-strip-scroll 48s linear infinite;
}

.avatar-strip.is-reverse .avatar-strip__track {
  animation-name: avatar-strip-scroll-back;
  animation-duration: 56s;
}

/* 悬停整条带子轻柔暂停，方便用户停下来细看心仪的头像。 */
.avatar-strip:hover .avatar-strip__track {
  animation-play-state: paused;
}

.avatar-strip__item {
  position: relative;
  display: block;
  width: clamp(76px, 8.5vw, 96px);
  height: clamp(76px, 8.5vw, 96px);
  flex: none;
  border: 1px solid var(--surface-line);
  background: var(--porcelain);
  box-shadow: 2px 2px 0 var(--surface-line);
  transition: transform var(--family-duration-fast) var(--ease-out),
              box-shadow var(--family-duration-fast) var(--ease-out);
}

.avatar-strip__item.is-circle {
  border-radius: 50%;
  overflow: hidden;
}

.avatar-strip__item:hover {
  transform: translateY(-4px) scale(1.05);
  z-index: 2;
}

.avatar-strip__item.is-rare {
  border-color: color-mix(in srgb, var(--brand) 50%, var(--surface-line));
  box-shadow: 2px 2px 0 color-mix(in srgb, var(--brand) 35%, transparent);
}

.avatar-strip__item.is-epic {
  border-color: var(--brand);
  box-shadow: 3px 3px 0 var(--ink), 0 0 14px color-mix(in srgb, var(--brand) 32%, transparent);
}

.avatar-strip__item.is-legendary {
  border-color: #FFD23F;
  box-shadow: 3px 3px 0 var(--ink), 0 0 16px rgba(255, 210, 63, 0.45);
}

.avatar-strip__item :deep(svg) {
  display: block;
  width: 100%;
  height: 100%;
}

@keyframes avatar-strip-scroll {
  to { transform: translateX(-50%); }
}

@keyframes avatar-strip-scroll-back {
  from { transform: translateX(-50%); }
  to { transform: translateX(0); }
}

@media (prefers-reduced-motion: reduce) {
  .avatar-strip__track {
    animation: none;
  }
}
</style>
