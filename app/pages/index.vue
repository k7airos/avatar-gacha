<script setup lang="ts">
import { AVATAR_PARTS } from '@akairos/avatar-gacha';
import { GACHA_DAILY_REFILL, GACHA_INITIAL_ROLLS, GACHA_RARITY_WEIGHTS } from '~/avatar/gacha-config.ts';
import { AVATAR_INVITE_BONUS } from '~/avatar/growth.ts';
import type { GuestState } from '~/types/guest';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const { guestFetch } = useGuestApi();

const githubEnabled = Boolean(useRuntimeConfig().public.githubEnabled);
const partCount = AVATAR_PARTS.length;
const roller = ref<{ syncState: (state: GuestState | null) => void } | null>(null);

// 手动拉取 state，避免客户端命中 SSR payload 缓存把刚加上的余额覆盖回旧值。
const state = ref<GuestState | null>(null);
const error = ref<unknown>(null);
async function loadState() {
  try {
    const fresh = await $fetch<GuestState>('/api/avatar/state');
    state.value = fresh;
    roller.value?.syncState(fresh);
  }
  catch (caught) {
    error.value = caught;
  }
}

onMounted(async () => {
  if (location.hash === '#play') {
    const align = () => document.getElementById('play')?.scrollIntoView({ block: 'start' });
    await nextTick();
    align();
    setTimeout(align, 300);
  }
});

// 邀请认领：带 ?via= 进站时领取双方奖励；认领后清掉参数避免重复请求。
const inviteNote = ref('');
onMounted(async () => {
  await loadState();
  if (typeof route.query.set === 'string') {
    await nextTick();
    setTimeout(() => document.querySelector('.avatar-roller')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 120);
  }
  const via = String(route.query.via || '').trim().toLowerCase();
  if (!via || !/^[a-z0-9]{4,32}$/.test(via)) return;
  try {
    const { balance } = await guestFetch<{ balance: number }>('/api/avatar/invite', { body: { code: via } });
    inviteNote.value = t('growth.viaNote', { count: AVATAR_INVITE_BONUS });
    roller.value?.syncState({ balance, remainingToday: state.value?.remainingToday ?? 0 });
    await loadState();
  }
  catch (caught) {
    if (guestErrorMessage(caught, '') === 'invite_already') inviteNote.value = t('growth.viaAlready');
  }
  finally {
    const query = { ...route.query };
    delete query.via;
    router.replace({ query });
  }
});

useHead({ title: t('app.title') });
</script>

<template>
  <main class="gacha-page">
    <SiteHeader :user="state?.user ?? null" :github-enabled="githubEnabled" />

    <!-- 首屏：紧凑刊头 + 两行交错画卷，核心抽取台首屏直接入画 -->
    <header class="gacha-hero">
      <div class="gacha-hero__header">
        <p class="gacha-hero__eyebrow">{{ t('app.eyebrow') }}</p>
        <h1 class="gacha-hero__title">{{ t('app.heroTitle') }}</h1>
        <p class="gacha-hero__facts">
          <span>{{ t('app.factTicker', { parts: partCount, odds: GACHA_RARITY_WEIGHTS.legendary, free: GACHA_INITIAL_ROLLS, refill: GACHA_DAILY_REFILL }) }}</span>
        </p>
      </div>

      <div class="gacha-strips" aria-hidden="true">
        <AvatarStrip :salt="0" />
        <AvatarStrip reverse :salt="1" />
      </div>
    </header>

    <!-- 登录回跳 / 邀请到账的一次性提示 -->
    <div v-if="state?.notice?.kind === 'github_login'" class="portal-message is-success" role="status">
      <p>{{ t('growth.noticeGithub', { login: state.notice.login }) }}</p>
      <p v-if="state.notice.bonus && state.notice.bonus > 0">{{ t('growth.noticeGithubBonus', { parts: state.notice.parts, bonus: state.notice.bonus }) }}</p>
    </div>
    <div v-else-if="state?.notice?.kind === 'github_error'" class="portal-message is-error" role="alert">
      <p>{{ t('growth.noticeGithubError') }}</p>
    </div>
    <div v-if="inviteNote" class="portal-message is-success" role="status">
      <p>{{ inviteNote }}</p>
    </div>

    <!-- 核心游玩抽取区 -->
    <section class="gacha-play">
      <AvatarRoller v-if="state" id="play" ref="roller" :initial="state" />
      <div v-else-if="error" class="portal-message is-error" role="alert">
        <p>{{ t('app.stateError') }}</p>
        <button type="button" class="portal-button family-action" @click="loadState">{{ t('app.retry') }}</button>
      </div>

      <InviteCard v-if="state?.inviteCode" :code="state.inviteCode" :invited="state.invited" />
    </section>

    <footer class="gacha-footer">
      <p>{{ t('app.visitorHint') }}</p>
      <p>{{ t('app.footer') }}</p>
    </footer>
  </main>
</template>
