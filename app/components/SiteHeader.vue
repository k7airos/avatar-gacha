<script setup lang="ts">
import { AVATAR_PARTS } from '@akairos/avatar-gacha';
import type { GuestUser } from '~/types/guest';

withDefaults(
  defineProps<{
    user?: GuestUser | null;
    githubEnabled?: boolean;
    showGallery?: boolean;
    showHome?: boolean;
  }>(),
  { user: null, githubEnabled: false, showGallery: true, showHome: false },
);

const { t, locale } = useI18n();
const localePath = useLocalePath();
const switchLocalePath = useSwitchLocalePath();
const partCount = AVATAR_PARTS.length;
</script>

<template>
  <nav class="gacha-topbar">
    <NuxtLink class="gacha-topbar__brand" :to="localePath('/')">
      <SiteLogo />
      <span class="gacha-topbar__wordmark">{{ t('app.wordmark') }}</span>
    </NuxtLink>
    <div class="gacha-topbar__side">
      <NuxtLink
        v-if="showGallery"
        class="gacha-topbar__gallery family-action"
        :to="localePath('/gallery')"
        :aria-label="`${t('app.galleryLink')} · ${t('app.partsCount', { count: partCount })}`"
      >
        {{ t('app.galleryLink') }}
        <span class="gacha-topbar__badge" :title="t('app.partsCount', { count: partCount })">{{ partCount }}</span>
      </NuxtLink>
      <NuxtLink v-if="showHome" class="gacha-topbar__link" :to="localePath('/')">
        {{ t('gallery.backHome') }}
      </NuxtLink>
      <NuxtLink
        class="lang-toggle family-action"
        :to="switchLocalePath(locale === 'zh' ? 'en' : 'zh')"
        :title="t('app.switchLang')"
        :aria-label="t('app.switchLang')"
      >
        {{ locale === 'zh' ? 'EN' : '中' }}
      </NuxtLink>
      <GithubLogin v-if="githubEnabled || user" :user="user ?? null" :enabled="Boolean(githubEnabled)" />
      <ThemeToggle />
    </div>
  </nav>
</template>
