interface Bucket {
  tokens: number;
  lastRefill: number;
  lastSeen: number;
}

const MAX_KEYS = 2000;
const TTL_MS = 10 * 60 * 1000; // 10 分钟不活跃自动回收，防止内存泄漏
const buckets = new Map<string, Bucket>();

function pruneStaleBuckets(now: number) {
  if (buckets.size < MAX_KEYS) return;
  Array.from(buckets.entries()).forEach(([k, v]) => {
    if (now - v.lastSeen > TTL_MS) {
      buckets.delete(k);
    }
  });
  while (buckets.size >= MAX_KEYS) {
    const oldestKey = buckets.keys().next().value;
    if (!oldestKey) break;
    buckets.delete(oldestKey);
  }
}

/**
 * 带 LRU/TTL 自动回收的内存令牌桶限流器（IP + 轻量设备指纹）
 */
export function checkRateLimit(key: string, maxTokens = 25, refillPerMinute = 12): boolean {
  const now = Date.now();
  pruneStaleBuckets(now);

  const existing = buckets.get(key);
  if (!existing) {
    buckets.set(key, { tokens: maxTokens - 1, lastRefill: now, lastSeen: now });
    return true;
  }

  const elapsedMinutes = (now - existing.lastRefill) / 60000;
  const refilled = Math.min(maxTokens, existing.tokens + elapsedMinutes * refillPerMinute);

  buckets.delete(key);
  if (refilled < 1) {
    buckets.set(key, { tokens: refilled, lastRefill: now, lastSeen: now });
    return false;
  }

  buckets.set(key, {
    tokens: refilled - 1,
    lastRefill: now,
    lastSeen: now,
  });
  return true;
}

export function getRateLimitBucketCount(): number {
  return buckets.size;
}
