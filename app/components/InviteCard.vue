<script setup lang="ts">
import { AVATAR_INVITE_BONUS } from '~/avatar/growth.ts';

// 邀请卡：复制带本人邀请码的链接。朋友第一次通过链接进来抽一次，双方各得次数。
const props = defineProps<{ code: string; invited: number }>();
const { t } = useI18n();
const localePath = useLocalePath();
const { copied, copy } = useClipboardCopy();

function copyInvite() {
  const base = import.meta.client ? window.location.origin : '';
  const url = `${base}${localePath('/')}?via=${props.code}`;
  void copy(t('avatar.inviteText', { count: AVATAR_INVITE_BONUS, url }));
}
</script>

<template>
  <section class="invite-card">
    <div class="invite-card__head">
      <h2>{{ t('growth.inviteTitle') }}</h2>
      <button type="button" class="portal-button family-action" @click="copyInvite">
        {{ copied ? t('growth.inviteCopied') : t('growth.inviteCopy') }}
      </button>
    </div>
    <p class="invite-card__desc">{{ t('growth.inviteDesc', { count: AVATAR_INVITE_BONUS }) }}</p>
    <p class="invite-card__code">
      {{ t('growth.inviteCode') }}
      <code>{{ code }}</code>
    </p>
    <p v-if="invited > 0" class="invite-card__count">{{ t('growth.invitedCount', { count: invited }) }}</p>
  </section>
</template>

<style scoped>
/* 邀请卡：直角线框 + 错位投影，是次数用完后的出路，也是裂变的入口。 */
.invite-card {
  margin-top: 32px;
  padding: 20px 22px;
  border: 1px solid var(--ink);
  background: var(--porcelain);
  box-shadow: var(--edge-shadow-strong);
}

.invite-card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
}

.invite-card__head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 19px;
  font-weight: 900;
  line-height: 1.3;
}

.invite-card__head .portal-button {
  min-height: 40px;
  padding: 0 14px;
  font-size: 13px;
}

.invite-card__desc {
  margin: 10px 0 0;
  color: var(--pewter);
  font-size: 13px;
  line-height: 1.8;
}

/* 邀请码：荧光笔底 + 等宽字体，抄写不歧义。 */
.invite-card__code {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  margin: 10px 0 0;
  color: var(--pewter);
  font-size: 13px;
}

.invite-card__code code {
  padding: 2px 10px;
  background: linear-gradient(transparent 15%, var(--marker) 15%, var(--marker) 90%, transparent 90%);
  color: var(--ink);
  font-family: var(--font-utility);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.14em;
}

.invite-card__count {
  margin: 6px 0 0;
  color: var(--brand);
  font-size: 13px;
  font-weight: 700;
}
</style>
