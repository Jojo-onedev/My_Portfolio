import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CONFIRM_TOKEN_TTL_MS,
  UNSUBSCRIBE_TOKEN_TTL_MS,
  isTokenExpired,
  issueTokens,
} from './_newsletter.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('newsletter tokens', () => {
  it('embeds the issue timestamp and nonce in the token', () => {
    const now = Date.parse('2026-12-17T10:00:00.000Z');
    vi.spyOn(Date, 'now').mockReturnValue(now);

    const tokens = issueTokens('User@Example.com');
    for (const token of [tokens.confirmToken, tokens.unsubscribeToken]) {
      const parts = token.split('.');
      expect(parts).toHaveLength(3);
      expect(parts[0]).toBe(String(now));
      expect(parts[1]).toMatch(/^[0-9a-f]{32}$/);
      expect(parts[2]).toMatch(/^[0-9a-f]{32}$/);
    }
  });

  it('accepts fresh tokens and rejects them after their TTL', () => {
    const now = Date.parse('2026-12-17T10:00:00.000Z');
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const { confirmToken, unsubscribeToken } = issueTokens('user@example.com');

    expect(isTokenExpired(confirmToken, 'confirm', now)).toBe(false);
    expect(isTokenExpired(confirmToken, 'confirm', now + CONFIRM_TOKEN_TTL_MS)).toBe(false);
    expect(isTokenExpired(confirmToken, 'confirm', now + CONFIRM_TOKEN_TTL_MS + 1)).toBe(true);

    expect(isTokenExpired(unsubscribeToken, 'unsubscribe', now + CONFIRM_TOKEN_TTL_MS + 1)).toBe(
      false
    );
    expect(isTokenExpired(unsubscribeToken, 'unsubscribe', now + UNSUBSCRIBE_TOKEN_TTL_MS)).toBe(
      false
    );
    expect(
      isTokenExpired(unsubscribeToken, 'unsubscribe', now + UNSUBSCRIBE_TOKEN_TTL_MS + 1)
    ).toBe(true);
  });

  it('rejects legacy tokens without timestamp and malformed tokens', () => {
    const legacy = `${'a'.repeat(32)}${'b'.repeat(32)}`;
    expect(isTokenExpired(legacy, 'confirm')).toBe(true);
    expect(isTokenExpired('', 'confirm')).toBe(true);
    expect(isTokenExpired('123.abc', 'confirm')).toBe(true);
    expect(isTokenExpired('abc.def.ghi', 'confirm')).toBe(true);
    expect(isTokenExpired(`${Date.now() + 60 * 60 * 1000}.abc.def`, 'confirm')).toBe(true);
  });
});
