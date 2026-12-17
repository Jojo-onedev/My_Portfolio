/**
 * Newsletter subscribers (double opt-in) stored in `settings` as JSON.
 * Key: `newsletter_subscribers` (private, hidden from public settings endpoint).
 */
import { randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import { supabase } from './_supabase.js';
import { getSiteOrigin } from './_accessLinks.js';
import { SITE } from '../src/seo/siteConfig.js';

export const NEWSLETTER_KEY = 'newsletter_subscribers';
export const CONFIRM_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const UNSUBSCRIBE_TOKEN_TTL_MS = 365 * 24 * 60 * 60 * 1000;
const MAX_SUBSCRIBERS = 5000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const toText = (value) => (value == null ? '' : String(value).trim());
const nowIso = () => new Date().toISOString();

function getSecret() {
  return String(
    process.env.ACCESS_LINK_SECRET ||
      process.env.ADMIN_SECURITY_SECRET ||
      process.env.SEBPAY_WEBHOOK_SECRET ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      ''
  ).trim();
}

export function newsletterConfigured() {
  return Boolean(getSecret());
}

export function isValidEmail(value) {
  return EMAIL_RE.test(toText(value).toLowerCase());
}

export function normalizeSubscriber(raw = {}) {
  const email = toText(raw.email).toLowerCase();
  return {
    id: toText(raw.id) || randomBytes(8).toString('hex'),
    email,
    lang: raw.lang === 'en' ? 'en' : 'fr',
    status: raw.status === 'active' ? 'active' : raw.status === 'unsubscribed' ? 'unsubscribed' : 'pending',
    source: toText(raw.source) || 'footer',
    createdAt: toText(raw.createdAt) || nowIso(),
    updatedAt: toText(raw.updatedAt) || toText(raw.createdAt) || nowIso(),
    confirmedAt: toText(raw.confirmedAt) || '',
    unsubscribedAt: toText(raw.unsubscribedAt) || '',
    welcomeSentAt: toText(raw.welcomeSentAt) || '',
    confirmToken: toText(raw.confirmToken) || '',
    unsubscribeToken: toText(raw.unsubscribeToken) || '',
  };
}

function makeToken(prefix, email) {
  const secret = getSecret() || 'dev-newsletter-secret';
  const issuedAt = Date.now();
  const nonce = randomBytes(16).toString('hex');
  const sig = createHmac('sha256', secret)
    .update(`${prefix}:${toText(email).toLowerCase()}:${issuedAt}:${nonce}`)
    .digest('hex')
    .slice(0, 32);
  return `${issuedAt}.${nonce}.${sig}`;
}

export function issueTokens(email) {
  return {
    confirmToken: makeToken('confirm', email),
    unsubscribeToken: makeToken('unsubscribe', email),
  };
}

/**
 * Tokens embed their issue timestamp (`<ms>.<nonce>.<sig>`). Legacy tokens
 * without a timestamp cannot be expired safely and are rejected.
 */
export function isTokenExpired(token, action = 'confirm', now = Date.now()) {
  const parts = toText(token).split('.');
  if (parts.length !== 3) return true;

  const issuedAt = Number(parts[0]);
  if (!Number.isInteger(issuedAt) || issuedAt <= 0) return true;

  const ttl = action === 'unsubscribe' ? UNSUBSCRIBE_TOKEN_TTL_MS : CONFIRM_TOKEN_TTL_MS;
  if (issuedAt > now + 5 * 60 * 1000) return true;
  return now - issuedAt > ttl;
}

function safeEqual(a, b) {
  const aa = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  return aa.length > 0 && aa.length === bb.length && timingSafeEqual(aa, bb);
}

export async function readSubscribers() {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', NEWSLETTER_KEY)
    .maybeSingle();
  if (error) throw error;
  if (!data?.value) return [];
  try {
    const parsed = JSON.parse(data.value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeSubscriber)
      .filter((s) => s.email && isValidEmail(s.email))
      .slice(0, MAX_SUBSCRIBERS);
  } catch {
    return [];
  }
}

export async function writeSubscribers(entries) {
  const normalized = (Array.isArray(entries) ? entries : [])
    .map(normalizeSubscriber)
    .filter((s) => s.email && isValidEmail(s.email))
    .slice(0, MAX_SUBSCRIBERS);
  const { error } = await supabase
    .from('settings')
    .upsert({ key: NEWSLETTER_KEY, value: JSON.stringify(normalized) }, { onConflict: 'key' });
  if (error) throw error;
  return normalized;
}

export async function upsertSubscriber({ email, lang = 'fr', source = 'footer' } = {}) {
  const cleanEmail = toText(email).toLowerCase();
  if (!isValidEmail(cleanEmail)) throw new Error('invalid_email');

  const subscribers = await readSubscribers();
  const idx = subscribers.findIndex((s) => s.email === cleanEmail);
  const existing = idx >= 0 ? subscribers[idx] : null;

  // Already active: keep active but refresh tokens not needed.
  if (existing?.status === 'active') {
    return { subscriber: existing, alreadyActive: true, alreadyPending: false };
  }

  const tokens = issueTokens(cleanEmail);
  const merged = normalizeSubscriber({
    ...(existing || {}),
    email: cleanEmail,
    lang: lang === 'en' ? 'en' : existing?.lang || 'fr',
    source: toText(source) || existing?.source || 'footer',
    status: 'pending',
    updatedAt: nowIso(),
    createdAt: existing?.createdAt || nowIso(),
    confirmToken: tokens.confirmToken,
    unsubscribeToken: existing?.unsubscribeToken || tokens.unsubscribeToken,
    unsubscribedAt: '',
  });

  const next = idx >= 0 ? subscribers.slice() : [merged, ...subscribers];
  if (idx >= 0) next[idx] = merged;
  await writeSubscribers(next);
  return { subscriber: merged, alreadyActive: false, alreadyPending: existing?.status === 'pending' };
}

export async function confirmSubscriber(token) {
  const t = toText(token);
  if (!t) return { ok: false, reason: 'missing_token' };
  const subscribers = await readSubscribers();
  const idx = subscribers.findIndex((s) => safeEqual(s.confirmToken, t) && s.status !== 'unsubscribed');
  if (idx < 0) return { ok: false, reason: 'not_found' };
  const current = subscribers[idx];
  if (current.status === 'active') {
    return { ok: true, subscriber: current, alreadyActive: true };
  }
  if (isTokenExpired(t, 'confirm')) {
    return { ok: false, reason: 'expired_token' };
  }
  const updated = normalizeSubscriber({
    ...current,
    status: 'active',
    confirmedAt: nowIso(),
    updatedAt: nowIso(),
    confirmToken: '', // one-time
    unsubscribeToken: makeToken('unsubscribe', current.email),
  });
  const next = subscribers.slice();
  next[idx] = updated;
  await writeSubscribers(next);
  return { ok: true, subscriber: updated, alreadyActive: false };
}

export async function unsubscribeSubscriber(token) {
  const t = toText(token);
  if (!t) return { ok: false, reason: 'missing_token' };
  const subscribers = await readSubscribers();
  const idx = subscribers.findIndex((s) => safeEqual(s.unsubscribeToken, t));
  if (idx < 0) return { ok: false, reason: 'not_found' };
  if (isTokenExpired(t, 'unsubscribe')) return { ok: false, reason: 'expired_token' };
  const current = subscribers[idx];
  if (current.status === 'unsubscribed') {
    return { ok: true, subscriber: current, alreadyUnsubscribed: true };
  }
  const updated = normalizeSubscriber({
    ...current,
    status: 'unsubscribed',
    unsubscribedAt: nowIso(),
    updatedAt: nowIso(),
    confirmToken: '',
  });
  const next = subscribers.slice();
  next[idx] = updated;
  await writeSubscribers(next);
  return { ok: true, subscriber: updated, alreadyUnsubscribed: false };
}

export async function markWelcomeSent(email) {
  const cleanEmail = toText(email).toLowerCase();
  const subscribers = await readSubscribers();
  const idx = subscribers.findIndex((s) => s.email === cleanEmail);
  if (idx < 0) return null;
  if (subscribers[idx].welcomeSentAt) return subscribers[idx];
  const updated = normalizeSubscriber({ ...subscribers[idx], welcomeSentAt: nowIso(), updatedAt: nowIso() });
  const next = subscribers.slice();
  next[idx] = updated;
  await writeSubscribers(next);
  return updated;
}

export function buildNewsletterUrls({ token, action }) {
  const origin = getSiteOrigin() || String(SITE?.url || '').trim();
  if (!origin || !token) return '';
  const path = action === 'unsubscribe'
    ? `/api/newsletter/unsubscribe?token=${encodeURIComponent(token)}`
    : `/api/newsletter/confirm?token=${encodeURIComponent(token)}`;
  return `${origin.replace(/\/+$/, '')}${path}`;
}
