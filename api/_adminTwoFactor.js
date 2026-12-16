import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import { supabase } from './_supabase.js';

/**
 * Admin second factor storage.
 *
 * Configuration lives in `settings.admin_security_2fa` (private key):
 *   { [userId]: { enabled, method, totpSecret(encrypted), backupCodes[hashes] } }
 *
 * Login challenges are short-lived, encrypted `settings` rows:
 *   security_challenge_<nonce> = AES-GCM({ userId, method, session, ... })
 *
 * The temporary Supabase session is only kept until the second factor is
 * validated, then the challenge row is deleted.
 */

const CONFIG_KEY = 'admin_security_2fa';
const CHALLENGE_PREFIX = 'security_challenge_';
const CHALLENGE_TTL_SECONDS = 10 * 60;

function getSecret() {
  return String(
    process.env.ADMIN_SECURITY_SECRET ||
      process.env.ADMIN_2FA_SECRET ||
      process.env.ACCESS_LINK_SECRET ||
      process.env.SEBPAY_WEBHOOK_SECRET ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      ''
  ).trim();
}

export function twoFactorConfigured() {
  return Boolean(getSecret());
}

function encryptionKey() {
  return createHash('sha256').update(getSecret()).digest();
}

export function encryptJson(value) {
  const key = encryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const payload = Buffer.concat([
    cipher.update(JSON.stringify(value), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${payload.toString('base64url')}.${tag.toString(
    'base64url'
  )}`;
}

export function decryptJson(token) {
  const key = encryptionKey();
  const [ivPart, payloadPart, tagPart] = String(token || '').split('.');
  if (!ivPart || !payloadPart || !tagPart) throw new Error('malformed_encrypted_value');

  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivPart, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(payloadPart, 'base64url')),
    decipher.final(),
  ]);
  return JSON.parse(plain.toString('utf8'));
}

export async function readTwoFactorConfig() {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', CONFIG_KEY)
    .maybeSingle();

  if (error) {
    console.error('2FA config read error:', error.message);
    return {};
  }
  if (!data?.value) return {};

  try {
    const parsed = JSON.parse(data.value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

async function writeTwoFactorConfig(config) {
  const { error } = await supabase
    .from('settings')
    .upsert({ key: CONFIG_KEY, value: JSON.stringify(config) }, { onConflict: 'key' });
  if (error) throw error;
}

export async function getTwoFactorForUser(userId) {
  const id = String(userId || '').trim();
  if (!id) return { enabled: false };

  const config = await readTwoFactorConfig();
  const entry = config[id];

  if (!entry || !entry.enabled) return { enabled: false };

  let totpSecret = '';
  if (entry.totpSecret) {
    try {
      totpSecret = decryptJson(entry.totpSecret);
    } catch (error) {
      console.error('2FA secret decrypt error:', error?.message || error);
    }
  }

  return {
    enabled: true,
    method: entry.method === 'email' ? 'email' : 'totp',
    totpSecret,
    backupCodeCount: Array.isArray(entry.backupCodes) ? entry.backupCodes.length : 0,
    updatedAt: entry.updatedAt || '',
  };
}

export async function setTwoFactorForUser(
  userId,
  { method, totpSecret = '', backupCodes = [] } = {}
) {
  const id = String(userId || '').trim();
  if (!id) throw new Error('missing_user_id');

  const config = await readTwoFactorConfig();
  config[id] = {
    enabled: true,
    method: method === 'email' ? 'email' : 'totp',
    ...(totpSecret ? { totpSecret: encryptJson(totpSecret) } : {}),
    backupCodes: backupCodes.map((code) => hashBackupCode(code)).filter(Boolean),
    updatedAt: new Date().toISOString(),
  };

  await writeTwoFactorConfig(config);
}

export async function setBackupCodesForUser(userId, backupCodes = []) {
  const id = String(userId || '').trim();
  if (!id) throw new Error('missing_user_id');

  const config = await readTwoFactorConfig();
  if (!config[id]?.enabled) throw new Error('two_factor_not_enabled');

  config[id].backupCodes = backupCodes.map((code) => hashBackupCode(code)).filter(Boolean);
  config[id].updatedAt = new Date().toISOString();

  await writeTwoFactorConfig(config);
}

export async function disableTwoFactorForUser(userId) {
  const id = String(userId || '').trim();
  if (!id) return false;

  const config = await readTwoFactorConfig();
  if (!config[id]) return false;

  delete config[id];
  await writeTwoFactorConfig(config);
  return true;
}

/* --------------------------- backup codes --------------------------- */

function normalizeBackupCode(code) {
  return String(code || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export function hashBackupCode(code) {
  const normalized = normalizeBackupCode(code);
  if (!normalized) return '';
  // HMAC with the server pepper: a leaked database alone cannot brute-force
  // the (low-entropy) one-time codes offline.
  return createHmac('sha256', getSecret()).update(`backup:${normalized}`).digest('hex');
}

export function generateBackupCodes(count = 8) {
  const total = Math.max(4, Math.min(12, Number(count) || 8));
  const codes = [];

  for (let index = 0; index < total; index += 1) {
    const raw = randomBytes(5).toString('hex').toUpperCase();
    codes.push(`${raw.slice(0, 5)}-${raw.slice(5)}`);
  }

  return codes;
}

export async function consumeBackupCode(userId, code) {
  const normalized = normalizeBackupCode(code);
  if (normalized.length < 8) return false;

  const hash = hashBackupCode(code);
  const config = await readTwoFactorConfig();
  const entry = config[String(userId || '').trim()];

  if (!entry?.enabled || !Array.isArray(entry.backupCodes)) return false;

  const index = entry.backupCodes.findIndex((stored) => {
    try {
      const left = Buffer.from(String(stored), 'hex');
      const right = Buffer.from(hash, 'hex');
      return left.length === right.length && timingSafeEqual(left, right);
    } catch {
      return false;
    }
  });

  if (index === -1) return false;

  entry.backupCodes.splice(index, 1);
  entry.updatedAt = new Date().toISOString();
  await writeTwoFactorConfig(config);
  return true;
}

/* ---------------------------- challenges ---------------------------- */

export function signChallengeToken(nonce, exp) {
  const secret = getSecret();
  if (!secret) throw new Error('two_factor_secret_missing');

  const body = Buffer.from(JSON.stringify({ n: nonce, e: exp })).toString('base64url');
  const signature = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${signature}`;
}

export function verifyChallengeToken(token) {
  const secret = getSecret();
  if (!secret) return { ok: false, reason: 'missing_secret' };

  const value = String(token || '').trim();
  const separator = value.lastIndexOf('.');
  if (separator <= 0) return { ok: false, reason: 'malformed' };

  const body = value.slice(0, separator);
  const signature = value.slice(separator + 1);
  const expected = createHmac('sha256', secret).update(body).digest();

  let received;
  try {
    received = Buffer.from(signature, 'base64url');
  } catch {
    return { ok: false, reason: 'malformed' };
  }

  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    return { ok: false, reason: 'invalid_signature' };
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, reason: 'malformed' };
  }

  if (!payload?.n || !payload?.e) return { ok: false, reason: 'malformed' };
  if (Number(payload.e) < Math.floor(Date.now() / 1000)) {
    return { ok: false, reason: 'expired' };
  }

  return { ok: true, nonce: String(payload.n), exp: Number(payload.e) };
}

export async function createChallenge({
  userId,
  email = '',
  method,
  session,
  ip = '',
  userAgent = '',
  codeHash = '',
}) {
  const nonce = randomBytes(18).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + CHALLENGE_TTL_SECONDS;

  const record = {
    userId: String(userId || ''),
    email: String(email || ''),
    method: method === 'email' ? 'email' : method === 'passkey' ? 'passkey' : 'totp',
    session,
    ip: String(ip || ''),
    userAgent: String(userAgent || '').slice(0, 300),
    codeHash: String(codeHash || ''),
    attempts: 0,
    expiresAt: new Date(exp * 1000).toISOString(),
    createdAt: new Date().toISOString(),
  };

  const { error } = await supabase
    .from('settings')
    .upsert(
      { key: `${CHALLENGE_PREFIX}${nonce}`, value: encryptJson(record) },
      { onConflict: 'key' }
    );

  if (error) throw error;

  return { nonce, exp, token: signChallengeToken(nonce, exp), record };
}

export async function readChallenge(nonce) {
  const id = String(nonce || '').trim();
  if (!id) return null;

  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', `${CHALLENGE_PREFIX}${id}`)
    .maybeSingle();

  if (error) {
    console.error('2FA challenge read error:', error.message);
    return null;
  }
  if (!data?.value) return null;

  try {
    const record = decryptJson(data.value);
    return record && typeof record === 'object' ? record : null;
  } catch (error) {
    console.error('2FA challenge decrypt error:', error?.message || error);
    return null;
  }
}

export async function updateChallenge(nonce, record) {
  const id = String(nonce || '').trim();
  if (!id) throw new Error('missing_nonce');

  const { error } = await supabase
    .from('settings')
    .upsert(
      { key: `${CHALLENGE_PREFIX}${id}`, value: encryptJson(record) },
      { onConflict: 'key' }
    );

  if (error) throw error;
}

export async function deleteChallenge(nonce) {
  const id = String(nonce || '').trim();
  if (!id) return;

  await supabase.from('settings').delete().eq('key', `${CHALLENGE_PREFIX}${id}`);
}

/* ------------------------------ email OTP ------------------------------ */

export function generateEmailOtp() {
  return String(randomInt(0, 1000000)).padStart(6, '0');
}

/** HMAC (server pepper) so a DB leak alone cannot brute-force a 6-digit code. */
export function hashOtp(code, userId) {
  return createHmac('sha256', getSecret())
    .update(`${String(userId || '')}:${String(code || '').trim()}`)
    .digest('hex');
}

export function safeEqualHex(a, b) {
  try {
    const left = Buffer.from(String(a || ''), 'hex');
    const right = Buffer.from(String(b || ''), 'hex');
    return left.length === right.length && left.length > 0 && timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

/** Remove expired challenges (e.g. user closed the tab before entering a code). */
export async function purgeExpiredChallenges() {
  try {
    const { data, error } = await supabase
      .from('settings')
      .select('key, value')
      .like('key', `${CHALLENGE_PREFIX}%`);

    if (error) return;

    const now = Date.now();
    const expired = [];

    for (const row of data || []) {
      try {
        const record = decryptJson(row.value);
        if (!record?.expiresAt || Date.parse(record.expiresAt) <= now) expired.push(row.key);
      } catch {
        expired.push(row.key);
      }
    }

    if (expired.length) {
      await supabase.from('settings').delete().in('key', expired);
    }
  } catch (error) {
    console.error('2FA challenge purge error:', error?.message || error);
  }
}
