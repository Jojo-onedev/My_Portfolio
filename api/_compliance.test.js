import { describe, expect, it, beforeAll } from 'vitest';
import {
  getWebAuthnConfig,
  normalizePasskey,
  publicPasskey,
  sanitizePasskeyName,
} from './_adminPasskeys.js';
import {
  hashRequesterEmail,
  normalizePrivacyRequest,
  publicPrivacyRequest,
  validatePrivacyRequestInput,
} from './_privacyRequests.js';
import { normalizeOrder } from './_shopOrders.js';
import { TERMS_VERSION } from '../src/data/legal.js';

beforeAll(() => {
  process.env.ADMIN_SECURITY_SECRET = 'unit-test-compliance-secret';
});

describe('WebAuthn passkeys helpers', () => {
  it('falls back to the localhost request origin for local development', () => {
    const config = getWebAuthnConfig({
      headers: {
        host: 'localhost:5173',
        origin: 'http://localhost:5173',
      },
    });
    expect(config.origin).toBe('http://localhost:5173');
    expect(config.rpID).toBe('localhost');
    expect(config.configured).toBe(true);
  });

  it('uses SITE_URL for production origins when WEBAUTHN_* are not set', () => {
    const previous = {
      site: process.env.SITE_URL,
      origin: process.env.WEBAUTHN_ORIGIN,
      rpId: process.env.WEBAUTHN_RP_ID,
    };
    delete process.env.WEBAUTHN_ORIGIN;
    delete process.env.WEBAUTHN_RP_ID;
    process.env.SITE_URL = 'https://bationojonathan.me';

    try {
      const config = getWebAuthnConfig({
        headers: { host: 'preview.vercel.app', origin: 'https://preview.vercel.app' },
      });
      expect(config.origin).toBe('https://bationojonathan.me');
      expect(config.rpID).toBe('bationojonathan.me');
    } finally {
      if (previous.site == null) delete process.env.SITE_URL;
      else process.env.SITE_URL = previous.site;
      if (previous.origin == null) delete process.env.WEBAUTHN_ORIGIN;
      else process.env.WEBAUTHN_ORIGIN = previous.origin;
      if (previous.rpId == null) delete process.env.WEBAUTHN_RP_ID;
      else process.env.WEBAUTHN_RP_ID = previous.rpId;
    }
  });

  it('sanitises passkey names and never exposes the public key', () => {
    expect(sanitizePasskeyName('  Mon iPhone  ')).toBe('Mon iPhone');
    expect(sanitizePasskeyName('   ')).toBe('Passkey');
    expect(sanitizePasskeyName('a'.repeat(100))).toHaveLength(60);

    const passkey = normalizePasskey({
      id: 'cred-1',
      publicKey: 'c2VjcmV0',
      name: '<script>alert(1)</script>',
      transports: ['internal', 'usb'],
      counter: -2,
    });

    expect(passkey.counter).toBe(0);
    expect(passkey.transports).toEqual(['internal', 'usb']);

    const visible = publicPasskey(passkey);
    expect(visible.name).toBe('<script>alert(1)</script>');
    expect(JSON.stringify(visible)).not.toContain('c2VjcmV0');
    expect(visible.publicKey).toBeUndefined();
    expect(visible.counter).toBeUndefined();
  });
});

describe('GDPR privacy requests', () => {
  it('validates buyer request payloads', () => {
    expect(validatePrivacyRequestInput({ email: 'bad', type: 'export' }).ok).toBe(false);
    expect(validatePrivacyRequestInput({ email: 'a@b.co', type: 'share' }).ok).toBe(false);
    expect(
      validatePrivacyRequestInput({ email: 'a@b.co', type: 'export', message: 'x'.repeat(1001) })
        .ok
    ).toBe(false);

    const valid = validatePrivacyRequestInput({
      email: ' Buyer@Example.com ',
      type: 'deletion',
      orderRef: ' CS-123 ',
      message: 'Merci',
      lang: 'en',
    });
    expect(valid.ok).toBe(true);
    expect(valid.value).toEqual({
      email: 'buyer@example.com',
      type: 'deletion',
      orderRef: 'CS-123',
      message: 'Merci',
      lang: 'en',
    });
  });

  it('pseudonymises processed requests while keeping proof of processing', () => {
    const hash = hashRequesterEmail('buyer@example.com');
    expect(hash).toHaveLength(32);
    expect(hashRequesterEmail('BUYER@example.com')).toBe(hash);
    expect(hashRequesterEmail('other@example.com')).not.toBe(hash);

    const pending = normalizePrivacyRequest({
      id: 'req-1',
      email: 'buyer@example.com',
      type: 'export',
      orderRef: 'CS-123',
      message: 'Bonjour',
      status: 'pending',
    });
    expect(publicPrivacyRequest(pending).email).toBe('buyer@example.com');

    const completed = normalizePrivacyRequest({
      ...pending,
      email: '',
      emailHash: hash,
      orderRef: '',
      message: '',
      status: 'completed',
      processedAt: new Date().toISOString(),
      resolutionAction: 'export',
    });
    const visible = publicPrivacyRequest(completed);
    expect(visible.email).toBe('');
    expect(visible.emailHash).toBe(hash);
    expect(visible.orderRef).toBe('');
    expect(visible.message).toBe('');
    expect(JSON.stringify(visible)).not.toContain('buyer@example.com');
  });
});

describe('terms versioning', () => {
  it('pins each order to the terms version accepted at purchase time', () => {
    const order = normalizeOrder({
      sessionId: 'sess-1',
      termsVersion: TERMS_VERSION,
      termsAcceptedAt: '2026-12-16T10:00:00.000Z',
    });

    expect(TERMS_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(order.termsVersion).toBe(TERMS_VERSION);
    expect(order.termsAcceptedAt).toBe('2026-12-16T10:00:00.000Z');

    const legacy = normalizeOrder({ sessionId: 'sess-2' });
    expect(legacy.termsVersion).toBe('');
    expect(legacy.termsAcceptedAt).toBe('');
  });
});
