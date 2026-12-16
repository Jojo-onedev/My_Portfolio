import { randomBytes } from 'node:crypto';
import { supabase } from './_supabase.js';
import { decryptJson, encryptJson, twoFactorConfigured } from './_adminTwoFactor.js';
import { getSiteOrigin } from './_accessLinks.js';

/**
 * Admin WebAuthn passkeys (second factor alongside TOTP / e-mail codes).
 *
 * Configuration lives in `settings.admin_passkeys` (private `admin_*` key):
 *   { [userId]: [{ id, publicKey, counter, transports, name, ... }] }
 *
 * Registration challenges are short-lived encrypted rows:
 *   security_webauthn_<nonce> = AES-GCM({ kind, userId, challenge, ... })
 *
 * Public keys and credential ids are not secrets, but the rows stay private
 * like the 2FA secret (hidden by /api/settings and blocked by RLS).
 */

export const PASSKEYS_KEY = 'admin_passkeys';
const CHALLENGE_PREFIX = 'security_webauthn_';
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const MAX_PASSKEYS_PER_USER = 10;
const MAX_NAME_LENGTH = 60;

const toText = (value) => (value == null ? '' : String(value).trim());

function normalizeOrigin(value) {
  const raw = toText(value);
  if (!raw) return '';
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    return `${url.protocol}//${url.host}`;
  } catch {
    return '';
  }
}

function headerValue(req, name) {
  const raw = req?.headers?.[name];
  if (Array.isArray(raw)) return toText(raw[0]);
  return toText(raw);
}

/**
 * Resolve the WebAuthn relying party for the current request.
 * Production uses WEBAUTHN_ORIGIN / SITE_URL; localhost uses the dev server
 * origin so passkeys can be tested locally (http://localhost is a secure
 * context for WebAuthn).
 */
export function getWebAuthnConfig(req) {
  const host =
    headerValue(req, 'x-forwarded-host').split(',')[0].trim() ||
    headerValue(req, 'host');
  const proto = headerValue(req, 'x-forwarded-proto').split(',')[0].trim() || 'https';
  const requestOrigin =
    normalizeOrigin(headerValue(req, 'origin')) ||
    (host ? normalizeOrigin(`${proto}://${host}`) : '');

  const hostnameFromOrigin = (value) => {
    try {
      return new URL(value).hostname;
    } catch {
      return '';
    }
  };

  const requestHostname = hostnameFromOrigin(requestOrigin);

  const isLocal =
    requestHostname === 'localhost' ||
    requestHostname === '127.0.0.1' ||
    requestHostname === '[::1]';

  const configuredOrigin =
    normalizeOrigin(process.env.WEBAUTHN_ORIGIN) ||
    (isLocal ? '' : normalizeOrigin(process.env.SITE_URL) || getSiteOrigin()) ||
    '';
  const origin = isLocal ? requestOrigin || configuredOrigin : configuredOrigin || requestOrigin;

  const originHostname = hostnameFromOrigin(origin);

  const rpID = toText(process.env.WEBAUTHN_RP_ID) || originHostname;
  const rpName = toText(process.env.WEBAUTHN_RP_NAME) || 'Portfolio Jonathan Bationo';

  return { origin, rpID, rpName, configured: Boolean(origin && rpID) };
}

export function passkeysConfigured() {
  return twoFactorConfigured();
}

export function sanitizePasskeyName(value) {
  const clean = toText(value)
    // eslint-disable-next-line no-control-regex -- strip invisible control characters from admin input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .slice(0, MAX_NAME_LENGTH);
  return clean || 'Passkey';
}

export function normalizePasskey(raw = {}) {
  const transports = Array.isArray(raw.transports)
    ? raw.transports.map((item) => toText(item)).filter(Boolean).slice(0, 10)
    : [];

  return {
    id: toText(raw.id),
    publicKey: toText(raw.publicKey),
    counter: Number.isFinite(Number(raw.counter)) ? Math.max(0, Number(raw.counter)) : 0,
    transports,
    name: sanitizePasskeyName(raw.name),
    deviceType: toText(raw.deviceType),
    backedUp: Boolean(raw.backedUp),
    createdAt: toText(raw.createdAt) || new Date().toISOString(),
    lastUsedAt: toText(raw.lastUsedAt),
  };
}

export function publicPasskey(passkey) {
  return {
    id: passkey.id,
    name: passkey.name,
    deviceType: passkey.deviceType || '',
    backedUp: Boolean(passkey.backedUp),
    transports: passkey.transports || [],
    createdAt: passkey.createdAt || '',
    lastUsedAt: passkey.lastUsedAt || '',
  };
}

async function readPasskeyConfig() {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', PASSKEYS_KEY)
    .maybeSingle();

  if (error) {
    console.error('Passkey config read error:', error.message);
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

async function writePasskeyConfig(config) {
  const { error } = await supabase
    .from('settings')
    .upsert({ key: PASSKEYS_KEY, value: JSON.stringify(config) }, { onConflict: 'key' });
  if (error) throw error;
}

export async function listPasskeys(userId) {
  const id = toText(userId);
  if (!id) return [];

  const config = await readPasskeyConfig();
  const entries = Array.isArray(config[id]) ? config[id] : [];

  return entries
    .map((entry) => normalizePasskey(entry))
    .filter((entry) => entry.id && entry.publicKey)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function hasPasskeys(userId) {
  const passkeys = await listPasskeys(userId);
  return passkeys.length > 0;
}

export async function findPasskey(userId, credentialId) {
  const target = toText(credentialId);
  if (!target) return null;
  const passkeys = await listPasskeys(userId);
  return passkeys.find((passkey) => passkey.id === target) || null;
}

export async function addPasskey(userId, raw = {}) {
  const id = toText(userId);
  if (!id) throw new Error('missing_user_id');

  const passkey = normalizePasskey(raw);
  if (!passkey.id || !passkey.publicKey) throw new Error('invalid_passkey');

  const config = await readPasskeyConfig();
  const existing = Array.isArray(config[id]) ? config[id].map((entry) => normalizePasskey(entry)) : [];

  if (existing.some((entry) => entry.id === passkey.id)) {
    throw new Error('passkey_already_registered');
  }
  if (existing.length >= MAX_PASSKEYS_PER_USER) {
    throw new Error('too_many_passkeys');
  }

  config[id] = [passkey, ...existing];
  await writePasskeyConfig(config);
  return passkey;
}

export async function renamePasskey(userId, credentialId, name) {
  const id = toText(userId);
  const target = toText(credentialId);
  if (!id || !target) return null;

  const config = await readPasskeyConfig();
  const entries = Array.isArray(config[id]) ? config[id].map((entry) => normalizePasskey(entry)) : [];
  const index = entries.findIndex((entry) => entry.id === target);
  if (index < 0) return null;

  entries[index] = { ...entries[index], name: sanitizePasskeyName(name) };
  config[id] = entries;
  await writePasskeyConfig(config);
  return entries[index];
}

export async function deletePasskey(userId, credentialId) {
  const id = toText(userId);
  const target = toText(credentialId);
  if (!id || !target) return false;

  const config = await readPasskeyConfig();
  const entries = Array.isArray(config[id]) ? config[id].map((entry) => normalizePasskey(entry)) : [];
  const next = entries.filter((entry) => entry.id !== target);
  if (next.length === entries.length) return false;

  config[id] = next;
  await writePasskeyConfig(config);
  return true;
}

export async function updatePasskeyUsage(userId, credentialId, counter) {
  const id = toText(userId);
  const target = toText(credentialId);
  if (!id || !target) return null;

  const config = await readPasskeyConfig();
  const entries = Array.isArray(config[id]) ? config[id].map((entry) => normalizePasskey(entry)) : [];
  const index = entries.findIndex((entry) => entry.id === target);
  if (index < 0) return null;

  entries[index] = {
    ...entries[index],
    counter: Number.isFinite(Number(counter))
      ? Math.max(0, Number(counter))
      : entries[index].counter,
    lastUsedAt: new Date().toISOString(),
  };

  config[id] = entries;
  await writePasskeyConfig(config);
  return entries[index];
}

/* --------------------------- challenges --------------------------- */

export async function createWebAuthnChallenge(kind, payload = {}) {
  const nonce = randomBytes(18).toString('base64url');
  const record = {
    kind: toText(kind),
    ...payload,
    expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS).toISOString(),
  };

  const { error } = await supabase
    .from('settings')
    .upsert(
      { key: `${CHALLENGE_PREFIX}${nonce}`, value: encryptJson(record) },
      { onConflict: 'key' }
    );

  if (error) throw error;
  return nonce;
}

export async function deleteWebAuthnChallenge(nonce) {
  const id = toText(nonce);
  if (!id) return;
  await supabase.from('settings').delete().eq('key', `${CHALLENGE_PREFIX}${id}`);
}

export async function readWebAuthnChallenge(nonce, kind = '') {
  const id = toText(nonce);
  if (!id) return null;

  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', `${CHALLENGE_PREFIX}${id}`)
    .maybeSingle();

  if (error) {
    console.error('WebAuthn challenge read error:', error.message);
    return null;
  }
  if (!data?.value) return null;

  let record;
  try {
    record = decryptJson(data.value);
  } catch (error) {
    console.error('WebAuthn challenge decrypt error:', error?.message || error);
    return null;
  }

  if (!record || typeof record !== 'object') return null;
  if (kind && record.kind !== kind) return null;

  if (!record.expiresAt || Date.parse(record.expiresAt) <= Date.now()) {
    await deleteWebAuthnChallenge(id);
    return null;
  }

  return record;
}

export async function purgeExpiredWebAuthnChallenges() {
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
    console.error('WebAuthn challenge purge error:', error?.message || error);
  }
}
