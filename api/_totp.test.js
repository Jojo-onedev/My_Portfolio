import { describe, it, expect } from 'vitest';
import {
  base32Decode,
  buildOtpauthUri,
  generateTotp,
  generateTotpSecret,
  verifyTotp,
} from './_totp.js';

describe('TOTP (RFC 6238)', () => {
  // Secret from RFC 4226/6238 test vectors (ASCII "12345678901234567890").
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

  it('matches the RFC HOTP/TOTP vectors', () => {
    expect(generateTotp(secret, { time: 59 * 1000 })).toBe('287082');
    expect(generateTotp(secret, { time: 1111111109 * 1000 })).toBe('081804');
    expect(generateTotp(secret, { time: 1234567890 * 1000 })).toBe('005924');
  });

  it('verifies the current code and tolerates one time step', () => {
    const now = 1700000000 * 1000;
    const code = generateTotp(secret, { time: now });

    expect(verifyTotp(secret, code, { time: now })).toBe(true);
    expect(verifyTotp(secret, code, { time: now + 30 * 1000 })).toBe(true);
    expect(verifyTotp(secret, code, { time: now + 5 * 60 * 1000 })).toBe(false);
  });

  it('rejects malformed codes and wrong secrets', () => {
    const now = 1700000000 * 1000;
    const code = generateTotp(secret, { time: now });

    expect(verifyTotp(secret, 'abcdef', { time: now })).toBe(false);
    expect(verifyTotp(secret, '', { time: now })).toBe(false);
    expect(verifyTotp('MFRGGZDFMZTWQ2LK', code, { time: now })).toBe(false);
  });

  it('generates a 160-bit Base32 secret that round-trips', () => {
    const generated = generateTotpSecret();
    expect(generated).toMatch(/^[A-Z2-7]+$/);
    expect(base32Decode(generated)).toHaveLength(20);

    const now = 1700000000 * 1000;
    expect(verifyTotp(generated, generateTotp(generated, { time: now }), { time: now })).toBe(
      true
    );
  });

  it('builds an otpauth URI authenticator apps understand', () => {
    const uri = buildOtpauthUri({
      secret: 'JBSWY3DPEHPK3PXP',
      account: 'admin@example.com',
      issuer: 'J.ADMIN',
    });

    expect(uri.startsWith('otpauth://totp/')).toBe(true);
    expect(uri).toContain('secret=JBSWY3DPEHPK3PXP');
    expect(uri).toContain('issuer=J.ADMIN');
    expect(uri).toContain('digits=6');
  });
});
