import { describe, it, expect, beforeAll } from 'vitest';
import {
  buildTelegramSecurityAlert,
  hashIp,
  maskEmail,
  requestContext,
  securityAlertChannels,
} from './_securityLog.js';
import { decodeJwtPayload, sessionIdFromToken } from './_adminSessions.js';
import {
  generateBackupCodes,
  hashBackupCode,
  hashOtp,
  safeEqualHex,
} from './_adminTwoFactor.js';
import { buildSecurityAlertEmail } from './_email.js';

function fakeJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.signature`;
}

beforeAll(() => {
  process.env.ADMIN_SECURITY_SECRET = 'unit-test-security-secret';
});

describe('security logging helpers', () => {
  it('masks buyer/admin emails before storing them', () => {
    expect(maskEmail('john.doe@example.com')).toBe('jo***@example.com');
    expect(maskEmail('A@b.co')).toBe('a***@b.co');
    expect(maskEmail('not-an-email')).toBe('no***');
    expect(maskEmail('')).toBe('');
  });

  it('hashes IPs so raw addresses are not the row key', () => {
    const hash = hashIp('203.0.113.10');
    expect(hash).toHaveLength(32);
    expect(hash).toBe(hashIp('203.0.113.10'));
    expect(hash).not.toBe(hashIp('203.0.113.11'));
  });

  it('collects only non-secret request context', () => {
    const context = requestContext({
      headers: {
        'x-forwarded-for': '203.0.113.10, 10.0.0.1',
        'x-vercel-ip-country': 'bf',
        'x-vercel-ip-city': 'Ouagadougou',
        'user-agent': 'Mozilla/5.0',
      },
      url: '/api/admin/login',
      method: 'post',
    });

    expect(context.ip).toBe('203.0.113.10');
    expect(context.country).toBe('BF');
    expect(context.city).toBe('Ouagadougou');
    expect(context.method).toBe('POST');
    expect(JSON.stringify(context)).not.toContain('authorization');
    expect(JSON.stringify(context)).not.toContain('cookie');
  });
});

describe('admin session admission', () => {
  it('reads the session_id from a Supabase access token', () => {
    const token = fakeJwt({ sub: 'user-1', session_id: 'sess-123' });
    expect(sessionIdFromToken(token)).toBe('sess-123');
    expect(decodeJwtPayload(token)?.sub).toBe('user-1');
  });

  it('returns an empty session id for malformed tokens', () => {
    expect(sessionIdFromToken('not-a-jwt')).toBe('');
    expect(sessionIdFromToken('')).toBe('');
    expect(decodeJwtPayload('a.b')).toBeNull();
  });
});

describe('second factor secrets', () => {
  it('hashes OTPs with the server pepper', () => {
    const first = hashOtp('123456', 'user-1');
    expect(first).toBe(hashOtp('123456', 'user-1'));
    expect(first).not.toBe(hashOtp('123456', 'user-2'));
    expect(safeEqualHex(first, hashOtp('123456', 'user-1'))).toBe(true);
    expect(safeEqualHex(first, hashOtp('654321', 'user-1'))).toBe(false);
  });

  it('normalises backup codes before hashing', () => {
    const code = 'AB12C-DE34F';
    expect(hashBackupCode(code)).toBe(hashBackupCode('ab12cde34f'));
    expect(hashBackupCode(code)).toHaveLength(64);
    expect(hashBackupCode(code)).not.toBe(hashBackupCode('AB12C-DE34G'));
  });

  it('generates unique, non-trivial backup codes', () => {
    const codes = generateBackupCodes(8);
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    for (const code of codes) {
      expect(code).toMatch(/^[A-F0-9]{5}-[A-F0-9]{5}$/);
    }
  });
});

describe('security alert email', () => {
  it('escapes untrusted values', () => {
    const mail = buildSecurityAlertEmail({
      type: '<script>alert(1)</script>',
      ip: '203.0.113.10',
      country: 'BF',
      userAgent: '"><img src=x onerror=alert(1)>',
    });

    expect(mail.subject).not.toContain('<script>');
    expect(mail.html).not.toContain('<script>');
    expect(mail.html).not.toContain('<img src=x');
    expect(mail.html).toContain('203.0.113.10');
  });
});

describe('security alert Telegram', () => {
  it('builds a plain-text message with the event context', () => {
    const text = buildTelegramSecurityAlert({
      type: 'admin_login_rate_limited',
      outcome: 'blocked',
      at: '2026-12-16T10:00:00.000Z',
      ip: '203.0.113.10',
      city: 'Ouagadougou',
      country: 'BF',
      email: 'jo***@example.com',
      reason: 'too_many_attempts',
      path: '/api/admin/login',
      method: 'POST',
      details: 'IP bloquée 15 min',
    });

    expect(text).toContain('admin_login_rate_limited');
    expect(text).toContain('203.0.113.10');
    expect(text).toContain('Ouagadougou, BF');
    expect(text).toContain('too_many_attempts');
    expect(text).toContain('jo***@example.com');
    expect(text.length).toBeLessThanOrEqual(3900);
  });

  it('reports configured channels without exposing secrets', () => {
    const previous = {
      email: process.env.ADMIN_ALERT_EMAIL,
      token: process.env.TELEGRAM_BOT_TOKEN,
      chat: process.env.TELEGRAM_CHAT_ID,
    };

    try {
      delete process.env.ADMIN_ALERT_EMAIL;
      delete process.env.TELEGRAM_BOT_TOKEN;
      delete process.env.TELEGRAM_CHAT_ID;
      expect(securityAlertChannels()).toEqual({ email: false, telegram: false });

      process.env.ADMIN_ALERT_EMAIL = 'admin@example.com';
      process.env.TELEGRAM_BOT_TOKEN = '123:secret-token';
      process.env.TELEGRAM_CHAT_ID = '987654';
      const status = securityAlertChannels();
      expect(status).toEqual({ email: true, telegram: true });
      expect(JSON.stringify(status)).not.toContain('secret-token');
    } finally {
      for (const [key, value] of [
        ['ADMIN_ALERT_EMAIL', previous.email],
        ['TELEGRAM_BOT_TOKEN', previous.token],
        ['TELEGRAM_CHAT_ID', previous.chat],
      ]) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });
});
