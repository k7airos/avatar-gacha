<script setup lang="ts">
import type { AvatarSlot, AvatarSpecShape } from '@akairos/avatar-gacha';
import { AVATAR_SLOTS, avatarPart, avatarSpecSlots, renderAvatar } from '@akairos/avatar-gacha';
import { GACHA_RARITY_WEIGHTS } from '~/avatar/gacha-config.ts';
import { AVATAR_INVITE_BONUS } from '~/avatar/growth.ts';

const { t } = useI18n();
const localePath = useLocalePath();
const route = useRoute();
const { slotLabel, partLabel } = useAvatarLabels();

const id = computed(() => String(route.params.id || ''));
const { data, error } = await useAsyncData<{ spec: AvatarSpecShape }>(`share-${id.value}`, () => $fetch(`/api/avatar/share/${id.value}`));

const spec = computed(() => data.value?.spec || null);
const shape = ref<'square' | 'circle'>('square');
const shortId = computed(() => id.value.slice(0, 8).toUpperCase());
const svg = computed(() => (spec.value ? renderAvatar(spec.value, { size: 512, shape: shape.value, title: t('app.title'), clipId: `share-${shortId.value}`, tint: spec.value.tint }) : ''));

const traits = computed(() => {
  if (!spec.value) return [];
  const slots = avatarSpecSlots(spec.value);
  return AVATAR_SLOTS.map((slot: AvatarSlot) => {
    const partId = slots[slot];
    const part = partId ? avatarPart(partId) : undefined;
    return {
      slot,
      slotName: slotLabel(slot),
      partName: partId ? partLabel(partId) : '—',
      rarity: part?.rarity || 'common',
    };
  });
});

const via = computed(() => {
  const value = route.query.via;
  return typeof value === 'string' && /^[a-z0-9]{4,32}$/i.test(value) ? value.toLowerCase() : '';
});
const rollYoursTo = computed(() => {
  const base = localePath('/');
  return via.value ? `${base}?via=${via.value}` : base;
});

if (error.value) setResponseStatus(404);
useHead({ title: t('share.title') });

function download(format: 'svg' | 'png') {
  if (!spec.value) return;
  void exportAvatar(spec.value, format, shape.value, spec.value.tint, `download-${shortId.value}`);
}
</script>

<template>
  <main class="share-page">
    <SiteHeader :show-gallery="true" show-home />

    <template v-if="spec">
      <header class="share-hero">
        <p class="share-hero__eyebrow">{{ t('share.eyebrow') }}</p>
        <h1><span class="share-hero__rarity-name" :class="{ 'is-marked': spec.rarity !== 'common' }">{{ t(`avatar.rarity.${spec.rarity}`) }}</span></h1>
        <p class="share-hero__odds">{{ t('share.odds', { percent: GACHA_RARITY_WEIGHTS[spec.rarity] }) }}</p>
      </header>

      <!-- 分享卡：装裱起来的抽取结果 -->
      <div class="share-card">
        <div class="share-card__art" :class="{ 'is-circle': shape === 'circle' }" v-html="svg" />
        <div class="share-card__meta">
          <span>NO. {{ shortId }}</span>
          <ShapeToggle v-model="shape" compact />
          <span>{{ t(`avatar.rarity.${spec.rarity}`) }}</span>
          <span class="share-card__expiry">{{ t('share.expiryNote') }}</span>
        </div>
      </div>

      <!-- 九大部件配方清单 -->
      <section class="share-traits" :aria-label="t('share.traitsTitle')">
        <h2 class="share-traits__title">{{ t('share.traitsTitle') }}</h2>
        <ul class="share-traits__grid">
          <li v-for="item in traits" :key="item.slot" class="share-trait" :class="`is-${item.rarity}`">
            <span class="share-trait__slot">{{ item.slotName }}</span>
            <span class="share-trait__name">{{ item.partName }}</span>
          </li>
        </ul>
      </section>

      <div class="share-cta">
        <p class="share-cta__pitch">{{ t('share.pitch') }}</p>
        <div class="share-cta__actions">
          <NuxtLink class="portal-button portal-button--accent family-action" :to="rollYoursTo">{{ t('share.rollYours') }}</NuxtLink>
          <button type="button" class="portal-button family-action" @click="download('png')">PNG</button>
          <button type="button" class="portal-button family-action" @click="download('svg')">SVG</button>
        </div>
        <p class="share-cta__invite">{{ t('growth.inviteDesc', { count: AVATAR_INVITE_BONUS }) }}</p>
      </div>

      <AvatarStrip :count="14" />
    </template>

    <div v-else-if="error" class="portal-message is-error" role="alert">
      <p>{{ t('share.notFound') }}</p>
      <NuxtLink class="portal-button family-action" :to="rollYoursTo">{{ t('share.rollYours') }}</NuxtLink>
    </div>
  </main>
</template>
