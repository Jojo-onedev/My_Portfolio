import { supabase, supabaseAuth, missingConfig, configError } from '../_supabase.js';
import { isAdminUser } from '../_adminAuth.js';
import { clientIp, rateLimit } from '../_rateLimit.js';
import {
  logSecurityEvent,
  isIpBlocked,
  setIpBlock,
  maskEmail,
} from '../_securityLog.js';
import {
  createChallenge,
  deleteChallenge,
  generateEmailOtp,
  getTwoFactorForUser,
  hashOtp,
  twoFactorConfigured,
} from '../_adminTwoFactor.js';
import { admitSession } from '../_adminSessions.js';
import { hasPasskeys } from '../_adminPasskeys.js';
import { sendMail, buildAdminOtpEmail, getMailerooConfig } from '../_email.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const OTP_MINUTES = 10;
// Strict mode: until a second factor is enabled, a password-only session can
// only reach /api/admin/security/two-factor.
const REQUIRE_MFA = String(process.env.ADMIN_REQUIRE_2FA || '').toLowerCase() === 'true';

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

function sessionPayload(session) {
  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_in: session.expires_in,
    expires_at: session.expires_at,
    token_type: session.token_type,
  };
}

async function revokeSession(session) {
  if (!session?.access_token) return;
  try {
    await supabase.auth.admin.signOut(session.access_token);
  } catch (error) {
    console.error('Admin session revoke error:', error?.message || error);
  }
}

function noStore(res) {
  res.setHeader('Cache-Control', 'no-store');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  noStore(res);

  if (missingConfig) return res.status(500).json(configError());

  const body = readBody(req.body);
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const ip = clientIp(req);

  if (!EMAIL_RE.test(email) || !password) {
    return res.status(400).json({
      error: 'invalid_request',
      message: 'Renseignez un e-mail et un mot de passe valides.',
    });
  }

  // 1. Manual / automatic IP blocks come first.
  const block = await isIpBlocked(ip);
  if (block) {
    const retryAfter = Math.max(
      1,
      Math.ceil((Date.parse(block.until) - Date.now()) / 1000) || 60
    );

    await logSecurityEvent({
      type: 'admin_login_blocked',
      outcome: 'blocked',
      req,
      email,
      reason: 'ip_blocked',
      status: 403,
      details: block.reason || '',
      throttleSeconds: 30,
      alert: true,
    });

    res.setHeader('Retry-After', String(retryAfter));
    return res.status(403).json({
      error: 'ip_blocked',
      message: 'Accès temporairement bloqué. Réessayez plus tard.',
      retryAfter,
    });
  }

  // 2. Two independent limits: per IP and per e-mail.
  const ipLimit = await rateLimit({
    namespace: 'admin:login:ip',
    key: ip,
    limit: 10,
    windowSeconds: 600,
  });
  const emailLimit = await rateLimit({
    namespace: 'admin:login:email',
    key: email,
    limit: 5,
    windowSeconds: 600,
  });

  if (!ipLimit.allowed || !emailLimit.allowed) {
    const retryAfter = Math.max(ipLimit.retryAfter, emailLimit.retryAfter, 60);

    // Automatic block after the limit is exceeded. It is temporary so a real
    // admin who mistyped a password a few times can recover.
    try {
      await setIpBlock(ip, 15 * 60 * 1000, 'auto: trop de tentatives de connexion admin');
    } catch (error) {
      console.error('Auto block error:', error?.message || error);
    }

    await logSecurityEvent({
      type: 'admin_login_rate_limited',
      outcome: 'blocked',
      req,
      email,
      reason: 'too_many_attempts',
      status: 429,
      details: 'IP bloquée automatiquement 15 minutes',
      alert: true,
    });

    res.setHeader('Retry-After', String(retryAfter));
    return res.status(429).json({
      error: 'rate_limited',
      message: 'Trop de tentatives. Accès bloqué pendant 15 minutes.',
      retryAfter,
    });
  }

  // 3. Validate the password with Supabase Auth (server-side, so failures are
  //    visible to the security log).
  let authData;
  try {
    const { data, error } = await supabaseAuth.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data?.user || !data?.session) {
      await logSecurityEvent({
        type: 'admin_login_failed',
        outcome: 'fail',
        req,
        email,
        reason: 'bad_password',
        status: 401,
        details: error?.message || '',
        alert: true,
      });

      return res.status(401).json({
        error: 'invalid_credentials',
        message: 'Identifiants invalides.',
      });
    }

    authData = data;
  } catch (error) {
    console.error('Admin login error:', error?.message || error);
    await logSecurityEvent({
      type: 'admin_login_failed',
      outcome: 'fail',
      req,
      email,
      reason: 'auth_error',
      status: 500,
      details: error?.message || '',
    });
    return res.status(500).json({ error: 'login_failed' });
  }

  const user = authData.user;
  const session = sessionPayload(authData.session);

  // 4. The account must belong to admin_users.
  const allowed = await isAdminUser(user);
  if (!allowed) {
    await revokeSession(authData.session);

    await logSecurityEvent({
      type: 'admin_login_forbidden',
      outcome: 'fail',
      req,
      email: user.email || email,
      userId: user.id,
      reason: 'not_admin',
      status: 403,
      alert: true,
    });

    return res.status(403).json({
      error: 'not_admin',
      message: "Ce compte n'est pas autorisé à administrer ce site.",
    });
  }

  // 5. Second factor.
  const twoFactor = await getTwoFactorForUser(user.id);
  const passkeyAvailable = await hasPasskeys(user.id);

  if (twoFactor.enabled) {
    if (!twoFactorConfigured()) {
      await revokeSession(authData.session);
      await logSecurityEvent({
        type: 'admin_login_failed',
        outcome: 'fail',
        req,
        email: user.email,
        userId: user.id,
        reason: '2fa_secret_missing',
        status: 500,
      });
      return res.status(500).json({
        error: 'two_factor_misconfigured',
        message: 'La double authentification est mal configurée. Contactez le support.',
      });
    }

    let method = twoFactor.method;

    if (method === 'email' && !getMailerooConfig().configured && twoFactor.totpSecret) {
      // E-mail delivery unavailable: fall back to TOTP when possible.
      method = 'totp';
    }

    if (method === 'email') {
      if (!getMailerooConfig().configured) {
        await revokeSession(authData.session);
        await logSecurityEvent({
          type: 'admin_login_failed',
          outcome: 'fail',
          req,
          email: user.email,
          userId: user.id,
          reason: 'email_otp_not_configured',
          status: 503,
        });
        return res.status(503).json({
          error: 'email_not_configured',
          message: "L'envoi d'e-mail n'est pas configuré. Contactez le support.",
        });
      }

      const code = generateEmailOtp();
      const codeHash = hashOtp(code, user.id);

      let challenge;
      try {
        challenge = await createChallenge({
          userId: user.id,
          email: user.email || email,
          method: 'email',
          session,
          ip,
          userAgent: req.headers?.['user-agent'] || '',
          codeHash,
        });
      } catch (error) {
        console.error('2FA challenge error:', error?.message || error);
        await revokeSession(authData.session);
        return res.status(500).json({ error: 'challenge_failed' });
      }

      try {
        const mail = buildAdminOtpEmail({
          code,
          minutes: OTP_MINUTES,
          email: maskEmail(user.email || email),
          ip,
          at: new Date().toISOString(),
        });

        await sendMail({
          to: user.email,
          toName: 'Admin',
          ...mail,
          tags: ['admin-2fa'],
        });
      } catch (error) {
        console.error('Admin OTP email error:', error?.message || error);
        await deleteChallenge(challenge.nonce);
        await revokeSession(authData.session);

        await logSecurityEvent({
          type: 'admin_login_failed',
          outcome: 'fail',
          req,
          email: user.email || email,
          userId: user.id,
          reason: 'otp_email_failed',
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
        email: user.email || email,
        userId: user.id,
        reason: 'email_otp_sent',
        status: 200,
      });

      return res.status(200).json({
        mfaRequired: true,
        method: 'email',
        challengeToken: challenge.token,
        sentTo: maskEmail(user.email || email),
        expiresIn: OTP_MINUTES * 60,
        passkeyAvailable,
      });
    }

    // TOTP (or e-mail fallback).
    if (!twoFactor.totpSecret) {
      await revokeSession(authData.session);
      await logSecurityEvent({
        type: 'admin_login_failed',
        outcome: 'fail',
        req,
        email: user.email || email,
        userId: user.id,
        reason: 'totp_secret_missing',
        status: 500,
      });
      return res.status(500).json({
        error: 'two_factor_misconfigured',
        message: 'La double authentification est mal configurée. Contactez le support.',
      });
    }

    let challenge;
    try {
      challenge = await createChallenge({
        userId: user.id,
        email: user.email || email,
        method: 'totp',
        session,
        ip,
        userAgent: req.headers?.['user-agent'] || '',
      });
    } catch (error) {
      console.error('2FA challenge error:', error?.message || error);
      await revokeSession(authData.session);
      return res.status(500).json({ error: 'challenge_failed' });
    }

    await logSecurityEvent({
      type: 'admin_login_mfa_required',
      outcome: 'success',
      req,
      email: user.email || email,
      userId: user.id,
      reason: 'totp_required',
      status: 200,
    });

    return res.status(200).json({
      mfaRequired: true,
      method: 'totp',
      challengeToken: challenge.token,
      expiresIn: OTP_MINUTES * 60,
      passkeyAvailable,
    });
  }

  // 5b. Password accepted and a passkey is registered: require the passkey as
  // the second factor (also covers admins who only use a passkey, without TOTP).
  if (passkeyAvailable) {
    let challenge;
    try {
      challenge = await createChallenge({
        userId: user.id,
        email: user.email || email,
        method: 'passkey',
        session,
        ip,
        userAgent: req.headers?.['user-agent'] || '',
      });
    } catch (error) {
      console.error('2FA challenge error:', error?.message || error);
      await revokeSession(authData.session);
      return res.status(500).json({ error: 'challenge_failed' });
    }

    await logSecurityEvent({
      type: 'admin_login_mfa_required',
      outcome: 'success',
      req,
      email: user.email || email,
      userId: user.id,
      reason: 'passkey_required',
      status: 200,
    });

    return res.status(200).json({
      mfaRequired: true,
      method: 'passkey',
      challengeToken: challenge.token,
      expiresIn: OTP_MINUTES * 60,
      passkeyAvailable: true,
    });
  }

  // 6. No second factor yet: return the session and recommend enabling 2FA.
  //    The session is registered server-side so admin APIs accept it.
  const admission = await admitSession(session.access_token, {
    userId: user.id,
    email: user.email || email,
    method: 'password',
    mfaPending: REQUIRE_MFA,
    ip,
    userAgent: req.headers?.['user-agent'] || '',
  });

  if (!admission.ok) {
    await revokeSession(authData.session);
    await logSecurityEvent({
      type: 'admin_login_failed',
      outcome: 'fail',
      req,
      email: user.email || email,
      userId: user.id,
      reason: admission.reason || 'session_admission_failed',
      status: 500,
    });
    return res.status(500).json({
      error: 'session_admission_failed',
      message: 'Impossible de sécuriser la session. Réessayez.',
    });
  }

  await logSecurityEvent({
    type: 'admin_login_success',
    outcome: 'success',
    req,
    email: user.email || email,
    userId: user.id,
    reason: 'password',
    status: 200,
  });

  return res.status(200).json({
    ok: true,
    session,
    user: { id: user.id, email: user.email || '' },
    mfaEnabled: false,
    mfaSetupRequired: REQUIRE_MFA,
  });
}
