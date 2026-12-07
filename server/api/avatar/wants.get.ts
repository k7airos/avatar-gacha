import { AVATAR_SLOTS, type AvatarSlot } from '@akairos/avatar-gacha/catalog';

// 「我想要更多」投票数：读 Pulse 的事件报告，把 want:<槽位> 的去重访客数映射成槽位计数。
// 投票本身由浏览器通过 Pulse SDK 上报（同一浏览器只投一次，见 useGalleryWants），这里只负责取汇总。
const CACHE_MS = 5 * 60 * 1000;
const EVENT_PREFIX = 'want:';
// 模块级缓存：单机部署，5 分钟内不重复打 Pulse；站点 id 很少变，跟随汇总一起缓存。
let cache: { at: number; counts: Partial<Record<AvatarSlot, number>> } | null = null;
let siteId = '';
// 并发访问合并成一次上游查询；上游失败后暂停重试一分钟。
let pending: Promise<{ counts: Partial<Record<AvatarSlot, number>>; source: string }> | null = null;
let retryAt = 0;

async function loadWants() {
  const config = useRuntimeConfig();
  const host = String(config.pulseHost || '').replace(/\/$/, '');
  const publicId = String(config.pulseWebsiteId || '');
  // read key 只从运行时环境读取，不进 runtimeConfig，避免被打进构建产物。
  const readKey = String(process.env.PULSE_READ_API_KEY || '');
  // source 便于排查：unconfigured 表示缺 host / read key，pulse 表示真的查过。
  if (!host || !readKey) return { counts: {}, source: 'unconfigured' };
  if (cache && Date.now() - cache.at < CACHE_MS) return { counts: cache.counts, source: 'cached' };

  const headers = { 'x-api-key': readKey };
  try {
    // Pulse 的 /v1/websites/:id 用内部站点 id，不是 publicId（ws_…）；
    // read key 已绑定站点时 /v1/websites 只返回它自己，按 publicId 再确认一次取哪条。
    if (!siteId) {
      const list = await $fetch<{ websites?: { id: string; publicId?: string }[] }>(`${host}/v1/websites`, { headers, timeout: 4000, retry: 0 });
      const sites = list.websites || [];
      siteId = (publicId ? sites.find(site => site.publicId === publicId) : sites[0])?.id || '';
      if (!siteId) return { counts: {}, source: 'unconfigured' };
    }
    const res = await $fetch<{ metrics?: { x: string; events?: number; visitors?: number }[] }>(
      `${host}/v1/websites/${siteId}/metrics`,
      { query: { type: 'event', days: 30, limit: 100 }, headers, timeout: 4000, retry: 0 },
    );
    const counts: Partial<Record<AvatarSlot, number>> = {};
    for (const row of res.metrics || []) {
      if (typeof row.x !== 'string' || !row.x.startsWith(EVENT_PREFIX)) continue;
      const slot = row.x.slice(EVENT_PREFIX.length);
      // 只认部件库里的槽位名，其他事件一律忽略。
      if (!(AVATAR_SLOTS as readonly string[]).includes(slot)) continue;
      const value = Number(row.visitors ?? row.events ?? 0);
      if (value > 0) counts[slot as AvatarSlot] = value;
    }
    cache = { at: Date.now(), counts };
    return { counts, source: 'pulse' };
  }
  catch (caught) {
    // Pulse 不可用不影响页面：沿用旧缓存，没缓存就返回空表（按钮照常可用）。
    if (cache) return { counts: cache.counts, source: 'stale' };
    if (import.meta.dev) console.warn('[avatar/wants] pulse query failed', caught);
    return { counts: {}, source: 'error' };
  }
}

export default defineEventHandler(async () => {
  if (Date.now() < retryAt) return { counts: cache?.counts || {}, source: cache ? 'stale' : 'error' };
  if (!pending) {
    pending = loadWants().then(result => {
      if (result.source === 'error' || result.source === 'stale') retryAt = Date.now() + 60_000;
      return result;
    }).finally(() => { pending = null; });
  }
  return pending;
});
