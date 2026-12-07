<script setup lang="ts">
import type { AvatarRarity, AvatarSlot, AvatarSpecShape } from '@akairos/avatar-gacha';
import {
  AVATAR_BRAND,
  AVATAR_PARTS,
  AVATAR_SET_BY_ID,
  AVATAR_SETS,
  AVATAR_SLOTS,
  avatarPart,
  avatarSetPool,
  avatarSpecSlots,
  renderAvatar,
} from '@akairos/avatar-gacha';
import { GACHA_LOCK_COST, GACHA_PITY, GACHA_RARITY_WEIGHTS } from '~/avatar/gacha-config.ts';
import { AVATAR_INVITE_BONUS } from '~/avatar/growth.ts';
import type { GuestLastRoll, GuestState } from '~/types/guest';

// 抽头像：左侧展示标本与导出，右侧控制卡池、保底进度、9槽锁定与抽取。
const props = defineProps<{ initial: GuestState }>();
const { t, locale } = useI18n();
const { guestFetch } = useGuestApi();
const { slotLabel, partLabel: formatPartLabel, setLabel } = useAvatarLabels();
const { copied, copy } = useClipboardCopy();
const route = useRoute();

const PLAY_SET_KEY = 'avatar-gacha-play-set';
const FEEDBACK_KEY = 'avatar-gacha-feedback';
const HISTORY_KEY = 'avatar-gacha-history';
const LUCKY_PRESETS = [AVATAR_BRAND, '#F0447B', '#F59BC0', '#FF9A3C', '#2FB98C', '#3B82F6', '#12141A'];
const FEEDBACK_OPTIONS = [
  { key: 'initial_rolls', label: 'avatar.feedbackInit' },
  { key: 'invite_bonus', label: 'avatar.feedbackBonus' },
] as const;

// 为套装按钮预渲染 24px 封面徽章。
const setIcons: Record<string, string> = Object.fromEntries(AVATAR_SETS.map(set => {
  const coverId = set.cover || set.members[0];
  const part = avatarPart(coverId);
  const spec = part
    ? (part.slot === 'palette' ? { palette: part.id } : { parts: { [part.slot]: part.id }, palette: 'pal-note' })
    : {};
  return [set.id, renderAvatar(spec, { size: 24, frame: false })];
}));

const setIds = ref<string[]>([]);
const activePool = computed(() => (setIds.value.length ? avatarSetPool(setIds.value) : null));
const {
  lastRoll, locked, balance, remaining, pity, cost, affordable, rolling, error,
  toggleLock, unlockAll, roll, syncState,
} = useGuestRoll(() => props.initial, () => setIds.value);
defineExpose({ syncState });

function chooseSet(id: string) {
  const next = id ? (setIds.value.includes(id) ? setIds.value.filter(item => item !== id) : [...setIds.value, id]) : [];
  if (next.join() === setIds.value.join()) return;
  setIds.value = next;
  const pool = activePool.value;
  const slots = lastRoll.value ? avatarSpecSlots(lastRoll.value.spec) : {};
  if (pool) locked.value = locked.value.filter(slot => pool.has(slots[slot] || ''));
  try { localStorage.setItem(PLAY_SET_KEY, next.join(',')); } catch { /* 隐私模式静默跳过 */ }
}

const pools = computed(() => {
  const allowed = activePool.value;
  return Object.fromEntries(AVATAR_SLOTS.map(slot => [
    slot,
    AVATAR_PARTS.filter(part => part.slot === slot && (!allowed || allowed.has(part.id))).map(part => part.id),
  ])) as Record<AvatarSlot, string[]>;
});

const {
  shown, rarity, revealed, animating, spinning, ticks, settles,
  previewEl, shards, sheen, burst, reach, spinTo,
} = useSlotMachine(lastRoll.value?.spec, pools);

// 本次会话历史胶片（最多保留 10 条）：点击缩略图可临时切回对比、下载或分享。
const history = ref<GuestLastRoll[]>(lastRoll.value ? [lastRoll.value] : []);
const viewingRollId = ref<string | null>(null);
const viewedRoll = computed(() => {
  if (!viewingRollId.value || viewingRollId.value === lastRoll.value?.rollId) return lastRoll.value;
  return history.value.find(item => item.rollId === viewingRollId.value) ?? lastRoll.value;
});
const isViewingLatest = computed(() => !viewedRoll.value || viewedRoll.value.rollId === lastRoll.value?.rollId);

function pushHistory(item: GuestLastRoll) {
  const next = [item, ...history.value.filter(entry => entry.rollId !== item.rollId)].slice(0, 10);
  history.value = next;
  try { sessionStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch { /* 静默跳过 */ }
}

function selectHistory(item: GuestLastRoll) {
  if (animating.value) return;
  viewingRollId.value = item.rollId === lastRoll.value?.rollId ? null : item.rollId;
}

const feedbackSent = ref<string[]>([]);
const feedbackThanks = ref(false);
function onKeyDown(event: KeyboardEvent) {
  if (event.code !== 'Space' || event.repeat || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  const tag = (event.target as HTMLElement | null)?.tagName;
  if (tag && ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(tag)) return;
  if (busy.value || !affordable.value) return;
  event.preventDefault();
  void start();
}

onMounted(() => {
  const fromQuery = typeof route.query.set === 'string' ? route.query.set : '';
  let stored = '';
  try { stored = localStorage.getItem(PLAY_SET_KEY) || ''; } catch { /* 静默 */ }
  const storedIds = stored.split(',').filter(id => AVATAR_SET_BY_ID[id]);
  setIds.value = AVATAR_SET_BY_ID[fromQuery] ? [fromQuery] : storedIds;
  feedbackSent.value = readStorageList(FEEDBACK_KEY);
  try {
    const raw = sessionStorage.getItem(HISTORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as GuestLastRoll[];
      if (Array.isArray(parsed)) {
        const merged = lastRoll.value ? [lastRoll.value, ...parsed] : parsed;
        const seen = new Set<string>();
        history.value = merged.filter(item => item?.rollId && item?.spec && !seen.has(item.rollId) && seen.add(item.rollId)).slice(0, 10);
      }
    }
  }
  catch { /* 静默 */ }
  window.addEventListener('keydown', onKeyDown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown);
});

const isDev = import.meta.dev;
const toppingUp = ref(false);
async function devTopup(amount = 50) {
  if (!isDev || toppingUp.value) return;
  toppingUp.value = true;
  try {
    const res = await guestFetch<{ ok: boolean; balance: number; remainingToday: number }>('/api/avatar/dev-topup', { body: { amount } });
    if (res?.ok) syncState({ balance: res.balance, remainingToday: res.remainingToday });
  }
  catch { /* 静默 */ }
  finally { toppingUp.value = false; }
}

const lucky = ref(props.initial.luckyColor || AVATAR_BRAND);
async function pickLucky(color: string) {
  const next = color.toUpperCase();
  if (next === lucky.value) return;
  lucky.value = next;
  try { await guestFetch('/api/avatar/lucky', { body: { color: next } }); }
  catch { /* 静默 */ }
}
const shape = ref<'square' | 'circle'>('square');

// 展示区的最终部件与稀有度：滚动时显示老虎机动画，停稳后切至所选历史或最新抽取。
const displaySlots = computed<Partial<Record<AvatarSlot, string>>>(() => (
  animating.value || isViewingLatest.value
    ? shown.value
    : avatarSpecSlots(viewedRoll.value!.spec)
));
const displayRarity = computed<AvatarRarity>(() => (
  animating.value || isViewingLatest.value
    ? rarity.value
    : viewedRoll.value!.spec.rarity
));
const currentSpec = computed<AvatarSpecShape | null>(() => {
  if (!displaySlots.value.face) return null;
  const { palette = '', ...rest } = displaySlots.value;
  return { v: 1, seed: '', parts: rest as Record<string, string>, palette, rarity: displayRarity.value };
});
const previewSvg = computed(() => (currentSpec.value
  ? renderAvatar(currentSpec.value, { shape: shape.value, frame: revealed.value && !animating.value, title: t('avatar.previewLabel'), clipId: 'roller-avatar-circle', tint: lucky.value })
  : ''));

const canLock = computed(() => Boolean(lastRoll.value) && !animating.value);
const busy = computed(() => rolling.value || animating.value);
const odds = computed(() => GACHA_RARITY_WEIGHTS[displayRarity.value]);
const lockedAtRoll = ref<AvatarSlot[]>([]);
const settled = computed(() => Boolean(viewedRoll.value) && revealed.value && !animating.value);
const partRarity = (slot: AvatarSlot) => avatarPart(displaySlots.value[slot])?.rarity;
const partLabel = (slot: AvatarSlot) => (displaySlots.value[slot] ? formatPartLabel(displaySlots.value[slot]!) : '—');
const topSlots = computed(() => (settled.value && displayRarity.value !== 'common' ? AVATAR_SLOTS.filter(slot => partRarity(slot) === displayRarity.value) : []));
const lockSource = computed(() => {
  if (!isViewingLatest.value) return '';
  const slot = topSlots.value.find(item => lockedAtRoll.value.includes(item));
  return slot ? partLabel(slot) : '';
});
const lockCostOf = (slot: AvatarSlot) => GACHA_LOCK_COST[partRarity(slot) || 'common'];

// 保底进度条数据。
const toEpic = computed(() => Math.max(1, GACHA_PITY.epicAt - pity.value.epic));
const toLegendary = computed(() => Math.max(1, GACHA_PITY.legendaryAt - pity.value.legendary));
const pityPercent = computed(() => Math.min(100, Math.round((pity.value.legendary / GACHA_PITY.legendaryAt) * 100)));
const pityCharged = computed(() => pityPercent.value >= 65);

const specimenCode = computed(() => (viewedRoll.value ? `NO. ${viewedRoll.value.rollId.slice(0, 8).toUpperCase()}` : 'READY'));

async function start() {
  if (busy.value || !affordable.value) return;
  viewingRollId.value = null;
  const slots = AVATAR_SLOTS.filter(slot => !(lastRoll.value && locked.value.includes(slot)));
  const lockedNow = AVATAR_SLOTS.filter(slot => !slots.includes(slot));
  const result = await spinTo(roll, slots);
  if (result) {
    lockedAtRoll.value = lockedNow;
    pushHistory({ rollId: result.rollId, spec: result.spec });
  }
}

// 整行点击锁定（仅针对最新抽取结果；历史预览模式下点锁定会切回最新并锁定对应槽位吗？按语义历史预览时保持只读锁定或禁用，提示用户）。
function onRowClick(slot: AvatarSlot) {
  if (!canLock.value || !isViewingLatest.value) return;
  toggleLock(slot);
}

const countEl = ref<HTMLElement | null>(null);
const deltas = ref<{ id: number; text: string; up: boolean }[]>([]);
let deltaId = 0;
watch(balance, (next, prev) => {
  const diff = next - prev;
  if (!diff || !import.meta.client) return;
  const id = ++deltaId;
  deltas.value = [...deltas.value, { id, text: diff > 0 ? `+${diff}` : `−${-diff}`, up: diff > 0 }];
  setTimeout(() => { deltas.value = deltas.value.filter(item => item.id !== id); }, 900);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  countEl.value?.animate(
    [{ transform: `translateY(${diff > 0 ? -3 : 3}px) scale(1.12)` }, { transform: 'none' }],
    { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
  );
});

const shareable = computed(() => Boolean(viewedRoll.value && !viewedRoll.value.expired));
const shareLabel = computed(() => (shareable.value ? t('avatar.shareResult') : t('growth.inviteCopy')));
function share() {
  const via = props.initial.inviteCode ? `?via=${props.initial.inviteCode}` : '';
  const path = shareable.value ? `/r/${viewedRoll.value!.rollId}/${via}` : `/${via}`;
  const url = `${window.location.origin}${path}`;
  const text = shareable.value
    ? t('avatar.shareText', { rarity: t(`avatar.rarity.${viewedRoll.value!.spec.rarity}`), url })
    : t('avatar.inviteText', { count: AVATAR_INVITE_BONUS, url });
  void copy(text);
}

function sendFeedback(key: string) {
  if (feedbackSent.value.includes(key)) return;
  feedbackSent.value = [...feedbackSent.value, key];
  writeStorageList(FEEDBACK_KEY, feedbackSent.value);
  feedbackThanks.value = true;
  if (import.meta.client) trackPulseEvent(`feedback:${key}`);
}

function download(format: 'svg' | 'png') {
  if (!currentSpec.value || animating.value) return;
  void exportAvatar(currentSpec.value, format, shape.value, lucky.value);
}

function thumbSvg(item: GuestLastRoll) {
  return renderAvatar(item.spec, { size: 56, shape: shape.value, frame: item.spec.rarity !== 'common', clipId: `hist-${item.rollId.slice(0, 8)}`, tint: lucky.value });
}
</script>

<template>
  <div class="avatar-cabinet" :data-rarity="revealed && viewedRoll ? displayRarity : undefined">
    <div class="avatar-roller">
      <!-- 左侧：粘滞标本展示卡 -->
      <aside class="avatar-roller__stage-card">
        <header class="avatar-roller__card-head">
          <span class="avatar-roller__specimen">{{ specimenCode }}</span>
          <p class="avatar-roller__verdict" aria-live="polite">
            <template v-if="viewedRoll && settled">
              <span :key="viewedRoll.rollId" class="avatar-roller__rarity" :class="`is-${displayRarity}`">{{ t(`avatar.rarity.${displayRarity}`) }}</span>
              <span class="avatar-roller__odds">{{ lockSource ? t('avatar.fromLock', { part: lockSource }) : t('avatar.odds', { percent: odds }) }}</span>
            </template>
            <span v-else-if="reach" class="avatar-roller__odds is-reach">{{ t('avatar.reach') }}</span>
            <span v-else-if="animating" class="avatar-roller__odds">{{ t('avatar.rolling') }}</span>
          </p>
        </header>

        <div v-if="!isViewingLatest && !animating" class="avatar-roller__history-bar">
          <span>{{ t('avatar.historyViewing') }}</span>
          <button type="button" class="avatar-roller__history-back" @click="viewingRollId = null">
            {{ t('avatar.backToLatest') }}
          </button>
        </div>

        <div ref="previewEl" class="avatar-roller__preview" :class="{ 'is-spinning': animating, 'is-reach': reach, 'is-circle': shape === 'circle' }">
          <div v-if="previewSvg" class="avatar-roller__art" v-html="previewSvg" />
          <button v-else type="button" class="avatar-roller__empty-btn" :disabled="busy || !affordable" @click="start">
            <span class="avatar-roller__empty">{{ t('avatar.emptyStage') }}</span>
          </button>
          <span v-if="sheen" :key="`sheen-${burst}`" class="avatar-roller__sheen" aria-hidden="true" />
          <span v-for="shard in shards" :key="`${burst}-${shard.id}`" class="avatar-roller__shard" :style="shard.style" aria-hidden="true" />
        </div>

        <div class="avatar-roller__dock">
          <ShapeToggle v-model="shape" />
          <div class="avatar-roller__dock-actions">
            <button type="button" class="avatar-roller__dock-btn family-action" :disabled="!currentSpec || animating" @click="download('png')">PNG</button>
            <button type="button" class="avatar-roller__dock-btn family-action" :disabled="!currentSpec || animating" @click="download('svg')">SVG</button>
            <button type="button" class="avatar-roller__dock-btn family-action" :disabled="busy" @click="share">
              {{ copied ? t('avatar.shareCopied') : shareLabel }}
            </button>
          </div>
        </div>

        <div class="avatar-roller__lucky" role="radiogroup" :aria-label="t('avatar.luckyColor')">
          <span class="avatar-roller__lucky-label">{{ t('avatar.luckyColor') }}</span>
          <button
            v-for="preset in LUCKY_PRESETS"
            :key="preset"
            type="button"
            class="avatar-roller__swatch family-action"
            :class="{ 'is-active': lucky === preset }"
            :style="{ '--swatch': preset }"
            :aria-checked="lucky === preset"
            role="radio"
            @click="pickLucky(preset)"
          />
          <label class="avatar-roller__swatch avatar-roller__swatch--custom" :class="{ 'is-active': !LUCKY_PRESETS.includes(lucky) }" :style="{ '--swatch': lucky }" :title="t('avatar.luckyCustom')">
            <input type="color" :value="lucky" :aria-label="t('avatar.luckyCustom')" @input="pickLucky(($event.target as HTMLInputElement).value)" />
          </label>
        </div>
      </aside>

      <!-- 右侧：控制台 -->
      <div class="avatar-roller__panel">
        <div class="avatar-roller__wallet">
          <p class="avatar-roller__balance">
            <span>{{ t('avatar.balance') }}</span>
            <span class="avatar-roller__count">
              <strong ref="countEl">{{ balance }}</strong>
              <span v-for="delta in deltas" :key="delta.id" class="avatar-roller__delta" :class="{ 'is-up': delta.up }" aria-hidden="true">{{ delta.text }}</span>
            </span>
            <button
              v-if="isDev"
              type="button"
              class="avatar-roller__dev-btn family-action"
              :title="t('avatar.devTopupTitle')"
              :disabled="toppingUp"
              @click="devTopup(50)"
            >
              +50 DEV
            </button>
          </p>

          <!-- 真实保底进度条 -->
          <div class="avatar-roller__pity" :class="{ 'is-charged': pityCharged }">
            <div class="avatar-roller__pity-text">
              <span>{{ t('avatar.pityEpic', { count: toEpic }) }}</span>
              <span>{{ t('avatar.pityLegendary', { count: toLegendary }) }}</span>
            </div>
            <div class="avatar-roller__pity-track" aria-hidden="true">
              <span class="avatar-roller__pity-fill" :style="{ width: `${pityPercent}%` }" />
            </div>
          </div>
        </div>

        <!-- 套装卡池选择器（带实时迷你预览徽章） -->
        <div class="avatar-roller__pools" role="group" :aria-label="t('avatar.poolLabel')">
          <span class="avatar-roller__pools-label">{{ t('avatar.poolLabel') }}</span>
          <button
            type="button"
            class="avatar-roller__pool"
            :class="{ 'is-active': !setIds.length }"
            :aria-pressed="!setIds.length"
            @click="chooseSet('')"
          >
            {{ t('avatar.poolAll') }}
          </button>
          <button
            v-for="item in AVATAR_SETS"
            :key="item.id"
            type="button"
            class="avatar-roller__pool"
            :class="{ 'is-active': setIds.includes(item.id) }"
            :aria-pressed="setIds.includes(item.id)"
            @click="chooseSet(item.id)"
          >
            <span class="avatar-roller__pool-icon" aria-hidden="true" v-html="setIcons[item.id]" />
            {{ setLabel(item.id) }}
          </button>
        </div>
        <p v-if="setIds.length" class="avatar-roller__pool-hint">
          {{ t('avatar.poolHint', { name: setIds.map(setLabel).join(locale === 'en' ? ', ' : '、') }) }}
        </p>

        <div class="avatar-roller__reels-head">
          <span>{{ t('avatar.lockRowHint') }}</span>
          <button v-if="locked.length > 0 && isViewingLatest" type="button" class="avatar-roller__unlock-all" @click="unlockAll">
            {{ t('avatar.unlockAll', { count: locked.length }) }}
          </button>
        </div>

        <ul class="avatar-roller__reels">
          <li
            v-for="(slot, index) in AVATAR_SLOTS"
            :key="slot"
            class="avatar-reel"
            :class="{
              'is-spinning': spinning.includes(slot),
              'is-reach': reach && spinning.includes(slot),
              'is-locked': lastRoll && isViewingLatest && locked.includes(slot),
              'is-lockable': canLock && isViewingLatest,
            }"
            :style="{ '--i': index }"
            @click="onRowClick(slot)"
          >
            <span class="avatar-reel__slot">{{ slotLabel(slot) }}</span>
            <span class="avatar-reel__window">
              <span :key="`${ticks[slot] || 0}-${settles[slot] || 0}`" class="avatar-reel__value" :class="{ 'is-settle': !spinning.includes(slot) && settles[slot] }">
                <span class="avatar-reel__mark" aria-hidden="true">
                  <span v-if="settled && partRarity(slot)" class="avatar-reel__gem" :class="`is-${partRarity(slot)}`" :title="t(`avatar.rarity.${partRarity(slot)}`)" />
                </span>
                <span class="avatar-reel__name" :class="{ 'is-top': topSlots.includes(slot) }">{{ partLabel(slot) }}</span>
                <span v-if="settled && partRarity(slot)" class="sr-only">{{ t(`avatar.rarity.${partRarity(slot)}`) }}</span>
              </span>
            </span>
            <span class="avatar-reel__lock-wrap">
              <span v-if="settled && isViewingLatest && lockCostOf(slot) > 0 && !locked.includes(slot)" class="avatar-reel__cost">+{{ lockCostOf(slot) }}</span>
              <button
                type="button"
                class="avatar-reel__lock family-action"
                :aria-pressed="Boolean(lastRoll && isViewingLatest && locked.includes(slot))"
                :aria-label="t(locked.includes(slot) ? 'avatar.unlockSlot' : 'avatar.lockSlot', { slot: slotLabel(slot) })"
                :title="canLock ? (locked.includes(slot) ? t('avatar.unlockSlot', { slot: slotLabel(slot) }) : lockCostOf(slot) === 0 ? t('avatar.lockSlotFree', { slot: slotLabel(slot) }) : t('avatar.lockSlotCost', { slot: slotLabel(slot), count: lockCostOf(slot) })) : t('avatar.lockHint')"
                :disabled="!canLock || !isViewingLatest"
                @click.stop="toggleLock(slot)"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="5" y="11" width="14" height="9" />
                  <path v-if="lastRoll && isViewingLatest && locked.includes(slot)" d="M8 11V8a4 4 0 0 1 8 0v3" />
                  <path v-else d="M8 11V8a4 4 0 0 1 7.6-1.8" />
                </svg>
              </button>
            </span>
          </li>
        </ul>

        <div class="avatar-roller__actions">
          <button type="button" class="portal-button portal-button--accent family-action avatar-roller__roll-btn" :disabled="busy || !affordable" @click="start">
            {{ lastRoll ? t('avatar.rollAgain') : t('avatar.roll') }}
            <span class="avatar-roller__cost">{{ t('avatar.cost', { count: cost }) }}</span>
            <kbd class="kbd-hint" aria-hidden="true">Space</kbd>
          </button>
        </div>

        <p v-if="!affordable && !busy" class="avatar-roller__meta is-warn">{{ t('avatar.notEnough', { count: AVATAR_INVITE_BONUS }) }}</p>
        <div v-if="!affordable && !busy" class="avatar-roller__out">
          <button type="button" class="portal-button family-action" @click="share">
            {{ copied ? t('growth.inviteCopied') : t('growth.inviteCopy') }}
          </button>
        </div>

        <div class="avatar-roller__foot">
          <p class="avatar-roller__meta">{{ t('avatar.lockCostHint') }}<template v-if="remaining <= 20"> · {{ t('avatar.dailyCap', { count: remaining }) }}</template></p>
          <div class="avatar-roller__feedback">
            <button
              v-for="item in FEEDBACK_OPTIONS"
              :key="item.key"
              type="button"
              class="avatar-roller__feedback-btn family-action"
              :class="{ 'is-done': feedbackSent.includes(item.key) }"
              :disabled="feedbackSent.includes(item.key)"
              @click="sendFeedback(item.key)"
            >
              {{ feedbackSent.includes(item.key) ? t('avatar.feedbackDone') : t(item.label) }}
            </button>
          </div>
          <p v-if="feedbackThanks" class="avatar-roller__feedback-thanks" role="status">{{ t('avatar.feedbackThanks') }}</p>
        </div>
        <p v-if="error" class="portal-message is-error" role="alert">{{ error }}</p>
      </div>
    </div>

    <!-- 会话历史胶片：对比最近抽到的多只头像，点击回看或下载/分享 -->
    <section v-if="history.length >= 2" class="avatar-filmstrip" :aria-label="t('avatar.recentRolls')">
      <span class="avatar-filmstrip__label">{{ t('avatar.recentRolls') }}</span>
      <div class="avatar-filmstrip__list">
        <button
          v-for="item in history"
          :key="item.rollId"
          type="button"
          class="avatar-filmstrip__item family-action"
          :class="[`is-${item.spec.rarity}`, { 'is-active': viewedRoll?.rollId === item.rollId, 'is-circle': shape === 'circle' }]"
          :aria-pressed="viewedRoll?.rollId === item.rollId"
          :title="`${t(`avatar.rarity.${item.spec.rarity}`)} · NO. ${item.rollId.slice(0, 8).toUpperCase()}`"
          @click="selectHistory(item)"
        >
          <span class="avatar-filmstrip__art" aria-hidden="true" v-html="thumbSvg(item)" />
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.avatar-cabinet {
  scroll-margin-top: 8px;
}

.avatar-roller {
  display: grid;
  grid-template-columns: minmax(220px, 280px) minmax(0, 1fr);
  align-items: start;
  gap: clamp(20px, 3vw, 32px);
}

/* 左侧标本展示卡：直角纸面 + 错位投影，桌面端粘滞跟随 */
.avatar-roller__stage-card {
  position: sticky;
  top: 16px;
  display: grid;
  gap: 12px;
  padding: 14px;
  border: 1px solid var(--ink);
  background: var(--porcelain);
  box-shadow: var(--edge-shadow-strong);
}

.avatar-roller__card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
}

.avatar-roller__specimen {
  color: var(--pewter);
  font-family: var(--font-utility);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.avatar-roller__verdict {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin: 0;
}

.avatar-roller__rarity {
  padding: 0 0.08em;
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 900;
  line-height: 1.2;
}

.avatar-roller__rarity:not(.is-common) {
  background: linear-gradient(transparent 52%, var(--marker) 52%, var(--marker) 92%, transparent 92%) no-repeat 0 0 / 0% 100%;
  animation: avatar-marker 620ms var(--family-ease-in-out) 80ms forwards;
}

.avatar-roller__rarity.is-rare { color: var(--brand); }
.avatar-roller__odds { color: var(--pewter); font-size: 12px; }
.avatar-roller__odds.is-reach { color: var(--brand); font-weight: 700; }

@keyframes avatar-marker { to { background-size: 100% 100%; } }

.avatar-roller__history-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 8px;
  border: 1px solid var(--brand);
  background: var(--brand-wash);
  color: var(--ink);
  font-size: 12px;
  font-weight: 600;
}

.avatar-roller__history-back {
  color: var(--brand);
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.avatar-roller__preview {
  position: relative;
  display: grid;
  aspect-ratio: 1;
  place-items: center;
  border: 1px solid var(--surface-line);
  background: var(--mineral);
  transition: border-color 240ms var(--ease-out), box-shadow 240ms var(--ease-out), border-radius 240ms var(--ease-out);
}

.avatar-roller__preview.is-circle { border-radius: 50%; overflow: hidden; }
.avatar-cabinet[data-rarity="rare"] .avatar-roller__preview { border-color: var(--brand); }
.avatar-cabinet[data-rarity="epic"] .avatar-roller__preview,
.avatar-cabinet[data-rarity="legendary"] .avatar-roller__preview { border-color: var(--ink); }

.avatar-roller__empty-btn {
  display: grid;
  width: 100%;
  height: 100%;
  place-items: center;
  padding: 16px;
  background-image: radial-gradient(color-mix(in srgb, var(--ink) 14%, transparent) 1px, transparent 1px);
  background-size: 12px 12px;
}

.avatar-roller__empty-btn:hover .avatar-roller__empty { color: var(--brand); }
.avatar-roller__empty { color: var(--pewter); font-size: 13px; line-height: 1.7; text-align: center; transition: color var(--family-duration-fast) var(--ease-out); }

.avatar-roller__art,
.avatar-roller__art :deep(svg) { display: block; width: 100%; height: 100%; }
.avatar-roller__art { transition: transform 220ms var(--ease-out), filter 220ms var(--ease-out); }
.avatar-roller__preview.is-spinning .avatar-roller__art { filter: saturate(0.55); transform: scale(0.95); }
.avatar-roller__preview.is-reach { border-color: var(--brand); }
.avatar-roller__preview.is-reach .avatar-roller__art { filter: none; animation: avatar-tremble 90ms steps(2) infinite; }

@keyframes avatar-tremble { 0% { translate: -1px 0; } 100% { translate: 1px 0; } }

.avatar-roller__sheen { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.avatar-roller__sheen::after {
  position: absolute;
  top: -20%;
  bottom: -20%;
  left: -40%;
  width: 36%;
  background: linear-gradient(90deg, transparent, rgb(255 255 255 / 0.6), transparent);
  content: "";
  transform: skewX(-18deg);
  animation: avatar-sheen 720ms var(--family-ease-in-out) 160ms both;
}
@keyframes avatar-sheen { to { translate: 520% 0; } }

.avatar-roller__shard {
  position: absolute;
  width: var(--s);
  height: var(--s);
  background: var(--c);
  outline: 1px solid color-mix(in srgb, var(--ink) 30%, transparent);
  pointer-events: none;
  translate: -50% -50%;
  animation: avatar-shard 760ms cubic-bezier(0.15, 0.7, 0.3, 1) var(--d) both;
}
@keyframes avatar-shard {
  0% { opacity: 1; transform: translate(0, 0) rotate(0) scale(0.2); }
  20% { opacity: 1; transform: translate(calc(var(--x) * 0.35), calc(var(--y) * 0.35)) rotate(calc(var(--r) * 0.3)) scale(1); }
  100% { opacity: 0; transform: translate(var(--x), calc(var(--y) + 14px)) rotate(var(--r)) scale(0.6); }
}

.avatar-roller__dock {
  display: grid;
  gap: 8px;
  padding-top: 4px;
  border-top: 1px solid var(--surface-line);
}

.avatar-roller__dock-actions {
  display: grid;
  grid-template-columns: 1fr 1fr 1.6fr;
  gap: 6px;
}

.avatar-roller__dock-btn {
  min-height: 34px;
  padding: 0 8px;
  border: 1px solid var(--surface-line);
  background: var(--mineral);
  color: var(--ink);
  font-family: var(--font-utility);
  font-size: 12px;
  font-weight: 700;
  transition: border-color var(--family-duration-fast) var(--ease-out), color var(--family-duration-fast) var(--ease-out);
}
.avatar-roller__dock-btn:hover:not(:disabled) { border-color: var(--ink); color: var(--brand); }

.avatar-roller__lucky { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px; }
.avatar-roller__lucky-label { margin-right: 2px; color: var(--pewter); font-size: 12px; }
.avatar-roller__swatch {
  display: inline-block;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 1.5px solid var(--ink);
  background: var(--swatch);
  cursor: pointer;
  transition: box-shadow var(--family-duration-fast) var(--ease-out), translate var(--family-duration-fast) var(--ease-out);
}
.avatar-roller__swatch.is-active { box-shadow: 2px 2px 0 var(--ink); translate: -1px -1px; }
.avatar-roller__swatch--custom { position: relative; overflow: hidden; background: conic-gradient(#ff8a6b, #ffd23f, #9be0c0, #7fb5f2, #ad7aee, #ff8a6b); }
.avatar-roller__swatch--custom input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.avatar-roller__swatch--custom.is-active { background: var(--swatch); }

/* 右侧控制台 */
.avatar-roller__wallet {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  margin-bottom: 14px;
}

.avatar-roller__balance { display: flex; align-items: center; gap: 8px; margin: 0; color: var(--pewter); font-size: 13px; }
.avatar-roller__balance strong { display: inline-block; color: var(--ink); font-family: var(--font-display); font-size: 28px; font-weight: 900; line-height: 1; }
.avatar-roller__count { position: relative; display: inline-block; }

.avatar-roller__dev-btn {
  margin-left: 4px;
  padding: 1px 7px;
  font-size: 11px;
  font-family: var(--font-utility);
  font-weight: 600;
  color: var(--brand);
  background: color-mix(in srgb, var(--brand) 10%, transparent);
  border: 1px dashed var(--brand);
  border-radius: 2px;
}
.avatar-roller__dev-btn:hover:not(:disabled) { background: var(--brand); color: #fff; border-style: solid; }

.avatar-roller__delta {
  position: absolute;
  top: -2px;
  left: calc(100% + 6px);
  color: var(--pewter);
  font-family: var(--font-display);
  font-size: 15px;
  font-weight: 900;
  white-space: nowrap;
  pointer-events: none;
  animation: avatar-delta-down 860ms var(--ease-out) both;
}
.avatar-roller__delta.is-up { color: var(--brand); animation-name: avatar-delta-up; }
@keyframes avatar-delta-down { 0% { opacity: 0; transform: translateY(-6px); } 20% { opacity: 1; } 100% { opacity: 0; transform: translateY(12px); } }
@keyframes avatar-delta-up { 0% { opacity: 0; transform: translateY(6px) scale(0.8); } 20% { opacity: 1; transform: translateY(0) scale(1.1); } 100% { opacity: 0; transform: translateY(-18px) scale(1); } }

.avatar-roller__pity { display: grid; gap: 4px; min-width: 180px; }
.avatar-roller__pity-text { display: flex; gap: 10px; justify-content: flex-end; color: var(--pewter); font-family: var(--font-utility); font-size: 11px; }
.avatar-roller__pity.is-charged .avatar-roller__pity-text { color: var(--brand); font-weight: 700; }
.avatar-roller__pity-track { height: 4px; border: 1px solid var(--surface-line); background: var(--porcelain); overflow: hidden; }
.avatar-roller__pity-fill { display: block; height: 100%; background: var(--ink); transition: width 320ms var(--ease-out), background-color 240ms var(--ease-out); }
.avatar-roller__pity.is-charged .avatar-roller__pity-fill { background: var(--brand); }

.avatar-roller__pools { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 12px; }
.avatar-roller__pools-label { margin-right: 4px; color: var(--pewter); font-size: 13px; }
.avatar-roller__pool {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 32px;
  padding: 0 10px 0 6px;
  border: 1px solid var(--surface-line);
  background: var(--porcelain);
  color: var(--ink-soft);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  transition: border-color var(--family-duration-fast) var(--ease-out), color var(--family-duration-fast) var(--ease-out);
}
.avatar-roller__pool:first-of-type { padding-left: 10px; }
.avatar-roller__pool:hover { border-color: var(--ink); color: var(--ink); }
.avatar-roller__pool.is-active { border-color: var(--ink); background: var(--ink); color: var(--porcelain); }
.avatar-roller__pool-icon { display: inline-block; width: 20px; height: 20px; border: 1px solid var(--surface-line); flex: none; overflow: hidden; }
.avatar-roller__pool-icon :deep(svg) { display: block; width: 100%; height: 100%; }
.avatar-roller__pool-hint { margin: -6px 0 10px; color: var(--pewter); font-size: 12px; line-height: 1.6; }

.avatar-roller__reels-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
  color: var(--pewter);
  font-size: 12px;
}

.avatar-roller__unlock-all {
  padding: 2px 8px;
  border: 1px solid var(--surface-line);
  background: var(--porcelain);
  color: var(--brand);
  font-size: 12px;
  font-weight: 700;
}
.avatar-roller__unlock-all:hover { border-color: var(--brand); }

.avatar-roller__reels { display: grid; margin: 0; padding: 0; border-top: 1px solid var(--surface-line); list-style: none; }

.avatar-reel {
  display: grid;
  grid-template-columns: 4.5em minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding-left: 4px;
  border-bottom: 1px solid var(--surface-line);
  transition: background-color 200ms var(--ease-out), box-shadow 200ms var(--ease-out);
}
.avatar-reel.is-lockable { cursor: pointer; }
.avatar-reel.is-lockable:hover { background: color-mix(in srgb, var(--brand-wash) 45%, transparent); }
.avatar-reel.is-locked { background: color-mix(in srgb, var(--brand-wash) 70%, transparent); }

.avatar-reel__slot { color: var(--pewter); font-size: 13px; }
.avatar-reel__window { display: block; overflow: hidden; height: 24px; }
.avatar-reel__value { display: flex; align-items: center; gap: 8px; overflow: hidden; font-size: 15px; font-weight: 600; line-height: 24px; white-space: nowrap; }
.avatar-reel__name { overflow: hidden; text-overflow: ellipsis; }
.avatar-reel__mark { display: grid; width: 18px; height: 18px; flex: none; place-items: center; }

.avatar-reel__gem {
  width: 9px;
  height: 9px;
  border: 1.5px solid var(--pewter);
  transform: rotate(45deg);
  animation: avatar-gem-pop 360ms cubic-bezier(0.2, 0.8, 0.2, 1.2) calc(var(--i, 0) * 50ms) both;
}
@keyframes avatar-gem-pop { 0% { opacity: 0; transform: rotate(-135deg) scale(0); } 100% { opacity: 1; transform: rotate(45deg) scale(1); } }
.avatar-reel__gem.is-rare { border-color: var(--brand); background: var(--brand); }
.avatar-reel__gem.is-epic { border-color: var(--ink); background: var(--ink); }
.avatar-reel__gem.is-legendary { width: 11px; height: 11px; border-color: var(--ink); background: #FFD23F; }
.avatar-reel__name.is-top { padding: 0 0.1em; background: linear-gradient(transparent 55%, var(--marker) 55%, var(--marker) 92%, transparent 92%); }

.avatar-reel.is-spinning .avatar-reel__value { color: var(--ink-soft); animation: avatar-reel-in 90ms linear; }
.avatar-reel__value.is-settle { animation: avatar-reel-settle 260ms var(--ease-out); }
.avatar-reel.is-locked .avatar-reel__value { color: var(--brand); }
.avatar-reel.is-reach { background: var(--brand-wash); box-shadow: inset 3px 0 0 var(--brand); }
.avatar-reel.is-reach .avatar-reel__slot { padding-left: 8px; color: var(--brand); font-weight: 700; }
.avatar-reel.is-reach .avatar-reel__value { color: var(--brand); }

@keyframes avatar-reel-in { from { transform: translateY(-70%); } to { transform: translateY(0); } }
@keyframes avatar-reel-settle { 0% { transform: translateY(-40%); } 70% { transform: translateY(8%); } 100% { transform: translateY(0); } }

.avatar-reel__lock-wrap { display: inline-flex; align-items: center; gap: 2px; }
.avatar-reel__cost {
  padding: 1px 5px;
  border: 1px solid var(--surface-line);
  background: var(--porcelain);
  color: var(--pewter);
  font-family: var(--font-utility);
  font-size: 11px;
  font-weight: 700;
}

.avatar-reel__lock { display: grid; width: 44px; height: 44px; place-items: center; color: var(--pewter); }
.avatar-reel__lock svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: square; }
.avatar-reel__lock[aria-pressed="true"] { color: var(--brand); }
.avatar-reel__lock[aria-pressed="true"] svg { animation: avatar-lock-snap 240ms cubic-bezier(0.2, 0.8, 0.2, 1.4); }
.avatar-reel__lock[aria-pressed="true"] rect { fill: var(--brand-wash); }
.avatar-reel__lock:disabled { cursor: default; opacity: 0.4; }
@keyframes avatar-lock-snap { 0% { transform: translateY(-3px) scale(1.15); } 60% { transform: translateY(1px) scale(0.95); } 100% { transform: none; } }

.avatar-roller__actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 18px; }
.avatar-roller__roll-btn { min-width: 220px; }
.avatar-roller__cost { margin-left: 4px; font-size: 13px; font-weight: 600; opacity: 0.85; }

.avatar-roller__out { display: flex; gap: 12px; margin-top: 10px; }
.avatar-roller__out .portal-button { min-height: 40px; padding: 0 14px; font-size: 13px; }
.avatar-roller__meta { margin: 4px 0 0; color: var(--pewter); font-size: 12px; line-height: 1.7; }
.avatar-roller__meta.is-warn { margin-top: 10px; color: var(--ink); font-weight: 600; font-size: 13px; }

.avatar-roller__foot { display: grid; gap: 8px; margin-top: 10px; }
.avatar-roller__feedback { display: flex; flex-wrap: wrap; gap: 8px; }
.avatar-roller__feedback-btn {
  min-height: 32px;
  padding: 2px 10px;
  border: 1px dashed var(--surface-line);
  color: var(--pewter);
  font-size: 12px;
  transition: color var(--family-duration-fast) var(--ease-out), border-color var(--family-duration-fast) var(--ease-out);
}
.avatar-roller__feedback-btn:hover:not(:disabled) { border-color: var(--ink); color: var(--ink); }
.avatar-roller__feedback-btn.is-done { border-style: solid; border-color: var(--brand); background: var(--brand-wash); color: var(--brand); cursor: default; opacity: 1; }
.avatar-roller__feedback-thanks { margin: 0; color: var(--brand); font-size: 12px; font-weight: 600; }

/* 会话历史胶片 */
.avatar-filmstrip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
  margin-top: 22px;
  padding: 12px 14px;
  border: 1px solid var(--surface-line);
  background: var(--porcelain);
}

.avatar-filmstrip__label {
  color: var(--pewter);
  font-family: var(--font-utility);
  font-size: 12px;
  font-weight: 600;
}

.avatar-filmstrip__list { display: flex; flex-wrap: wrap; gap: 8px; }
.avatar-filmstrip__item {
  width: 52px;
  height: 52px;
  padding: 2px;
  border: 1px solid var(--surface-line);
  background: var(--mineral);
  transition: transform var(--family-duration-fast) var(--ease-out), border-color var(--family-duration-fast) var(--ease-out), box-shadow var(--family-duration-fast) var(--ease-out);
}
.avatar-filmstrip__item.is-circle { border-radius: 50%; overflow: hidden; }
.avatar-filmstrip__item.is-rare { border-color: color-mix(in srgb, var(--brand) 55%, var(--surface-line)); }
.avatar-filmstrip__item.is-epic { border-color: var(--ink); }
.avatar-filmstrip__item.is-legendary { border-color: #FFD23F; }
.avatar-filmstrip__item:hover { transform: translateY(-2px); border-color: var(--ink); }
.avatar-filmstrip__item.is-active { border-color: var(--ink); box-shadow: 2.5px 2.5px 0 var(--brand); }
.avatar-filmstrip__art,
.avatar-filmstrip__art :deep(svg) { display: block; width: 100%; height: 100%; }

@media (hover: hover) and (pointer: fine) {
  .avatar-reel__lock:not(:disabled):hover { color: var(--ink); }
}

@media (max-width: 720px) {
  .avatar-roller { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .avatar-roller__stage-card { position: static; max-width: 300px; margin: 0 auto; width: 100%; }
}

@media (max-width: 640px) {
  .avatar-roller__pools { overflow-x: auto; flex-wrap: nowrap; padding-bottom: 2px; scrollbar-width: none; }
  .avatar-roller__pools::-webkit-scrollbar { display: none; }
  .avatar-roller__pity { width: 100%; }
  .avatar-roller__pity-text { justify-content: space-between; }
  .avatar-roller__reels { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 10px; }
  .avatar-reel { grid-template-columns: 2.4em minmax(0, 1fr) auto; gap: 4px; }
  .avatar-reel:last-child { grid-column: 1 / -1; }
  .avatar-reel__value { font-size: 14px; }
  .avatar-reel__lock { width: 44px; height: 44px; }
  .avatar-roller__roll-btn { width: 100%; }
}

@media (prefers-reduced-motion: reduce) {
  .avatar-reel__value,
  .avatar-reel.is-spinning .avatar-reel__value,
  .avatar-reel__value.is-settle,
  .avatar-reel__gem,
  .avatar-reel__lock[aria-pressed="true"] svg,
  .avatar-roller__preview.is-reach .avatar-roller__art { animation: none; }
  .avatar-roller__rarity:not(.is-common) { animation: none; background-size: 100% 100%; }
  .avatar-roller__delta, .avatar-roller__sheen, .avatar-roller__shard { display: none; }
}
</style>
