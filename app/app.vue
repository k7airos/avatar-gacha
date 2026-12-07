<script setup lang="ts">
import { SITE_LOGO_HREF } from '~/logo.ts';

const { locale } = useI18n();
const colorMode = useColorMode();
const themeColor = computed(() => colorMode.value === 'dark' ? '#0D0F14' : '#F3F4F7');

useHead(() => ({
  htmlAttrs: { lang: locale.value === 'en' ? 'en-US' : 'zh-CN', 'data-ui-density': 'comfortable' },
  meta: [{ name: 'theme-color', content: themeColor.value }],
  // 站点图标：全传说圆形头像，地址带部件指纹，换 logo 后不用手动清缓存。
  link: [
    { rel: 'icon', type: 'image/svg+xml', href: SITE_LOGO_HREF },
    { rel: 'apple-touch-icon', href: SITE_LOGO_HREF },
  ],
}));
</script>

<template>
  <div class="site-root">
    <NuxtPage />
  </div>
</template>
