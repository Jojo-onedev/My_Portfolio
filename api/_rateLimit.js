/**
 * Tiny rate limiter shared by the public checkout and admin session endpoints.
 *
 * In production it uses Upstash Redis over its REST API so the limit is shared
 * across every serverless instance. When Upstash is not configured (local dev,
 * preview without secrets) it falls back to an in-memory fixed window, which is
 * still useful but only protects a single instance.
 */

const memoryBuckets = new Map();
const MEMORY_MAX_BUCKETS = 5000;
const throttleMemory = new Map();
const THROTTLE_MAX_BUCKETS = 5000;

function upstashConfig() {
  const url = String(process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  const token = String(process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
  return url && token ? { url, token } : null;
}

/** True when the distributed Upstash backend is configured. */
export function upstashConfigured() {
  return Boolean(upstashConfig());
}

export function resetMemoryRateLimitState() {
  memoryBuckets.clear();
  throttleMemory.clear();
}

export function clientIp(req) {
  const vercelForwarded = String(req.headers?.['x-vercel-forwarded-for'] || '')
    .split(',')[0]
    .trim();
  const realIp = String(req.headers?.['x-real-ip'] || '').trim();
  const forwarded = String(req.headers?.['x-forwarded-for'] || '')
    .split(',')[0]
    .trim();
  return vercelForwarded || realIp || forwarded || req.socket?.remoteAddress || 'unknown';
}

function memoryCounter(namespace, key, windowMs) {
  const now = Date.now();
  const composite = `${namespace}:${key}`;
  let bucket = memoryBuckets.get(composite);

  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    memoryBuckets.set(composite, bucket);
  }

  bucket.count += 1;

  if (memoryBuckets.size > MEMORY_MAX_BUCKETS) {
    for (const [entryKey, entry] of memoryBuckets) {
      if (entry.resetAt <= now) memoryBuckets.delete(entryKey);
    }
  }

  return bucket;
}

function memoryLimit(namespace, key, limit, windowMs) {
  const bucket = memoryCounter(namespace, key, windowMs);
  return {
    allowed: bucket.count <= limit,
    remaining: Math.max(0, limit - bucket.count),
    resetAt: bucket.resetAt,
  };
}

async function upstashIncrement(cfg, namespace, key, windowSeconds) {
  const redisKey = `ratelimit:${namespace}:${key}`;
  const headers = { Authorization: `Bearer ${cfg.token}` };

  const incrResponse = await fetch(`${cfg.url}/incr/${encodeURIComponent(redisKey)}`, {
    method: 'POST',
    headers,
  });
  if (!incrResponse.ok) throw new Error(`upstash_incr_${incrResponse.status}`);

  const incrPayload = await incrResponse.json();
  const count = Number(incrPayload?.result);
  if (!Number.isFinite(count)) throw new Error('upstash_invalid_response');

  // Keep a TTL on the counter. Doing this on every hit (not only the first)
  // avoids a permanent lockout if a single EXPIRE call ever fails.
  await fetch(`${cfg.url}/expire/${encodeURIComponent(redisKey)}/${windowSeconds}`, {
    method: 'POST',
    headers,
  }).catch(() => {});

  return count;
}

async function upstashLimit(cfg, namespace, key, limit, windowSeconds) {
  const count = await upstashIncrement(cfg, namespace, key, windowSeconds);
  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    resetAt: Date.now() + windowSeconds * 1000,
  };
}

async function upstashSetNx(cfg, redisKey, seconds) {
  const response = await fetch(cfg.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(['SET', redisKey, '1', 'NX', 'EX', String(seconds)]),
  });
  if (!response.ok) throw new Error(`upstash_set_${response.status}`);
  const payload = await response.json();
  return payload?.result === 'OK';
}

function memoryThrottle(namespace, key, seconds) {
  const now = Date.now();
  const composite = `${namespace}:${key}`;
  const expiresAt = throttleMemory.get(composite) || 0;
  if (expiresAt > now) return true;

  throttleMemory.set(composite, now + seconds * 1000);

  if (throttleMemory.size > THROTTLE_MAX_BUCKETS) {
    for (const [entryKey, entryExpiresAt] of throttleMemory) {
      if (entryExpiresAt <= now) throttleMemory.delete(entryKey);
    }
  }

  return false;
}

/**
 * Distributed "one action per window" guard. Returns true when the key was
 * already seen during the window (the action must be skipped/throttled).
 */
export async function throttleOnce({ namespace, key, seconds }) {
  const safeSeconds = Math.floor(Number(seconds) || 0);
  if (safeSeconds <= 0) return false;

  const id = String(key || 'unknown');
  const cfg = upstashConfig();

  if (cfg) {
    try {
      const created = await upstashSetNx(cfg, `throttle:${namespace}:${id}`, safeSeconds);
      return !created;
    } catch (error) {
      console.error('Upstash throttle error:', error?.message || error);
    }
  }

  return memoryThrottle(namespace, id, safeSeconds);
}

/**
 * Increment a distributed counter with a TTL and return the new value.
 * Falls back to an in-memory window when Upstash is not configured.
 */
export async function incrementCounter({ namespace, key, windowSeconds }) {
  const windowMs = Math.max(1, Number(windowSeconds) || 60) * 1000;
  const id = String(key || 'unknown');
  const cfg = upstashConfig();

  if (cfg) {
    try {
      return await upstashIncrement(cfg, namespace, id, Math.max(1, Math.round(windowMs / 1000)));
    } catch (error) {
      console.error('Upstash counter error:', error?.message || error);
    }
  }

  return memoryCounter(namespace, id, windowMs).count;
}

/**
 * @returns {Promise<{allowed:boolean, remaining:number, retryAfter:number}>}
 */
export async function rateLimit({ namespace, key, limit, windowSeconds }) {
  const windowMs = Math.max(1, Number(windowSeconds) || 60) * 1000;
  const max = Math.max(1, Number(limit) || 1);
  const id = String(key || 'unknown');

  const cfg = upstashConfig();
  let result;

  if (cfg) {
    try {
      result = await upstashLimit(cfg, namespace, id, max, Math.round(windowMs / 1000));
    } catch (error) {
      console.error('Upstash rate limit error:', error?.message || error);
      result = memoryLimit(namespace, id, max, windowMs);
    }
  } else {
    result = memoryLimit(namespace, id, max, windowMs);
  }

  return {
    allowed: result.allowed,
    remaining: result.remaining,
    retryAfter: Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000)),
  };
}

/**
 * Applies the limit and writes a 429 response when the caller is over quota.
 * Returns true when the request may continue.
 */
export async function enforceRateLimit(req, res, { namespace, limit, windowSeconds, key }) {
  const result = await rateLimit({
    namespace,
    key: key || clientIp(req),
    limit,
    windowSeconds,
  });

  res.setHeader('X-RateLimit-Limit', String(limit));
  res.setHeader('X-RateLimit-Remaining', String(result.remaining));

  if (result.allowed) return true;

  res.setHeader('Retry-After', String(result.retryAfter));
  res.status(429).json({
    error: 'rate_limited',
    message: 'Trop de demandes. Réessayez dans quelques minutes.',
  });
  return false;
}
