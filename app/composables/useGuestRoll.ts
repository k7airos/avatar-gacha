import type { AvatarSlot } from '@akairos/avatar-gacha';
import { avatarRollCost, avatarSpecSlots } from '@akairos/avatar-gacha';
import { GACHA_DAILY_CAP, GACHA_LOCK_COST } from '~/avatar/gacha-config.ts';
import { AVATAR_INVITE_BONUS } from '~/avatar/growth.ts';
import type { GuestPity, GuestRoll, GuestState } from '~/types/guest';

// 抽头像的业务状态：最近一次抽取、锁定的槽位、次数余额与今日防刷上限。动画留给组件。
// 余额以服务端为准：任何会改余额的接口（抽取、邀请、GitHub 奖励）返回后都显式调用 syncState，不靠 watch 猜。
export function useGuestRoll(initial: () => GuestState | null, poolSetIds: () => string[] = () => []) {
  const { t } = useI18n();
  const { guestFetch } = useGuestApi();
  // 最近一次抽取；锁定只能来自它。
  const lastRoll = ref(initial()?.lastRoll ?? null);
  const locked = ref<AvatarSlot[]>([]);
  // 次数余额与今日防刷上限剩余；真实值以每次接口返回为准。
  const balance = ref(initial()?.balance ?? 0);
  const remaining = ref(initial()?.remainingToday ?? GACHA_DAILY_CAP);
  const pity = ref<GuestPity>(initial()?.pity ?? { rare: 0, epic: 0, legendary: 0 });
  const rolling = ref(false);
  const error = ref('');

  // 状态同步：邀请奖励、GitHub 登录奖励是别的接口改的余额，调用方拿到最新 state 后调这里。
  // 不在抽取中覆盖，避免抽奖请求已经扣完、旧 state 又把数字弹回去。
  function syncState(state: Pick<GuestState, 'balance' | 'remainingToday'> & Partial<GuestState> | null) {
    if (!state || rolling.value) return;
    balance.value = state.balance;
    remaining.value = state.remainingToday;
    if (state.lastRoll) lastRoll.value = state.lastRoll;
    if (state.pity) pity.value = state.pity;
  }

  // 后端机器码换成中文提示；429 且非每日上限时是通用防刷限流，只提示稍等。
  function message(caught: unknown) {
    const code = guestErrorMessage(caught, '');
    if ((caught as { statusCode?: number })?.statusCode === 429 && code !== 'rate_limited') return t('avatar.errors.too_fast');
    if (code === 'rolls_insufficient') return t('avatar.errors.rolls_insufficient', { count: AVATAR_INVITE_BONUS });
    const known = ['rate_limited', 'roll_not_found', 'lock_invalid', 'lock_full', 'avatar_unavailable', 'set_invalid', 'lock_not_in_set'];
    return known.includes(code) ? t(`avatar.errors.${code}`) : code || t('avatar.errors.avatar_unavailable');
  }

  function toggleLock(slot: AvatarSlot) {
    if (!lastRoll.value) return;
    locked.value = locked.value.includes(slot) ? locked.value.filter(item => item !== slot) : [...locked.value, slot];
  }

  function unlockAll() {
    locked.value = [];
  }

  // 本次锁定的部件编号与消耗：基础 1 次，锁定部件按稀有度多扣。
  const lockedIds = computed(() => {
    const slots = lastRoll.value ? avatarSpecSlots(lastRoll.value.spec) : {};
    return locked.value.map(slot => slots[slot]).filter(Boolean) as string[];
  });
  const cost = computed(() => avatarRollCost(lockedIds.value, GACHA_LOCK_COST));
  const affordable = computed(() => balance.value >= cost.value);

  /** 抽一次；成功返回新抽取，失败返回 null 并写入错误。 */
  async function roll(): Promise<GuestRoll | null> {
    if (rolling.value) return null;
    rolling.value = true;
    error.value = '';
    try {
      const locks = lockedIds.value;
      // 卡池随请求走：空数组表示全库，否则只抽这些套装（可多选）。
      const sets = poolSetIds();
      const body = {
        ...(lastRoll.value && locks.length ? { locks, fromRollId: lastRoll.value.rollId } : {}),
        ...(sets.length ? { sets } : {}),
      };
      const result = await guestFetch<GuestRoll>('/api/avatar/roll', { body });
      lastRoll.value = { rollId: result.rollId, spec: result.spec };
      balance.value = result.balance;
      remaining.value = result.remainingToday;
      if (result.pity) pity.value = result.pity;
      // 抽中事件上报 Pulse（rarity 便于看稀有度分布）。
      if (import.meta.client) trackPulseEvent('roll', { rarity: result.spec.rarity });
      return result;
    }
    catch (caught) {
      error.value = message(caught);
      // 只有每日上限才清零今日剩余；点太快的限流过一会儿就恢复。
      if (guestErrorMessage(caught, '') === 'rate_limited') remaining.value = 0;
      return null;
    }
    finally { rolling.value = false; }
  }

  return { lastRoll, locked, balance, remaining, pity, cost, affordable, rolling, error, toggleLock, unlockAll, roll, syncState };
}

/** 导出头像文件：SVG 原样，PNG 用 canvas 栅格化（1024px）。只在浏览器调用。 */
export async function downloadAvatar(svg: string, format: 'svg' | 'png', filename: string) {
  const save = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement('a'), { href: url, download: `${filename}.${format}` });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const svgBlob = new Blob([svg], { type: 'image/svg+xml' });
  if (format === 'svg') return save(svgBlob);
  const image = new Image();
  const source = URL.createObjectURL(svgBlob);
  try {
    image.src = source;
    await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 });
    canvas.getContext('2d')!.drawImage(image, 0, 0, 1024, 1024);
    const png = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    if (png) save(png);
  }
  finally { URL.revokeObjectURL(source); }
}
