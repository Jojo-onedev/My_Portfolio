import { supabase, missingConfig, configError } from '../../_supabase.js';
import { clientIp, rateLimit } from '../../_rateLimit.js';
import { logSecurityEvent } from '../../_securityLog.js';
import {
  consumeBackupCode,
  deleteChallenge,
  getTwoFactorForUser,
  hashOtp,
  readChallenge,
  safeEqualHex,
  updateChallenge,
  verifyChallengeToken,
} from '../../_adminTwoFactor.js';
import { verifyTotp } from '../../_totp.js';
import { admitSession } from '../../_adminSessions.js';

const MAX_ATTEMPTS = 5;

function readBody(body) {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return body || {};
}

async function revokeSession(session) {
  if (!session?.access_token) return;
  try {
    await supabase.auth.admin.signOut(session.access_token);
  } catch (error) {
    console.error('Admin session revoke error:', error?.message || error);
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  res.setHeader('Cache-Control', 'no-store');

  if (missingConfig) return res.status(500).json(configError());

  const ip = clientIp(req);
  const limit = await rateLimit({
    namespace: 'admin:login:verify',
    key: ip,
    limit: 20,
    windowSeconds: 600,
  });

  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfter));
    return res.status(429).json({
      error: 'rate_limited',
      message: 'Trop de tentatives. Réessayez dans quelques minutes.',
      retryAfter: limit.retryAfter,
    });
  }

  const body = readBody(req.body);
  const challengeToken = String(body.challengeToken || '').trim();
  const code = String(body.code || '').trim();

  const check = verifyChallengeToken(challengeToken);
  if (!check.ok) {
    await logSecurityEvent({
      type: 'admin_2fa_failed',
      outcome: 'fail',
      req,
      reason: check.reason || 'invalid_challenge',
      status: 401,
    });
    return res.status(401).json({
      error: 'invalid_challenge',
      message: 'Session de validation invalide ou expirée.',
    });
  }

  const record = await readChallenge(check.nonce);
  if (!record) {
    return res.status(401).json({
      error: 'challenge_expired',
      message: 'Session de validation expirée. Reconnectez-vous.',
    });
  }

  if (!record.expiresAt || Date.parse(record.expiresAt) <= Date.now()) {
    await deleteChallenge(check.nonce);
    return res.status(401).json({
      error: 'challenge_expired',
      message: 'Code expiré. Reconnectez-vous.',
    });
  }

  if (Number(record.attempts || 0) >= MAX_ATTEMPTS) {
    await deleteChallenge(check.nonce);
    await revokeSession(record.session);

    await logSecurityEvent({
      type: 'admin_2fa_locked',
      outcome: 'blocked',
      req,
      email: record.email,
      userId: record.userId,
      reason: 'too_many_bad_codes',
      status: 429,
      alert: true,
    });

    return res.status(429).json({
      error: 'too_many_attempts',
      message: 'Trop de codes invalides. Reconnectez-vous.',
    });
  }

  if (record.method === 'passkey') {
    return res.status(400).json({
      error: 'passkey_required',
      message: 'Utilisez votre passkey pour valider cette connexion.',
    });
  }

  if (!code) {
    return res.status(400).json({ error: 'missing_code', message: 'Saisissez votre code.' });
  }

  let valid;
  if (record.method === 'email') {
    valid = safeEqualHex(hashOtp(code, record.userId), record.codeHash);
  } else {
    const twoFactor = await getTwoFactorForUser(record.userId);
    valid = Boolean(twoFactor.totpSecret) && verifyTotp(twoFactor.totpSecret, code);
  }

  // A backup code works for both methods and is consumed on success.
  if (!valid) {
    valid = await consumeBackupCode(record.userId, code);
  }

  if (!valid) {
    const attempts = Number(record.attempts || 0) + 1;
    const locked = attempts >= MAX_ATTEMPTS;

    if (locked) {
      await deleteChallenge(check.nonce);
      await revokeSession(record.session);
    } else {
      try {
        await updateChallenge(check.nonce, { ...record, attempts });
      } catch (error) {
        console.error('2FA challenge update error:', error?.message || error);
      }
    }

    await logSecurityEvent({
      type: 'admin_2fa_failed',
      outcome: 'fail',
      req,
      email: record.email,
      userId: record.userId,
      reason: 'bad_code',
      status: 401,
      details: `method=${record.method}; attempts=${attempts}`,
      alert: true,
    });

    return res.status(401).json({
      error: 'invalid_code',
      message: locked
        ? 'Trop de codes invalides. Reconnectez-vous.'
        : `Code invalide. ${MAX_ATTEMPTS - attempts} tentative(s) restante(s).`,
      attemptsLeft: Math.max(0, MAX_ATTEMPTS - attempts),
    });
  }

  await deleteChallenge(check.nonce);

  const admission = await admitSession(record.session?.access_token, {
    userId: record.userId,
    email: record.email,
    method: `2fa:${record.method}`,
    ip: record.ip || ip,
    userAgent: record.userAgent || req.headers?.['user-agent'] || '',
  });

  if (!admission.ok) {
    await revokeSession(record.session);
    await logSecurityEvent({
      type: 'admin_2fa_failed',
      outcome: 'fail',
      req,
      email: record.email,
      userId: record.userId,
      reason: admission.reason || 'session_admission_failed',
      status: 500,
    });
    return res.status(500).json({
      error: 'session_admission_failed',
      message: 'Impossible de sécuriser la session. Reconnectez-vous.',
    });
  }

  await logSecurityEvent({
    type: 'admin_2fa_success',
    outcome: 'success',
    req,
    email: record.email,
    userId: record.userId,
    reason: `method:${record.method}`,
    status: 200,
  });

  return res.status(200).json({
    ok: true,
    session: record.session,
    user: { id: record.userId, email: record.email || '' },
  });
}
