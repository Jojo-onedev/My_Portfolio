import { missingConfig, configError } from '../../_supabase.js';
import { clientIp, rateLimit } from '../../_rateLimit.js';
import { logSecurityEvent, maskEmail } from '../../_securityLog.js';
import {
  generateEmailOtp,
  hashOtp,
  readChallenge,
  twoFactorConfigured,
  updateChallenge,
  verifyChallengeToken,
} from '../../_adminTwoFactor.js';
import { sendMail, buildAdminOtpEmail, getMailerooConfig } from '../../_email.js';

const OTP_MINUTES = 10;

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

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  res.setHeader('Cache-Control', 'no-store');

  if (missingConfig) return res.status(500).json(configError());

  if (!twoFactorConfigured()) {
    return res.status(503).json({ error: 'two_factor_not_configured' });
  }

  const ip = clientIp(req);
  const limit = await rateLimit({
    namespace: 'admin:login:resend',
    key: ip,
    limit: 4,
    windowSeconds: 600,
  });

  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfter));
    return res.status(429).json({
      error: 'rate_limited',
      message: 'Trop de demandes de code. Réessayez dans quelques minutes.',
      retryAfter: limit.retryAfter,
    });
  }

  if (!getMailerooConfig().configured) {
    return res.status(503).json({
      error: 'email_not_configured',
      message: "L'envoi d'e-mail n'est pas configuré.",
    });
  }

  const body = readBody(req.body);
  const challengeToken = String(body.challengeToken || '').trim();

  const check = verifyChallengeToken(challengeToken);
  if (!check.ok) {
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

  if (record.method !== 'email') {
    return res.status(400).json({
      error: 'not_email_challenge',
      message: 'Ce challenge utilise une application d’authentification.',
    });
  }

  if (!record.expiresAt || Date.parse(record.expiresAt) <= Date.now()) {
    return res.status(401).json({
      error: 'challenge_expired',
      message: 'Code expiré. Reconnectez-vous.',
    });
  }

  const code = generateEmailOtp();
  const codeHash = hashOtp(code, record.userId);

  try {
    await updateChallenge(check.nonce, {
      ...record,
      codeHash,
      attempts: 0,
      expiresAt: new Date(Date.now() + OTP_MINUTES * 60 * 1000).toISOString(),
    });
  } catch (error) {
    console.error('2FA resend update error:', error?.message || error);
    return res.status(500).json({ error: 'resend_failed' });
  }

  try {
    const mail = buildAdminOtpEmail({
      code,
      minutes: OTP_MINUTES,
      email: maskEmail(record.email),
      ip,
      at: new Date().toISOString(),
    });

    await sendMail({
      to: record.email,
      toName: 'Admin',
      ...mail,
      tags: ['admin-2fa'],
    });
  } catch (error) {
    console.error('Admin OTP resend email error:', error?.message || error);
    await logSecurityEvent({
      type: 'admin_login_failed',
      outcome: 'fail',
      req,
      email: record.email,
      userId: record.userId,
      reason: 'otp_resend_email_failed',
      status: 502,
      details: error?.message || '',
    });
    return res.status(502).json({
      error: 'email_send_failed',
      message: "Impossible d'envoyer le code par e-mail. Réessayez.",
    });
  }

  await logSecurityEvent({
    type: 'admin_login_mfa_required',
    outcome: 'success',
    req,
    email: record.email,
    userId: record.userId,
    reason: 'email_otp_resent',
    status: 200,
  });

  return res.status(200).json({
    ok: true,
    method: 'email',
    sentTo: maskEmail(record.email),
    expiresIn: OTP_MINUTES * 60,
  });
}
