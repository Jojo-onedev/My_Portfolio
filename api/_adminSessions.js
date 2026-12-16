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
const SESSION_RECORD_RE = /^[a-f0-9]{32}$/;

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
  {
    userId,
    email = '',
    method = 'password',
    mfaPending = false,
    ip = '',
    userAgent = '',
  } = {}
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
    ip: String(ip || '').slice(0, 64),
    userAgent: String(userAgent || '').slice(0, 300),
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

function recordIdFromKey(key) {
  const value = String(key || '');
  if (!value.startsWith(ADMIT_PREFIX)) return '';
  return value.slice(ADMIT_PREFIX.length);
}

/**
 * List active admin sessions for the security dashboard. The raw Supabase
 * session id is never returned; the opaque hash suffix identifies the row for
 * individual revocation.
 */
export async function listActiveSessions({ userId = '' } = {}) {
  try {
    const { data, error } = await supabase
      .from('settings')
      .select('key, value')
      .like('key', `${ADMIT_PREFIX}%`);

    if (error) {
      console.error('Session admission list error:', error.message);
      return [];
    }

    const now = Date.now();
    const wantedUser = String(userId || '').trim();
    const sessions = [];

    for (const row of data || []) {
      const id = recordIdFromKey(row.key);
      if (!SESSION_RECORD_RE.test(id)) continue;

      let parsed;
      try {
        parsed = JSON.parse(row.value);
      } catch {
        continue;
      }
      if (!parsed || typeof parsed !== 'object') continue;
      if (!parsed.expiresAt || Date.parse(parsed.expiresAt) <= now) continue;
      if (wantedUser && String(parsed.userId || '') !== wantedUser) continue;

      sessions.push({
        id,
        sessionId: String(parsed.sessionId || ''),
        userId: String(parsed.userId || ''),
        email: String(parsed.email || ''),
        method: String(parsed.method || 'password'),
        mfaPending: Boolean(parsed.mfaPending),
        admittedAt: String(parsed.admittedAt || ''),
        expiresAt: String(parsed.expiresAt || ''),
        mfaConfirmedAt: String(parsed.mfaConfirmedAt || ''),
        ip: String(parsed.ip || ''),
        userAgent: String(parsed.userAgent || ''),
      });
    }

    return sessions.sort((a, b) =>
      String(b.admittedAt || '').localeCompare(String(a.admittedAt || ''))
    );
  } catch (error) {
    console.error('Session admission list error:', error?.message || error);
    return [];
  }
}

/**
 * Revoke one session admission by its opaque record id. When `userId` is
 * provided the record must belong to that admin (prevents cross-account
 * revocation through a guessed id).
 */
export async function revokeSessionById(id, { userId = '' } = {}) {
  const recordId = String(id || '').trim();
  if (!SESSION_RECORD_RE.test(recordId)) {
    return { ok: false, reason: 'invalid_id' };
  }

  const key = `${ADMIT_PREFIX}${recordId}`;

  try {
    const { data, error } = await supabase
      .from('settings')
      .select('value')
      .eq('key', key)
      .maybeSingle();

    if (error) {
      console.error('Session admission read error:', error.message);
      return { ok: false, reason: 'read_failed' };
    }
    if (!data?.value) return { ok: false, reason: 'not_found' };

    let parsed;
    try {
      parsed = JSON.parse(data.value);
    } catch {
      parsed = null;
    }

    const wantedUser = String(userId || '').trim();
    if (wantedUser && String(parsed?.userId || '') !== wantedUser) {
      return { ok: false, reason: 'not_found' };
    }

    const { error: deleteError } = await supabase.from('settings').delete().eq('key', key);
    if (deleteError) {
      console.error('Session admission delete error:', deleteError.message);
      return { ok: false, reason: 'delete_failed' };
    }

    return { ok: true, id: recordId, userId: String(parsed?.userId || '') };
  } catch (error) {
    console.error('Session admission revoke error:', error?.message || error);
    return { ok: false, reason: 'revoke_failed' };
  }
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
