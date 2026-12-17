import { supabase } from './_supabase.js';
import { logSecurityEvent } from './_securityLog.js';
import { confirmSessionMfa, isSessionAdmitted } from './_adminSessions.js';
import { getTwoFactorForUser } from './_adminTwoFactor.js';
import { hasPasskeys } from './_adminPasskeys.js';
import { enforceRateLimit } from './_rateLimit.js';

const ADMIN_WRITE_LIMIT = 120;
const ADMIN_WRITE_WINDOW_SECONDS = 60;

export function bearerToken(req) {
  const header = req.headers?.authorization || req.headers?.Authorization || '';
  if (typeof header !== 'string' || !header.toLowerCase().startsWith('bearer ')) return null;
  return header.slice(7).trim() || null;
}

/**
 * Membership check against the admin table.
 * Tries the common column names so it works with either
 * `admin_users(user_id)` or `admin_users(id)` / `admin_users(email)`.
 */
export async function isAdminUser(user) {
  if (!user?.id && !user?.email) return false;

  const attempts = [
    { column: 'user_id', value: user.id },
    { column: 'id', value: user.id },
    { column: 'email', value: user.email },
  ];

  for (const { column, value } of attempts) {
    if (!value) continue;

    const { data, error } = await supabase
      .from('admin_users')
      .select('*')
      .eq(column, value)
      .limit(1);

    if (error) {
      const badColumn = /column .* does not exist|Could not find/i.test(error.message);
      if (badColumn) continue;
      console.error('admin_users lookup failed:', error.message);
      return false;
    }

    return (data || []).length > 0;
  }

  return false;
}

/**
 * Strict 2FA mode: a password-only session may only reach the enrollment
 * endpoints until a second factor (TOTP, e-mail or passkey) is active.
 * Enabled by default in production unless ADMIN_REQUIRE_2FA=false.
 */
export function adminTwoFactorRequired() {
  const explicit = String(process.env.ADMIN_REQUIRE_2FA || '').trim().toLowerCase();
  if (explicit === 'true') return true;
  if (explicit === 'false') return false;
  return process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production';
}

/**
 * Validates the Bearer token and admin membership.
 * Writes an error response and returns null when the caller is not allowed.
 */
export async function requireAdmin(req, res, { allowMfaPending = false } = {}) {
  const token = bearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Missing access token' });
    await logSecurityEvent({
      type: 'admin_api_unauthorized',
      outcome: 'fail',
      req,
      reason: 'missing_token',
      status: 401,
      throttleSeconds: 120,
    });
    return null;
  }

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    res.status(401).json({ error: 'Invalid or expired session' });
    await logSecurityEvent({
      type: 'admin_api_unauthorized',
      outcome: 'fail',
      req,
      reason: 'invalid_token',
      status: 401,
      throttleSeconds: 60,
    });
    return null;
  }

  const allowed = await isAdminUser(data.user);
  if (!allowed) {
    res.status(403).json({ error: 'Account is not allowed to administer this site' });
    await logSecurityEvent({
      type: 'admin_api_forbidden',
      outcome: 'fail',
      req,
      email: data.user.email || '',
      userId: data.user.id,
      reason: 'not_admin',
      status: 403,
      throttleSeconds: 60,
    });
    return null;
  }

  // A valid Supabase token is not enough: it must come from our login flow
  // (password + optional second factor). Otherwise someone with the password
  // could skip 2FA by signing in to Supabase directly.
  const admission = await isSessionAdmitted(token, data.user.id);
  if (!admission.admitted) {
    res.status(403).json({
      error: 'session_not_verified',
      message: 'Session non validée. Reconnectez-vous depuis la page de connexion admin.',
    });
    await logSecurityEvent({
      type: 'admin_session_rejected',
      outcome: 'fail',
      req,
      email: data.user.email || '',
      userId: data.user.id,
      reason: admission.reason || 'not_admitted',
      status: 403,
      throttleSeconds: 60,
    });
    return null;
  }

  // Strict mode (ADMIN_REQUIRE_2FA, enabled by default in production): a
  // password-only session may only reach the enrollment endpoints until a
  // second factor is active.
  if (admission.entry?.mfaPending && !allowMfaPending) {
    const twoFactor = await getTwoFactorForUser(data.user.id);
    const hasPasskey = twoFactor.enabled ? false : await hasPasskeys(data.user.id);

    if (twoFactor.enabled || hasPasskey) {
      await confirmSessionMfa(token);
    } else {
      res.status(403).json({
        error: 'mfa_setup_required',
        message: 'Activez la double authentification (TOTP, e-mail ou passkey) pour continuer.',
      });
      await logSecurityEvent({
        type: 'admin_mfa_setup_required',
        outcome: 'blocked',
        req,
        email: data.user.email || '',
        userId: data.user.id,
        reason: 'strict_mode',
        status: 403,
        throttleSeconds: 120,
      });
      return null;
    }
  }

  // Defense in depth: cap admin mutations per authenticated admin so a stolen
  // token cannot spam emails, deliveries or uploads.
  const method = String(req.method || 'GET').toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const allowedByLimit = await enforceRateLimit(req, res, {
      namespace: 'admin:write',
      key: data.user.id || data.user.email || 'admin',
      limit: ADMIN_WRITE_LIMIT,
      windowSeconds: ADMIN_WRITE_WINDOW_SECONDS,
    });
    if (!allowedByLimit) {
      await logSecurityEvent({
        type: 'admin_rate_limited',
        outcome: 'blocked',
        req,
        email: data.user.email || '',
        userId: data.user.id,
        reason: 'admin_write_limit',
        status: 429,
        throttleSeconds: 60,
      });
      return null;
    }
  }

  return data.user;
}
