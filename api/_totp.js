import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * Minimal, dependency-free TOTP (RFC 6238) / HOTP (RFC 4226) helpers.
 * Used for the admin second factor so we do not add a runtime dependency.
 */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** Generate a Base32 secret (default 20 bytes = 160 bits, recommended). */
export function generateTotpSecret(bytes = 20) {
  const size = Math.max(10, Math.min(64, Number(bytes) || 20));
  const buffer = randomBytes(size);

  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;

    while (bits >= 5) {
      output += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }

    value &= (1 << bits) - 1;
  }

  if (bits > 0) {
    output += ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

/** Decode a Base32 string into a Buffer. */
export function base32Decode(input) {
  const clean = String(input || '')
    .toUpperCase()
    .replace(/[^A-Z2-7]/g, '');

  let bits = 0;
  let value = 0;
  const bytes = [];

  for (const character of clean) {
    const index = ALPHABET.indexOf(character);
    if (index < 0) continue;

    value = (value << 5) | index;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }

    value &= (1 << bits) - 1;
  }

  return Buffer.from(bytes);
}

function hotp(secretBuffer, counter) {
  if (!secretBuffer.length) return '';

  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuffer.writeUInt32BE(counter >>> 0, 4);

  const digest = createHmac('sha1', secretBuffer).update(counterBuffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;

  const code =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);

  return String(code % 1000000).padStart(6, '0');
}

/** Generate the current TOTP code for a secret (mostly for tests). */
export function generateTotp(secret, { time = Date.now(), step = 30 } = {}) {
  const secretBuffer = base32Decode(secret);
  const counter = Math.floor(time / 1000 / step);
  return hotp(secretBuffer, counter);
}

function safeEqualText(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** Verify a 6-digit TOTP code, allowing +/- `window` time steps. */
export function verifyTotp(secret, token, { window = 1, step = 30, time = Date.now() } = {}) {
  const code = String(token || '').replace(/\s+/g, '');
  if (!/^\d{6,8}$/.test(code)) return false;

  const secretBuffer = base32Decode(secret);
  if (!secretBuffer.length) return false;

  const counter = Math.floor(time / 1000 / step);
  const tolerance = Math.max(0, Math.min(5, Number(window) || 0));

  for (let index = -tolerance; index <= tolerance; index += 1) {
    const expected = hotp(secretBuffer, counter + index);
    if (expected && safeEqualText(expected, code)) return true;
  }

  return false;
}

/** Build the otpauth:// URI authenticator apps understand. */
export function buildOtpauthUri({ secret, account, issuer = 'J.ADMIN' }) {
  const cleanSecret = String(secret || '').replace(/=+$/g, '');
  const label = encodeURIComponent(`${issuer}:${account || 'admin'}`);

  const params = new URLSearchParams({
    secret: cleanSecret,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });

  return `otpauth://totp/${label}?${params.toString()}`;
}
