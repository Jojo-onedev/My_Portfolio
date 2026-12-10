import { createHash } from 'node:crypto';
import { supabase } from './_supabase.js';

/**
 * Server-side session admission.
 *
 * Supabase Auth stays the source of truth for email/password, but a valid
 * Supabase token is NOT enough to call the admin API: this module records the
 * session id issued by our own `POST /api/admin/login` (+ second factor).
 *
 * Without it, someone knowing the password could bypass the 2FA challenge by
 * calling `supabase.auth.signInWithPassword` directly from the browser and then
 * reusing that token on the admin API. `requireAdmin` only accepts sessions
 * present in `security_session_<hash(session_id)>`.
 *
 * Rows are private (`security_*` is hidden by `api/settings` and RLS) and
 * expire automatically.
 */

const ADMIT_PREFIX = 'security_session_';
const DEFAULT_TTL_HOURS = 7 * 24;

function ttlMs() {
  const hours = Number(process.env.ADMIN_SESSION_TTL_HOURS) || DEFAULT_TTL_HOURS;
  return Math.max(1, hours) * 60 * 60 * 1000;
}

function sessionKey(sessionId) {
  const hash = createHash('sha256').update(String(sessionId)).digest('hex').slice(0, 32);
  return `${ADMIT_PREFIX}${hash}`;
}

/** Decode (not verify) a JWT payload. Validity is checked by Supabase first. */
export function decodeJwtPayload(token) {
  const value = String(token || '').trim();
  const parts = value.split('.');
  if (parts.length !== 3) return null;

  try {
    const json = Buffer.from(parts[1], 'base64url').toString('utf8');
    const payload = JSON.parse(json);
    return payload && typeof payload === 'object' ? payload : null;
  } catch {
    return null;
  }
}

export function sessionIdFromToken(token) {
  const payload = decodeJwtPayload(token);
  return String(payload?.session_id || '').trim();
}

export async function admitSession(
  accessToken,
  { userId, email = '', method = 'password', mfaPending = false } = {}
) {
  const sessionId = sessionIdFromToken(accessToken);
  if (!sessionId) return { ok: false, reason: 'missing_session_id' };

  const now = Date.now();
  const entry = {
    sessionId,
    userId: String(userId || ''),
    email: String(email || ''),
    method: String(method || 'password'),
    mfaPending: Boolean(mfaPending),
    admittedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttlMs()).toISOString(),
  };

  const { error } = await supabase
    .from('settings')
    .upsert({ key: sessionKey(sessionId), value: JSON.stringify(entry) }, { onConflict: 'key' });

  if (error) {
    console.error('Session admission write error:', error.message);
    return { ok: false, reason: 'write_failed' };
  }

  return { ok: true, sessionId };
}

export async function isSessionAdmitted(accessToken, userId) {
  const sessionId = sessionIdFromToken(accessToken);
  if (!sessionId) return { admitted: false, reason: 'missing_session_id' };

  try {
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', sessionKey(sessionId))
      .maybeSingle();

    if (error || !data?.value) return { admitted: false, reason: 'not_registered' };

    const parsed = JSON.parse(data.value);
    if (!parsed?.expiresAt || Date.parse(parsed.expiresAt) <= Date.now()) {
      return { admitted: false, reason: 'expired' };
    }

    if (String(parsed.userId || '') !== String(userId || '')) {
      return { admitted: false, reason: 'user_mismatch' };
    }

    return { admitted: true, sessionId, entry: parsed };
  } catch (error) {
    console.error('Session admission read error:', error?.message || error);
    return { admitted: false, reason: 'read_failed' };
  }
}

/**
 * Once the admin has enabled 2FA from a "mfaPending" session, lift the
 * restriction without asking them to log in again.
 */
export async function confirmSessionMfa(accessToken) {
  const sessionId = sessionIdFromToken(accessToken);
  if (!sessionId) return false;

  const key = sessionKey(sessionId);

  try {
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', key)
      .maybeSingle();

    if (error || !data?.value) return false;

    const parsed = JSON.parse(data.value);
    if (!parsed || !parsed.mfaPending) return true;
    if (!parsed.expiresAt || Date.parse(parsed.expiresAt) <= Date.now()) return false;

    parsed.mfaPending = false;
    parsed.mfaConfirmedAt = new Date().toISOString();

    const { error: writeError } = await supabase
      .from('settings')
      .upsert({ key, value: JSON.stringify(parsed) }, { onConflict: 'key' });

    return !writeError;
  } catch (error) {
    console.error('Session admission update error:', error?.message || error);
    return false;
  }
}

export async function revokeSessionAdmission(accessToken) {
  const sessionId = sessionIdFromToken(accessToken);
  if (!sessionId) return false;

  const { error } = await supabase.from('settings').delete().eq('key', sessionKey(sessionId));
  if (error) {
    console.error('Session admission delete error:', error.message);
    return false;
  }
  return true;
}

/** Remove expired admissions so the settings table stays small. */
export async function purgeExpiredAdmissions() {
  try {
    const { data, error } = await supabase
      .from('settings')
      .select('key, value')
      .like('key', `${ADMIT_PREFIX}%`);

    if (error) return;

    const now = Date.now();
    const expired = [];

    for (const row of data || []) {
      try {
        const parsed = JSON.parse(row.value);
        if (!parsed?.expiresAt || Date.parse(parsed.expiresAt) <= now) expired.push(row.key);
      } catch {
        expired.push(row.key);
      }
    }

    if (expired.length) {
      await supabase.from('settings').delete().in('key', expired);
    }
  } catch (error) {
    console.error('Session admission purge error:', error?.message || error);
  }
}
