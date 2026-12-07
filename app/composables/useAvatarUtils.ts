import type { AvatarSlot, AvatarSpecShape } from '@akairos/avatar-gacha';
import { AVATAR_SET_BY_ID, AVATAR_SLOT_LABELS, avatarPartLabel, renderAvatar } from '@akairos/avatar-gacha';
import { downloadAvatar } from '~/composables/useGuestRoll';

/** 安全读取 localStorage 字符串列表（隐私模式不可用时返回空数组）。 */
export function readStorageList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  }
  catch {
    return [];
  }
}

export function writeStorageList(key: string, values: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(values));
  }
  catch {
    /* 隐私模式写不下也不影响本次交互 */
  }
}

/** 剪贴板复制 + 自动复位状态与定时器清理。 */
export function useClipboardCopy(resetMs = 2000) {
  const copied = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      copied.value = true;
      clearTimeout(timer);
      timer = setTimeout(() => { copied.value = false; }, resetMs);
    }
    catch {
      /* 剪贴板不可用时静默失败 */
    }
  }

  onBeforeUnmount(() => clearTimeout(timer));
  return { copied, copy };
}

/** 部件、槽位、套装多语言标签。 */
export function useAvatarLabels() {
  const { locale } = useI18n();
  const slotLabel = (slot: AvatarSlot) => (locale.value === 'en' ? AVATAR_SLOT_LABELS[slot].en : AVATAR_SLOT_LABELS[slot].zh);
  const partLabel = (id: string) => avatarPartLabel(id, locale.value);
  const setLabel = (id: string) => {
    const set = AVATAR_SET_BY_ID[id];
    return set ? (locale.value === 'en' ? set.name.en : set.name.zh) : id;
  };
  return { slotLabel, partLabel, setLabel };
}

/** 统一导出 PNG / SVG（1024px）。 */
export function exportAvatar(
  spec: AvatarSpecShape,
  format: 'svg' | 'png',
  shape: 'square' | 'circle',
  tint?: string,
  clipId = 'download-avatar-circle',
) {
  return downloadAvatar(
    renderAvatar(spec, { size: 1024, shape, clipId, tint }),
    format,
    `avatar-gacha-${spec.rarity}-${shape}`,
  );
}
