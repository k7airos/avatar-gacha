type Bucket = { count: number; resetAt: number };

// 限流桶最多保留一万项，每分钟回收过期项；满载时拒绝新键，避免挤掉旧限额。
const MAX_BUCKETS = 10_000;
const buckets = new Map<string, Bucket>();
let cleanupAt = 0;

// 单节点先用进程内窗口限流；多实例部署时替换为 Redis 实现即可。
export function consumeRateLimit(key: string, limit: number, windowMs: number, now = Date.now()) {
  if (now >= cleanupAt) {
    for (const [bucketKey, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(bucketKey);
    cleanupAt = now + 60_000;
  }
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    if (!current && buckets.size >= MAX_BUCKETS) return { allowed: false, remaining: 0, retryAfter: Math.max(1, Math.ceil((cleanupAt - now) / 1000)) };
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: Math.max(0, limit - 1), retryAfter: 0 };
  }
  if (current.count >= limit) {
    return { allowed: false, remaining: 0, retryAfter: Math.ceil((current.resetAt - now) / 1000) };
  }
  current.count += 1;
  return { allowed: true, remaining: Math.max(0, limit - current.count), retryAfter: 0 };
}
