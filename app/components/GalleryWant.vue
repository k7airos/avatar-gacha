<script setup lang="ts">
import type { AvatarSlot } from '@akairos/avatar-gacha';

// 部件标题旁的兴趣按钮：点一次即投票（每部位每浏览器一次），人数由服务端从 Pulse 汇总读出。
const props = defineProps<{ slot: AvatarSlot; count: number; done: boolean }>();
defineEmits<{ vote: [slot: AvatarSlot] }>();
const { t } = useI18n();
</script>

<template>
  <span class="gallery-want">
    <button
      type="button"
      class="gallery-want__btn family-action"
      :class="{ 'is-done': props.done }"
      :disabled="props.done"
      :aria-pressed="props.done"
      @click="$emit('vote', props.slot)"
    >
      {{ props.done ? t('gallery.wanted') : t('gallery.wantMore') }}
    </button>
    <span v-if="props.count > 0" class="gallery-want__count">{{ t('gallery.wantCount', { count: props.count }, props.count) }}</span>
  </span>
</template>
