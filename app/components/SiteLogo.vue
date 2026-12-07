<script setup lang="ts">
import { renderSiteLogo } from '~/logo.ts';

// 顶栏品牌标记：与 favicon 同一份 logo（全传说圆形头像）。
// 不写死 SVG 尺寸，交给 CSS 的 --logo-size 控制，窄屏可缩。
const svg = computed(() => renderSiteLogo(undefined, 'site-logo-mark'));
</script>

<template>
  <span class="site-logo" aria-hidden="true" v-html="svg" />
</template>

<style scoped>
.site-logo {
  display: block;
  width: var(--logo-size, 64px);
  height: var(--logo-size, 64px);
  flex: none;
}

.site-logo :deep(svg) {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
