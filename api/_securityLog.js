import { createHash, randomBytes } from 'node:crypto';
import { supabase } from './_supabase.js';
import { clientIp } from './_rateLimit.js';
import { sendMail, buildSecurityAlertEmail } from './_email.js';
import { purgeExpiredAdmissions } from './_adminSessions.js';
import { purgeExpiredWebAuthnChallenges } from './_adminPasskeys.js';

/**
 * Security event log + temporary IP blocks.
 *
 * Events are stored as individual `settings` rows (`security_evt_<ms>_<rand>`)
 * instead of a single JSON array. That avoids read-modify-write races when
 * several attacks hit at the same time: every event is an independent INSERT.
 * The `key` is lexicographically sortable, so we can read the newest first and
 * purge by prefix + timestamp.
 *
 * Data stays private:
 *  - `api/settings` hides every `security_*` / `admin_*` key;
 *  - `supabase/security_hardening.sql` blocks them for the anon role;
 *  - only authenticated admins can read them through /api/admin/security.
 */

const EVENT_PREFIX = 'security_evt_';
const BLOCK_PREFIX = 'security_block_';
const DEFAULT_RETENTION_DAYS = 90;
const MAX_READ = 2000;

const toText = (value) => (value == null ? '' : String(value).trim());

export function hashIp(ip) {
  return createHash('sha256').update(toText(ip)).digest('hex').slice(0, 32);
}

function blockKey(ip) {
  return `${BLOCK_PREFIX}${hashIp(ip)}`;
}

function readHeader(req, name) {
  return toText(req?.headers?.[name]);
}

function decodeCity(value) {
  if (!value) return '';
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Collect the request context we are allowed to store (no secrets/tokens). */
export function requestContext(req) {
  const ip = clientIp(req);
  return {
    ip,
    ipHash: hashIp(ip),
    country: readHeader(req, 'x-vercel-ip-country').toUpperCase(),
    region: readHeader(req, 'x-vercel-ip-country-region'),
    city: decodeCity(readHeader(req, 'x-vercel-ip-city')),
    timezone: readHeader(req, 'x-vercel-ip-timezone'),
    latitude: readHeader(req, 'x-vercel-ip-latitude'),
    longitude: readHeader(req, 'x-vercel-ip-longitude'),
    userAgent: readHeader(req, 'user-agent').slice(0, 300),
    referer: readHeader(req, 'referer').slice(0, 300),
    path: toText(req?.url).slice(0, 300),
    method: toText(req?.method).toUpperCase(),
  };
}

/** `john.doe@example.com` -> `jo***@example.com` (never store the full email). */
export function maskEmail(email) {
  const value = toText(email).toLowerCase();
  if (!value) return '';

  const at = value.lastIndexOf('@');
  if (at <= 0) return `${value.slice(0, 2)}***`;

  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

/* In-memory throttle so a bot hammering the API does not write one row per
 * request. Serverless instances are isolated, but this already removes most
 * duplicate noise per instance. */
const throttleState = new Map();

function throttled(namespace, seconds) {
  if (!seconds || seconds <= 0) return false;

  const now = Date.now();
  const last = throttleState.get(namespace) || 0;
  if (now - last < seconds * 1000) return true;

  throttleState.set(namespace, now);

  if (throttleState.size > 2000) {
    for (const [key, timestamp] of throttleState) {
      if (now - timestamp > 300000) throttleState.delete(key);
    }
  }

  return false;
}

/**
 * Persist one security event. Never throws: security logging must not break
 * the request it is observing.
 */
export async function logSecurityEvent({
  type,
  outcome = 'fail',
  req,
  email = '',
  userId = '',
  reason = '',
  status = 0,
  details = '',
  throttleSeconds = 0,
  alert = false,
}) {
  try {
    const context = req ? requestContext(req) : { ip: '', ipHash: '' };

    if (
      throttleSeconds > 0 &&
      throttled(`${context.ipHash}:${toText(type)}:${toText(reason)}`, throttleSeconds)
    ) {
      return null;
    }

    const at = new Date().toISOString();
    const key = `${EVENT_PREFIX}${String(Date.now()).padStart(13, '0')}_${randomBytes(
      4
    ).toString('hex')}`;

    const entry = {
      at,
      type: toText(type) || 'security_event',
      outcome: ['success', 'fail', 'blocked'].includes(outcome) ? outcome : 'fail',
      ip: context.ip || '',
      ipHash: context.ipHash || '',
      country: context.country || '',
      region: context.region || '',
      city: context.city || '',
      timezone: context.timezone || '',
      userAgent: context.userAgent || '',
      referer: context.referer || '',
      path: context.path || '',
      method: context.method || '',
      email: maskEmail(email),
      userId: toText(userId),
      reason: toText(reason).slice(0, 160),
      status: Number(status) || 0,
      details: toText(details).slice(0, 300),
    };

    const { error } = await supabase
      .from('settings')
      .upsert({ key, value: JSON.stringify(entry) }, { onConflict: 'key' });

    if (error) {
      console.error('Security log write error:', error.message);
      return null;
    }

    if (alert) await sendSecurityAlert(entry);

    return entry;
  } catch (error) {
    console.error('Security log error:', error?.message || error);
    return null;
  }
}

const alertState = new Map();
const ALERT_THROTTLE_MS = 15 * 60 * 1000;

export function getTelegramAlertConfig() {
  const token = toText(process.env.TELEGRAM_BOT_TOKEN);
  const chatId = toText(process.env.TELEGRAM_CHAT_ID);
  return { configured: Boolean(token && chatId), token, chatId };
}

/** Public (secret-free) status of the configured security alert channels. */
export function securityAlertChannels() {
  return {
    email: Boolean(toText(process.env.ADMIN_ALERT_EMAIL)),
    telegram: getTelegramAlertConfig().configured,
  };
}

/** Plain-text Telegram payload (no parse_mode so untrusted values are safe). */
export function buildTelegramSecurityAlert(entry = {}) {
  const location = [entry.city, entry.country].filter(Boolean).join(', ');
  const lines = [
    '🚨 Alerte de sécurité — bationojonathan.me',
    `Événement : ${toText(entry.type) || 'security_event'}`,
    `Résultat : ${toText(entry.outcome) || 'fail'}`,
    `Date : ${toText(entry.at) || new Date().toISOString()}`,
    entry.ip ? `IP : ${toText(entry.ip)}` : '',
    location ? `Localisation : ${location}` : '',
    entry.email ? `Compte : ${toText(entry.email)}` : '',
    entry.reason ? `Raison : ${toText(entry.reason)}` : '',
    entry.path && entry.path !== '/' ? `Route : ${toText(entry.method)} ${toText(entry.path)}`.trim() : '',
    entry.details ? `Détails : ${toText(entry.details)}` : '',
    entry.userAgent ? `Navigateur : ${toText(entry.userAgent).slice(0, 180)}` : '',
  ].filter(Boolean);

  return lines.join('\n').slice(0, 3900);
}

function shouldThrottleAlert(channelKey) {
  const now = Date.now();
  const last = alertState.get(channelKey) || 0;
  if (now - last < ALERT_THROTTLE_MS) return true;
  alertState.set(channelKey, now);
  return false;
}

async function sendTelegramAlert(entry, config) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${config.token}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: config.chatId,
          text: buildTelegramSecurityAlert(entry),
          disable_web_page_preview: true,
        }),
        signal: controller.signal,
      }
    );

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      console.error('Security alert Telegram error:', response.status, detail.slice(0, 200));
    }
  } finally {
    clearTimeout(timeout);
  }
}

async function sendSecurityAlert(entry) {
  const recipient = toText(process.env.ADMIN_ALERT_EMAIL);
  const telegram = getTelegramAlertConfig();
  if (!recipient && !telegram.configured) return;

  const baseKey = `${entry.type}:${entry.ipHash}`;
  const tasks = [];

  if (recipient && !shouldThrottleAlert(`email:${baseKey}`)) {
    try {
      const mail = buildSecurityAlertEmail(entry);
      tasks.push(
        sendMail({ to: recipient, ...mail, tags: ['admin-security-alert'] }).catch((error) => {
          console.error('Security alert email error:', error?.message || error);
        })
      );
    } catch (error) {
      console.error('Security alert email build error:', error?.message || error);
    }
  }

  if (telegram.configured && !shouldThrottleAlert(`telegram:${baseKey}`)) {
    tasks.push(
      sendTelegramAlert(entry, telegram).catch((error) => {
        console.error('Security alert Telegram error:', error?.message || error);
      })
    );
  }

  // Keep the request alive until the alerts are sent: on serverless the
  // function can be frozen as soon as the response is returned.
  await Promise.allSettled(tasks);
}

const EVENT_OUTCOMES = new Set(['success', 'fail', 'blocked']);

/**
 * Read the newest events and apply optional filters in memory.
 * Used by the admin security dashboard.
 */
export async function readSecurityEvents({
  limit = 200,
  type = '',
  outcome = '',
  ip = '',
  country = '',
  since = '',
  search = '',
} = {}) {
  const max = Math.min(Math.max(Number(limit) || 200, 1), 1000);
  const fetchLimit = Math.min(Math.max(max * 4, 500), MAX_READ);

  try {
    const { data, error } = await supabase
      .from('settings')
      .select('key, value')
      .like('key', `${EVENT_PREFIX}%`)
      .order('key', { ascending: false })
      .limit(fetchLimit);

    if (error) {
      console.error('Security log read error:', error.message);
      return [];
    }

    const sinceMs = since ? Date.parse(since) : NaN;
    const needle = toText(search).toLowerCase();
    const wantedType = toText(type);
    const wantedOutcome = EVENT_OUTCOMES.has(outcome) ? outcome : '';
    const wantedIp = toText(ip);
    const wantedCountry = toText(country).toUpperCase();

    const events = [];

    for (const row of data || []) {
      let parsed;
      try {
        parsed = JSON.parse(row.value);
      } catch {
        continue;
      }
      if (!parsed || typeof parsed !== 'object') continue;

      if (wantedType && parsed.type !== wantedType) continue;
      if (wantedOutcome && parsed.outcome !== wantedOutcome) continue;
      if (
        wantedIp &&
        !`${parsed.ip || ''} ${parsed.ipHash || ''} ${parsed.email || ''}`
          .toLowerCase()
          .includes(wantedIp.toLowerCase())
      ) {
        continue;
      }
      if (wantedCountry && String(parsed.country || '').toUpperCase() !== wantedCountry) {
        continue;
      }
      if (Number.isFinite(sinceMs) && Date.parse(parsed.at || '') < sinceMs) continue;

      if (needle) {
        const haystack = [
          parsed.ip,
          parsed.ipHash,
          parsed.email,
          parsed.type,
          parsed.reason,
          parsed.country,
          parsed.city,
          parsed.userAgent,
          parsed.path,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(needle)) continue;
      }

      events.push({ id: row.key, ...parsed });
      if (events.length >= max) break;
    }

    return events;
  } catch (error) {
    console.error('Security log read error:', error?.message || error);
    return [];
  }
}

/** Delete events older than the retention window. */
export async function purgeSecurityEvents(
  retentionDays = Number(process.env.SECURITY_LOG_RETENTION_DAYS) || DEFAULT_RETENTION_DAYS
) {
  try {
    const days =
      Number.isFinite(retentionDays) && retentionDays > 0
        ? retentionDays
        : DEFAULT_RETENTION_DAYS;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const cutoffKey = `${EVENT_PREFIX}${String(cutoff).padStart(13, '0')}`;

    const { error } = await supabase
      .from('settings')
      .delete()
      .like('key', `${EVENT_PREFIX}%`)
      .lt('key', cutoffKey);

    if (error) console.error('Security purge error:', error.message);
  } catch (error) {
    console.error('Security purge error:', error?.message || error);
  }
}

/* ----------------------------- IP blocks ----------------------------- */

export async function isIpBlocked(ip) {
  const value = toText(ip);
  if (!value) return null;

  try {
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', blockKey(value))
      .maybeSingle();

    if (error || !data?.value) return null;

    const parsed = JSON.parse(data.value);
    if (parsed?.until && Date.parse(parsed.until) > Date.now()) return parsed;
    return null;
  } catch {
    return null;
  }
}

export async function setIpBlock(ip, durationMs, reason = '') {
  const value = toText(ip);
  if (!value) throw new Error('missing_ip');

  const safeDuration = Math.max(60 * 1000, Math.min(Number(durationMs) || 3600000, 30 * 24 * 60 * 60 * 1000));

  const entry = {
    ip: value,
    ipHash: hashIp(value),
    blockedAt: new Date().toISOString(),
    until: new Date(Date.now() + safeDuration).toISOString(),
    reason: toText(reason).slice(0, 200),
  };

  const { error } = await supabase
    .from('settings')
    .upsert({ key: blockKey(value), value: JSON.stringify(entry) }, { onConflict: 'key' });

  if (error) throw error;
  return entry;
}

export async function unblockIp(ip) {
  const value = toText(ip);
  if (!value) return false;

  const { error } = await supabase.from('settings').delete().eq('key', blockKey(value));
  if (error) throw error;
  return true;
}

export async function readBlocks() {
  try {
    const { data, error } = await supabase
      .from('settings')
      .select('key, value')
      .like('key', `${BLOCK_PREFIX}%`)
      .order('key', { ascending: false })
      .limit(500);

    if (error) {
      console.error('Security blocks read error:', error.message);
      return [];
    }

    const now = Date.now();
    const blocks = [];

    for (const row of data || []) {
      try {
        const parsed = JSON.parse(row.value);
        if (parsed?.until && Date.parse(parsed.until) > now) blocks.push(parsed);
      } catch {
        // ignore malformed rows
      }
    }

    return blocks.sort((a, b) => Date.parse(b.until) - Date.parse(a.until));
  } catch (error) {
    console.error('Security blocks read error:', error?.message || error);
    return [];
  }
}

/** Delete expired block rows so they do not accumulate. */
export async function purgeExpiredBlocks() {
  try {
    const { data, error } = await supabase
      .from('settings')
      .select('key, value')
      .like('key', `${BLOCK_PREFIX}%`);

    if (error) return;

    const now = Date.now();
    const expired = [];

    for (const row of data || []) {
      try {
        const parsed = JSON.parse(row.value);
        if (!parsed?.until || Date.parse(parsed.until) <= now) expired.push(row.key);
      } catch {
        expired.push(row.key);
      }
    }

    if (expired.length) {
      await supabase.from('settings').delete().in('key', expired);
    }
  } catch (error) {
    console.error('Security blocks purge error:', error?.message || error);
  }
}

/* Lightweight throttle so purge queries do not run on every page view. */
let lastPurgeAt = 0;

export async function maybePurgeSecurityData({ force = false } = {}) {
  const now = Date.now();
  if (!force && now - lastPurgeAt < 6 * 60 * 60 * 1000) return;
  lastPurgeAt = now;

  await Promise.allSettled([
    purgeSecurityEvents(),
    purgeExpiredBlocks(),
    purgeExpiredAdmissions(),
    purgeExpiredWebAuthnChallenges(),
  ]);
}
