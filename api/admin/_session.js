import { supabase, missingConfig, configError } from '../_supabase.js';
import { bearerToken, isAdminUser } from '../_adminAuth.js';
import { enforceRateLimit } from '../_rateLimit.js';
import { logSecurityEvent } from '../_securityLog.js';
import { isSessionAdmitted, revokeSessionAdmission } from '../_adminSessions.js';
import { getTwoFactorForUser } from '../_adminTwoFactor.js';
import { listPasskeys } from '../_adminPasskeys.js';

async function resolveSession(req, res) {
  const token = bearerToken(req);
  if (!token) {
    await logSecurityEvent({
      type: 'admin_api_unauthorized',
      outcome: 'fail',
      req,
      reason: 'missing_token',
      status: 401,
      throttleSeconds: 120,
    });
    res.status(401).json({ error: 'Missing access token' });
    return null;
  }

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    await logSecurityEvent({
      type: 'admin_api_unauthorized',
      outcome: 'fail',
      req,
      reason: 'invalid_token',
      status: 401,
      throttleSeconds: 60,
    });
    res.status(401).json({ error: 'Invalid or expired session' });
    return null;
  }

  const admin = await isAdminUser(data.user);
  if (!admin) {
    await logSecurityEvent({
      type: 'admin_login_forbidden',
      outcome: 'fail',
      req,
      email: data.user.email || '',
      userId: data.user.id,
      reason: 'session_not_admin',
      status: 403,
      throttleSeconds: 60,
    });
    res.status(403).json({ error: 'not_admin' });
    return null;
  }

  const admission = await isSessionAdmitted(token, data.user.id);
  if (!admission.admitted) {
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
    res.status(403).json({
      error: 'session_not_verified',
      message: 'Session non validée. Reconnectez-vous depuis la page de connexion admin.',
    });
    return null;
  }

  return { token, user: data.user, mfaPending: Boolean(admission.entry?.mfaPending) };
}

export default async function handler(req, res) {
  if (!['GET', 'DELETE'].includes(req.method)) {
    res.setHeader('Allow', ['GET', 'DELETE']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'admin:session',
      limit: 60,
      windowSeconds: 60,
    }))
  ) {
    return undefined;
  }

  if (missingConfig) return res.status(500).json(configError());

  const session = await resolveSession(req, res);
  if (!session) return undefined;

  if (req.method === 'DELETE') {
    await revokeSessionAdmission(session.token);
    try {
      await supabase.auth.admin.signOut(session.token);
    } catch (error) {
      console.error('Admin signOut error:', error?.message || error);
    }

    await logSecurityEvent({
      type: 'admin_logout',
      outcome: 'success',
      req,
      email: session.user.email || '',
      userId: session.user.id,
      reason: 'manual',
      status: 200,
    });

    return res.status(200).json({ ok: true });
  }

  const twoFactor = await getTwoFactorForUser(session.user.id);
  const passkeys = await listPasskeys(session.user.id);
  const mfaEnabled = Boolean(twoFactor.enabled || passkeys.length > 0);

  return res.status(200).json({
    admin: true,
    email: session.user.email || null,
    userId: session.user.id,
    mfaEnabled,
    mfaMethod: twoFactor.enabled ? twoFactor.method : passkeys.length > 0 ? 'passkey' : null,
    passkeyCount: passkeys.length,
    mfaSetupRequired: Boolean(session.mfaPending && !mfaEnabled),
  });
}
