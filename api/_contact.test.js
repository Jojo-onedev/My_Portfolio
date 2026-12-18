import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildContactTelegramText,
  normalizeContactPayload,
  validateContactPayload,
  verifyTurnstileToken,
} from './_contact.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('contact payload validation', () => {
  const valid = {
    name: 'Ada Lovelace',
    email: 'Ada@Example.com ',
    projectType: 'site-vitrine',
    budget: '500 000 FCFA',
    message: 'Bonjour, je souhaite refaire mon site vitrine.',
    lang: 'fr',
  };

  it('normalizes and accepts a valid submission', () => {
    const data = normalizeContactPayload(valid);
    expect(data.email).toBe('ada@example.com');
    expect(validateContactPayload(data)).toEqual({});
  });

  it('flags missing or malformed fields', () => {
    expect(
      validateContactPayload(
        normalizeContactPayload({ name: '', email: 'nope', projectType: 'inconnu', message: 'court' })
      )
    ).toEqual({
      name: 'required',
      email: 'invalid_email',
      projectType: 'invalid_type',
      message: 'too_short',
    });
  });

  it('rejects overly long messages and accepts every allowed project type', () => {
    const base = normalizeContactPayload(valid);
    expect(validateContactPayload({ ...base, message: 'a'.repeat(5001) }).message).toBe('too_long');
    for (const projectType of ['site-vitrine', 'e-commerce', 'application-web', 'refonte', 'autre']) {
      expect(validateContactPayload({ ...base, projectType })).toEqual({});
    }
  });

  it('keeps honeypot and turnstile fields out of the visible payload', () => {
    const data = normalizeContactPayload({ ...valid, website: 'https://spam.example', turnstileToken: 'tok' });
    expect(data.website).toBe('https://spam.example');
    expect(data.turnstileToken).toBe('tok');
    const text = buildContactTelegramText(data);
    expect(text).toContain('Ada Lovelace');
    expect(text).not.toContain('website');
  });
});

describe('Turnstile verification', () => {
  it('passes through when Turnstile is not configured', async () => {
    expect(await verifyTurnstileToken({ token: '', secret: '' })).toBe(true);
  });

  it('fails closed when a secret is set but the token is missing', async () => {
    expect(await verifyTurnstileToken({ token: '', secret: 'secret' })).toBe(false);
  });

  it('posts the token to Cloudflare and returns the verdict', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    global.fetch = fetchMock;

    const ok = await verifyTurnstileToken({ token: 'token-123', secret: 'secret', ip: '203.0.113.5' });
    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    expect(options.method).toBe('POST');
    const body = new URLSearchParams(options.body);
    expect(body.get('secret')).toBe('secret');
    expect(body.get('response')).toBe('token-123');
    expect(body.get('remoteip')).toBe('203.0.113.5');
  });

  it('returns false on rejected or failed requests', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: false }) });
    expect(await verifyTurnstileToken({ token: 'bad', secret: 'secret' })).toBe(false);

    global.fetch = vi.fn().mockRejectedValue(new Error('network'));
    expect(await verifyTurnstileToken({ token: 'bad', secret: 'secret' })).toBe(false);
  });
});
