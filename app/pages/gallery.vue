<script setup lang="ts">
import type { AvatarPartMeta, AvatarRarity, AvatarSlot } from '@akairos/avatar-gacha';
import {
  AVATAR_PART_SETS,
  AVATAR_PARTS,
  AVATAR_RARITIES,
  AVATAR_SET_BY_ID,
  AVATAR_SETS,
  AVATAR_SLOTS,
  avatarPart,
  avatarSetPool,
  createSeededRng,
  rarityRank,
  renderAvatar,
  rollAvatarSpec,
} from '@akairos/avatar-gacha';
import { GACHA_RARITY_WEIGHTS } from '~/avatar/gacha-config.ts';

const { t, locale } = useI18n();
const localePath = useLocalePath();
const { slotLabel, partLabel, setLabel } = useAvatarLabels();

const shape = ref<'square' | 'circle'>('square');
const rarityFilter = ref<'all' | AvatarRarity>('all');

// 按方/圆形态缓存部件缩略图，切换形态时瞬时更新。
const previewsByShape = computed(() => {
  const map: Record<string, string> = {};
  for (const part of AVATAR_PARTS) {
    const spec = part.slot === 'palette'
      ? { palette: part.id, rarity: part.rarity }
      : { parts: { [part.slot]: part.id }, rarity: part.rarity };
    map[part.id] = renderAvatar(spec, { size: 128, shape: shape.value, clipId: `gal-${part.id}` });
  }
  return map;
});

const groups = AVATAR_SLOTS.map(slot => {
  const parts = AVATAR_PARTS
    .filter(part => part.slot === slot)
    .sort((a, b) => rarityRank(b.rarity) - rarityRank(a.rarity));
  const counts = { common: 0, rare: 0, epic: 0, legendary: 0 } as Record<AvatarRarity, number>;
  for (const part of parts) counts[part.rarity]++;
  return { slot, parts, counts };
});

const totalParts = AVATAR_PARTS.length;

// 套装预览支持点击「换一只示例」刷新随机搭配。
const setSeeds = reactive<Record<string, number>>({});
function shuffleSet(setId: string) {
  setSeeds[setId] = (setSeeds[setId] || 0) + 1;
}

const sets = computed(() => AVATAR_SETS.map(set => {
  const pool = avatarSetPool([set.id]);
  const locked: Partial<Record<AvatarSlot, string>> = {};
  for (const id of [...set.members, ...(set.extras || [])]) {
    const part = avatarPart(id);
    if (part && !locked[part.slot]) locked[part.slot] = id;
  }
  const offset = setSeeds[set.id] || 0;
  const spec = rollAvatarSpec({
    rng: createSeededRng(`gallery-set-${set.id}-${offset}`),
    member: true,
    locked,
    pool: part => pool.has(part.id),
    seed: `set-${set.id}-${offset}`,
  });
  return {
    id: set.id,
    name: locale.value === 'en' ? set.name.en : set.name.zh,
    preview: renderAvatar(spec, { size: 256, shape: shape.value, frame: spec.rarity !== 'common', clipId: `set-${set.id}` }),
    parts: [...new Set([...set.members, ...(set.extras || [])])]
      .map(id => avatarPart(id))
      .filter((part): part is AvatarPartMeta => Boolean(part))
      .sort((a, b) => rarityRank(b.rarity) - rarityRank(a.rarity)),
  };
}));

const setPartTotal = new Set(AVATAR_SETS.flatMap(set => [...set.members, ...(set.extras || [])])).size;

type TabKey = 'all' | 'sets' | AvatarSlot;
const tabs = computed(() => [
  { key: 'all' as const, label: t('gallery.all'), total: totalParts },
  { key: 'sets' as const, label: t('gallery.sets'), total: AVATAR_SETS.length },
  ...groups.map(group => ({ key: group.slot, label: slotLabel(group.slot), total: group.parts.length })),
]);
const active = ref<TabKey>(AVATAR_SLOTS[0]);
const visibleGroups = computed(() => {
  const base = active.value === 'all' ? groups : (active.value === 'sets' ? [] : groups.filter(group => group.slot === active.value));
  if (rarityFilter.value === 'all') return base;
  return base
    .map(group => ({ ...group, parts: group.parts.filter(part => part.rarity === rarityFilter.value) }))
    .filter(group => group.parts.length > 0);
});
const allCounts = computed(() => groups.reduce((sum, group) => {
  for (const rarity of AVATAR_RARITIES) sum[rarity] += group.counts[rarity];
  return sum;
}, { common: 0, rare: 0, epic: 0, legendary: 0 } as Record<AvatarRarity, number>));

const activeTitle = computed(() => (active.value === 'all' ? t('gallery.all') : active.value === 'sets' ? t('gallery.sets') : slotLabel(active.value)));
const activeSummary = computed(() => {
  if (active.value === 'sets') return t('gallery.setSummary', { sets: AVATAR_SETS.length, total: setPartTotal });
  if (active.value === 'all') return t('gallery.slotSummary', { total: totalParts, ...allCounts.value });
  const group = groups.find(item => item.slot === active.value)!;
  return t('gallery.slotSummary', { total: group.parts.length, ...group.counts });
});

function onTabKey(event: KeyboardEvent, index: number) {
  const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1
    : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0;
  if (!step) return;
  event.preventDefault();
  const list = [...((event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>('[role="tab"]') || [])];
  const next = list[(index + step + list.length) % list.length];
  next?.focus();
  next?.click();
}

// 部件详情灯箱弹窗：支持方/圆双形态试穿与实时随机搭配。
const inspectedPart = ref<AvatarPartMeta | null>(null);
const modalRollSeed = ref(0);
function openPartModal(part: AvatarPartMeta) {
  inspectedPart.value = part;
  modalRollSeed.value = 0;
}
function closeModal() {
  inspectedPart.value = null;
}

const modalPreview = computed(() => {
  const part = inspectedPart.value;
  if (!part) return null;
  const spec = rollAvatarSpec({
    rng: createSeededRng(`modal-${part.id}-${modalRollSeed.value}`),
    member: true,
    locked: { [part.slot]: part.id },
    seed: `modal-${part.id}-${modalRollSeed.value}`,
  });
  const partSets = (AVATAR_PART_SETS[part.id] || []).filter(id => AVATAR_SET_BY_ID[id]);
  return {
    part,
    sets: partSets,
    square: renderAvatar(spec, { size: 192, shape: 'square', frame: spec.rarity !== 'common', clipId: 'modal-sq' }),
    circle: renderAvatar(spec, { size: 192, shape: 'circle', frame: spec.rarity !== 'common', clipId: 'modal-ci' }),
  };
});

function onModalKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && inspectedPart.value) closeModal();
}

onMounted(() => window.addEventListener('keydown', onModalKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onModalKeydown));

useHead({ title: t('gallery.title') });

const { data: wantsData } = await useAsyncData<{ counts: Partial<Record<AvatarSlot, number>> }>(
  'gallery-wants',
  () => $fetch('/api/avatar/wants').catch(() => ({ counts: {} })),
  { default: () => ({ counts: {} }) },
);
const counts = ref<Partial<Record<AvatarSlot, number>>>({ ...wantsData.value.counts });

const VOTE_KEY = 'avatar-gacha-wants';
const voted = ref<AvatarSlot[]>([]);
onMounted(() => {
  voted.value = readStorageList(VOTE_KEY) as AvatarSlot[];
});

function voteWant(slot: AvatarSlot) {
  if (voted.value.includes(slot)) return;
  voted.value = [...voted.value, slot];
  writeStorageList(VOTE_KEY, voted.value);
  counts.value = { ...counts.value, [slot]: (counts.value[slot] || 0) + 1 };
  if (import.meta.client) trackPulseEvent(`want:${slot}`);
}
</script>

<template>
  <main class="gallery-page">
    <SiteHeader :show-gallery="false" show-home />

    <header class="gallery-hero">
      <h1>{{ t('gallery.heading') }}</h1>
      <p class="gallery-hero__odds">{{ t('gallery.oddsLine', GACHA_RARITY_WEIGHTS) }}</p>
    </header>

    <div class="gallery-layout">
      <div class="gallery-tabs" role="tablist" :aria-label="t('gallery.title')">
        <button
          v-for="(item, index) in tabs"
          :key="item.key"
          type="button"
          role="tab"
          class="gallery-tab"
          :class="{ 'is-active': active === item.key }"
          :aria-selected="active === item.key"
          :aria-controls="`gallery-panel-${item.key}`"
          :tabindex="active === item.key ? 0 : -1"
          @click="active = item.key"
          @keydown="onTabKey($event, index)"
        >
          <span class="gallery-tab__label">{{ item.label }}</span>
          <span class="gallery-tab__count">{{ item.total }}</span>
        </button>
      </div>

      <div :id="`gallery-panel-${active}`" class="gallery-panel" role="tabpanel" tabindex="0">
        <header class="gallery-panel__header">
          <div class="gallery-panel__title">
            <h2>{{ activeTitle }}</h2>
            <p>{{ activeSummary }}</p>
          </div>
          <div class="gallery-panel__tools">
            <ShapeToggle v-model="shape" compact />
            <GalleryWant
              v-if="active !== 'all' && active !== 'sets'"
              :slot="active"
              :count="counts[active] || 0"
              :done="voted.includes(active)"
              @vote="voteWant"
            />
          </div>
        </header>

        <!-- 稀有度筛选栏 -->
        <div v-if="active !== 'sets'" class="gallery-filters" role="group" :aria-label="t('gallery.filterLabel')">
          <button
            type="button"
            class="gallery-filter"
            :class="{ 'is-active': rarityFilter === 'all' }"
            :aria-pressed="rarityFilter === 'all'"
            @click="rarityFilter = 'all'"
          >
            {{ t('gallery.all') }}
          </button>
          <button
            v-for="tier in [...AVATAR_RARITIES].reverse()"
            :key="tier"
            type="button"
            class="gallery-filter"
            :class="[`is-${tier}`, { 'is-active': rarityFilter === tier }]"
            :aria-pressed="rarityFilter === tier"
            @click="rarityFilter = tier"
          >
            {{ t(`avatar.rarity.${tier}`) }}
          </button>
        </div>

        <!-- 套装分页 -->
        <section v-for="set in active === 'sets' ? sets : []" :key="set.id" class="gallery-set">
          <header class="gallery-set__head">
            <span class="gallery-set__preview" :class="{ 'is-circle': shape === 'circle' }" aria-hidden="true" v-html="set.preview" />
            <div class="gallery-set__intro">
              <h3>{{ set.name }}</h3>
              <p>{{ t('gallery.setMembers', { count: set.parts.length }) }}</p>
              <div class="gallery-set__actions">
                <NuxtLink class="gallery-set__roll family-action" :to="`${localePath('/')}?set=${set.id}`">
                  {{ t('gallery.rollThisSet') }}
                </NuxtLink>
                <button type="button" class="gallery-set__shuffle family-action" @click="shuffleSet(set.id)">
                  {{ t('gallery.shuffleSet') }}
                </button>
              </div>
            </div>
          </header>
          <ul class="gallery-grid">
            <li v-for="part in set.parts" :key="part.id">
              <button type="button" class="gallery-card" @click="openPartModal(part)">
                <span class="gallery-card__art" aria-hidden="true" v-html="previewsByShape[part.id]" />
                <span class="gallery-card__name">{{ partLabel(part.id) }}</span>
                <span class="gallery-card__badges">
                  <span class="gallery-card__rarity" :class="`is-${part.rarity}`">{{ t(`avatar.rarity.${part.rarity}`) }}</span>
                </span>
              </button>
            </li>
          </ul>
        </section>

        <!-- 槽位部件分页 -->
        <section v-for="group in visibleGroups" :key="group.slot" class="gallery-slot">
          <div v-if="active === 'all'" class="gallery-slot__title">
            <h3>{{ slotLabel(group.slot) }}</h3>
            <GalleryWant
              :slot="group.slot"
              :count="counts[group.slot] || 0"
              :done="voted.includes(group.slot)"
              @vote="voteWant"
            />
          </div>
          <ul class="gallery-grid">
            <li v-for="part in group.parts" :key="part.id">
              <button type="button" class="gallery-card" @click="openPartModal(part)">
                <span class="gallery-card__art" aria-hidden="true" v-html="previewsByShape[part.id]" />
                <span class="gallery-card__name">{{ partLabel(part.id) }}</span>
                <span class="gallery-card__badges">
                  <span class="gallery-card__rarity" :class="`is-${part.rarity}`">{{ t(`avatar.rarity.${part.rarity}`) }}</span>
                </span>
              </button>
            </li>
          </ul>
        </section>
      </div>
    </div>

    <div class="gallery-cta">
      <NuxtLink class="portal-button portal-button--accent family-action" :to="localePath('/')">
        <span>{{ t('gallery.cta') }}</span>
      </NuxtLink>
    </div>

    <!-- 部件放大试穿灯箱 -->
    <div v-if="modalPreview" class="gallery-modal__backdrop" @click.self="closeModal">
      <div class="gallery-modal" role="dialog" aria-modal="true" :aria-label="partLabel(modalPreview.part.id)">
        <header class="gallery-modal__head">
          <div>
            <p class="gallery-modal__slot">{{ slotLabel(modalPreview.part.slot) }} · <span class="gallery-card__rarity" :class="`is-${modalPreview.part.rarity}`">{{ t(`avatar.rarity.${modalPreview.part.rarity}`) }}</span></p>
            <h3>{{ partLabel(modalPreview.part.id) }}</h3>
          </div>
          <button type="button" class="gallery-modal__close family-action" :aria-label="t('gallery.close')" @click="closeModal">×</button>
        </header>

        <div class="gallery-modal__previews">
          <figure>
            <div class="gallery-modal__art" v-html="modalPreview.square" />
            <figcaption>{{ t('avatar.shapeSquare') }}</figcaption>
          </figure>
          <figure>
            <div class="gallery-modal__art is-circle" v-html="modalPreview.circle" />
            <figcaption>{{ t('avatar.shapeCircle') }}</figcaption>
          </figure>
        </div>

        <div v-if="modalPreview.sets.length" class="gallery-modal__sets">
          <span>{{ t('gallery.belongsToSets') }}</span>
          <NuxtLink
            v-for="setId in modalPreview.sets"
            :key="setId"
            class="gallery-modal__set-link"
            :to="`${localePath('/')}?set=${setId}`"
          >
            {{ setLabel(setId) }}
          </NuxtLink>
        </div>

        <div class="gallery-modal__actions">
          <button type="button" class="portal-button family-action" @click="modalRollSeed++">
            {{ t('gallery.shuffleCombo') }}
          </button>
          <NuxtLink class="portal-button portal-button--accent family-action" :to="localePath('/')">
            {{ t('gallery.cta') }}
          </NuxtLink>
        </div>
      </div>
    </div>
  </main>
</template>
