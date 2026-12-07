<script setup lang="ts">
defineProps<{ modelValue: 'square' | 'circle'; compact?: boolean }>();
defineEmits<{ 'update:modelValue': ['square' | 'circle'] }>();
const { t } = useI18n();
const options = ['square', 'circle'] as const;
</script>

<template>
  <div class="shape-toggle" :class="{ 'is-compact': compact }" role="radiogroup" :aria-label="t('avatar.shapeSelect')">
    <button
      v-for="item in options"
      :key="item"
      type="button"
      class="shape-toggle__btn"
      :class="{ 'is-active': modelValue === item }"
      :aria-checked="modelValue === item"
      role="radio"
      @click="$emit('update:modelValue', item)"
    >
      <span v-if="!compact" class="shape-toggle__glyph" :class="`is-${item}`" aria-hidden="true" />
      {{ t(item === 'square' ? 'avatar.shapeSquare' : 'avatar.shapeCircle') }}
    </button>
  </div>
</template>

<style scoped>
.shape-toggle {
  display: inline-flex;
  gap: 6px;
  justify-content: center;
  align-items: center;
  margin: 0 auto;
}

.shape-toggle.is-compact {
  gap: 4px;
  margin: 0;
}

.shape-toggle__btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  font-size: 12px;
  line-height: 1.4;
  color: var(--ink-soft);
  background: var(--porcelain);
  border: 1px solid var(--surface-line);
  cursor: pointer;
  transition: all var(--family-duration-fast) var(--ease-out);
}

.shape-toggle.is-compact .shape-toggle__btn {
  padding: 1px 7px;
  font-size: 11px;
  background: transparent;
  border-radius: 2px;
}

.shape-toggle__btn:hover {
  border-color: var(--ink);
  color: var(--ink);
}

.shape-toggle__btn.is-active {
  background: var(--ink);
  border-color: var(--ink);
  color: var(--porcelain);
  font-weight: 600;
}

.shape-toggle:not(.is-compact) .shape-toggle__btn.is-active {
  box-shadow: 2px 2px 0 var(--brand);
}

.shape-toggle__glyph {
  width: 10px;
  height: 10px;
  border: 1.5px solid currentColor;
  flex: none;
}

.shape-toggle__glyph.is-circle {
  border-radius: 50%;
}
</style>
