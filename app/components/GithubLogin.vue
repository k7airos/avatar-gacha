<script setup lang="ts">
import type { GuestUser } from '~/types/guest';

// GitHub 登录入口：登录后显示账号与贡献者徽章。
// 贡献部件的作者在登录时按件数发放大量抽取次数（见服务端 github/callback）。
defineProps<{ user: GuestUser | null; enabled: boolean }>();
const { t } = useI18n();
</script>

<template>
  <div class="github-login">
    <template v-if="user">
      <img class="github-login__avatar" :src="`https://github.com/${user.login}.png?size=96`" :alt="`@${user.login}`" width="28" height="28" loading="lazy">
      <span class="github-login__name">@{{ user.login }}</span>
      <span v-if="user.contributorParts > 0" class="github-login__badge" :title="t('growth.contributorBadge', { count: user.contributorParts })">
        {{ t('growth.contributorBadge', { count: user.contributorParts }) }}
      </span>
    </template>
    <a v-else-if="enabled" class="portal-button family-action" href="/api/auth/github">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.1-.75.4-1.25.72-1.54-2.55-.29-5.23-1.28-5.23-5.7 0-1.26.45-2.29 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 2.87-.39c.97 0 1.95.13 2.87.39 2.19-1.49 3.15-1.18 3.15-1.18.62 1.59.23 2.76.11 3.05.73.8 1.18 1.83 1.18 3.09 0 4.43-2.69 5.41-5.25 5.69.41.35.77 1.04.77 2.1 0 1.52-.01 2.74-.01 3.11 0 .3.2.67.8.55A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" /></svg>
      {{ t('growth.githubLogin') }}
    </a>
  </div>
</template>

<style scoped>
.github-login {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  font-size: 14px;
}

.github-login__avatar {
  width: 28px;
  height: 28px;
  border: 1px solid var(--surface-line);
  object-fit: cover;
}

.github-login__name {
  color: var(--ink-soft);
  font-family: var(--font-utility);
  font-weight: 600;
}

/* 贡献者徽章：品牌淡底直角小标签。 */
.github-login__badge {
  padding: 2px 8px;
  border: 1px solid color-mix(in srgb, var(--brand) 35%, var(--hairline));
  background: var(--brand-wash);
  color: var(--ink);
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

.github-login .portal-button {
  min-height: 40px;
  padding: 0 14px;
  font-size: 13px;
  text-decoration: none;
}

.github-login .portal-button svg {
  width: 18px;
  height: 18px;
  fill: currentColor;
}
</style>
