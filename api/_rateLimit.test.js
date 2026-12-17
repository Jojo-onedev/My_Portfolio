import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  incrementCounter,
  rateLimit,
  resetMemoryRateLimitState,
  throttleOnce,
  upstashConfigured,
} from './_rateLimit.js';

const originalEnv = {
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
};
const originalFetch = global.fetch;

beforeEach(() => {
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  resetMemoryRateLimitState();
  global.fetch = vi.fn();
});

afterEach(() => {
  vi.restoreAllMocks();
  global.fetch = originalFetch;
});

afterAll(() => {
  if (originalEnv.url === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
  else process.env.UPSTASH_REDIS_REST_URL = originalEnv.url;
  if (originalEnv.token === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
  else process.env.UPSTASH_REDIS_REST_TOKEN = originalEnv.token;
});

function enableUpstash() {
  process.env.UPSTASH_REDIS_REST_URL = 'https://example.upstash.io';
  process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token';
}

describe('rate limiter', () => {
  it('uses an in-memory fallback when Upstash is not configured', async () => {
    expect(upstashConfigured()).toBe(false);

    const first = await rateLimit({
      namespace: 'test:memory',
      key: 'ip-1',
      limit: 2,
      windowSeconds: 60,
    });
    const second = await rateLimit({
      namespace: 'test:memory',
      key: 'ip-1',
      limit: 2,
      windowSeconds: 60,
    });
    const third = await rateLimit({
      namespace: 'test:memory',
      key: 'ip-1',
      limit: 2,
      windowSeconds: 60,
    });

    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(true);
    expect(third.allowed).toBe(false);
    expect(third.retryAfter).toBeGreaterThan(0);
  });

  it('uses Upstash INCR/EXPIRE when configured', async () => {
    enableUpstash();
    expect(upstashConfigured()).toBe(true);
    global.fetch = vi.fn(async (url) => {
      if (String(url).includes('/incr/')) {
        return { ok: true, json: async () => ({ result: 3 }) };
      }
      return { ok: true, json: async () => ({ result: 1 }) };
    });

    const result = await rateLimit({
      namespace: 'test:upstash',
      key: 'ip-1',
      limit: 2,
      windowSeconds: 60,
    });

    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('falls back to memory when Upstash fails', async () => {
    enableUpstash();
    global.fetch = vi.fn().mockRejectedValue(new Error('network down'));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const first = await rateLimit({
      namespace: 'test:fallback',
      key: 'ip-1',
      limit: 1,
      windowSeconds: 60,
    });
    const second = await rateLimit({
      namespace: 'test:fallback',
      key: 'ip-1',
      limit: 1,
      windowSeconds: 60,
    });

    expect(first.allowed).toBe(true);
    expect(second.allowed).toBe(false);
    expect(errorSpy).toHaveBeenCalled();
  });
});

describe('distributed throttleOnce', () => {
  it('only lets the first call through in memory mode', async () => {
    expect(await throttleOnce({ namespace: 'test:throttle', key: 'a', seconds: 60 })).toBe(false);
    expect(await throttleOnce({ namespace: 'test:throttle', key: 'a', seconds: 60 })).toBe(true);
    expect(await throttleOnce({ namespace: 'test:throttle', key: 'b', seconds: 60 })).toBe(false);
  });

  it('ignores non-positive windows', async () => {
    expect(await throttleOnce({ namespace: 'test:throttle', key: 'x', seconds: 0 })).toBe(false);
    expect(await throttleOnce({ namespace: 'test:throttle', key: 'x', seconds: 0 })).toBe(false);
  });

  it('uses Upstash SET NX when configured', async () => {
    enableUpstash();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ result: 'OK' }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ result: null }) });
    global.fetch = fetchMock;

    expect(await throttleOnce({ namespace: 'test:throttle', key: 'a', seconds: 120 })).toBe(false);
    expect(await throttleOnce({ namespace: 'test:throttle', key: 'a', seconds: 120 })).toBe(true);

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toEqual(['SET', 'throttle:test:throttle:a', '1', 'NX', 'EX', '120']);
  });
});

describe('incrementCounter', () => {
  it('counts increments in memory mode', async () => {
    expect(await incrementCounter({ namespace: 'test:counter', key: 'k', windowSeconds: 60 })).toBe(1);
    expect(await incrementCounter({ namespace: 'test:counter', key: 'k', windowSeconds: 60 })).toBe(2);
    expect(await incrementCounter({ namespace: 'test:counter', key: 'other', windowSeconds: 60 })).toBe(1);
  });

  it('returns the Upstash counter value when configured', async () => {
    enableUpstash();
    global.fetch = vi.fn(async (url) => {
      if (String(url).includes('/incr/')) {
        return { ok: true, json: async () => ({ result: 7 }) };
      }
      return { ok: true, json: async () => ({ result: 1 }) };
    });

    expect(await incrementCounter({ namespace: 'test:counter', key: 'k', windowSeconds: 600 })).toBe(7);
  });
});
