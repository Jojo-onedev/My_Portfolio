import { createHmac, timingSafeEqual } from 'node:crypto';
import { supabase } from './_supabase.js';

/**
 * Per-buyer, revocable access links.
 *
 * A static `accessLink` stored on a product can be shared forever. Instead we
 * email a signed URL that points back to this site:
 *
 *   https://site.tld/api/access?token=<payload>.<hmac>
 *
 * The payload carries the checkout session and product id, and the signature
 * is an HMAC-SHA256. The raw link stays server-side and is only used during
 * the redirect. No buyer email is embedded, to keep PII out of URLs.
 */

const REVOCATIONS_KEY = 'shop_access_revocations';
const DEFAULT_TTL_DAYS = 365;
const MAX_REVOCATIONS = 1000;

function getAccessSecret() {
  return String(
    process.env.ACCESS_LINK_SECRET ||
      process.env.SEBPAY_WEBHOOK_SECRET ||
      process.env.SEBPAY_SECRET_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      ''
  ).trim();
}

export function accessLinksConfigured() {
  return Boolean(getAccessSecret());
}

export function getAccessTtlSeconds() {
  const days = Number(process.env.ACCESS_LINK_TTL_DAYS);
  const value = Number.isFinite(days) && days > 0 ? days : DEFAULT_TTL_DAYS;
  return Math.round(value * 24 * 60 * 60);
}

function normalizeOrigin(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';

  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;

  try {
    const url = new URL(withScheme);
    return `${url.protocol}//${url.host}`;
  } catch {
    return '';
  }
}

/** Public origin used in emailed links (never derived from the request body). */
export function getSiteOrigin() {
  const configured = normalizeOrigin(process.env.SITE_URL);
  if (configured) return configured;

  const vercel =
    process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || '';
  if (vercel) return normalizeOrigin(vercel);

  return '';
}

const toBase64Url = (buffer) => Buffer.from(buffer).toString('base64url');

export function createAccessToken({ sessionId, productId, ttlSeconds }) {
  const secret = getAccessSecret();
  if (!secret) throw new Error('access_link_secret_missing');

  const session = String(sessionId || '').trim();
  if (!session) throw new Error('access_link_session_missing');

  const payload = {
    v: 1,
    sid: session,
    pid: String(productId || ''),
    exp: Math.floor(Date.now() / 1000) + (Number(ttlSeconds) || getAccessTtlSeconds()),
  };

  const body = toBase64Url(JSON.stringify(payload));
  const signature = createHmac('sha256', secret).update(body).digest();
  return `${body}.${toBase64Url(signature)}`;
}

export function verifyAccessToken(token) {
  const secret = getAccessSecret();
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

  if (!payload || payload.v !== 1 || !payload.sid) {
    return { ok: false, reason: 'malformed' };
  }

  const expiry = Number(payload.exp);
  if (!Number.isFinite(expiry) || expiry < Math.floor(Date.now() / 1000)) {
    return { ok: false, reason: 'expired', payload };
  }

  return { ok: true, payload };
}

export async function readRevocations() {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', REVOCATIONS_KEY)
    .maybeSingle();

  if (error) {
    console.error('Access revocations read error:', error.message);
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

export async function isAccessRevoked(sessionId) {
  const id = String(sessionId || '').trim();
  if (!id) return false;
  const revocations = await readRevocations();
  return Boolean(revocations[id]);
}

export async function setAccessRevoked(sessionId, revoked, { reason = '' } = {}) {
  const id = String(sessionId || '').trim();
  if (!id) throw new Error('missing_session_id');

  const revocations = await readRevocations();

  if (revoked) {
    revocations[id] = {
      revokedAt: new Date().toISOString(),
      ...(reason ? { reason: String(reason).slice(0, 200) } : {}),
    };
  } else {
    delete revocations[id];
  }

  const entries = Object.entries(revocations)
    .sort((a, b) =>
      String(b[1]?.revokedAt || '').localeCompare(String(a[1]?.revokedAt || ''))
    )
    .slice(0, MAX_REVOCATIONS);

  const { error } = await supabase
    .from('settings')
    .upsert(
      { key: REVOCATIONS_KEY, value: JSON.stringify(Object.fromEntries(entries)) },
      { onConflict: 'key' }
    );

  if (error) throw error;

  return revoked ? revocations[id] : null;
}

/**
 * Builds the signed URL sent to the buyer. Returns an empty string when the
 * site origin is unknown, so callers can fall back to the raw link (email) or
 * hide the button (public API).
 */
export function buildAccessUrl({ sessionId, productId, origin = getSiteOrigin() }) {
  if (!origin) return '';

  try {
    const token = createAccessToken({ sessionId, productId });
    return `${origin.replace(/\/+$/, '')}/api/access?token=${encodeURIComponent(token)}`;
  } catch (error) {
    console.error('Signed access link error:', error?.message || error);
    return '';
  }
}
