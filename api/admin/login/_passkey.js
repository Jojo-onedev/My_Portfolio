import {
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { supabase, missingConfig, configError } from '../../_supabase.js';
import { clientIp, rateLimit } from '../../_rateLimit.js';
import { logSecurityEvent } from '../../_securityLog.js';
import {
  deleteChallenge,
  readChallenge,
  updateChallenge,
  verifyChallengeToken,
} from '../../_adminTwoFactor.js';
import {
  findPasskey,
  getWebAuthnConfig,
  listPasskeys,
  passkeysConfigured,
  updatePasskeyUsage,
} from '../../_adminPasskeys.js';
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

  if (!passkeysConfigured()) {
    return res.status(503).json({
      error: 'passkey_not_configured',
      message: 'Les passkeys ne sont pas configurées côté serveur.',
    });
  }

  const ip = clientIp(req);
  const limit = await rateLimit({
    namespace: 'admin:login:passkey',
    key: ip,
    limit: 30,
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
  const action = String(body.action || '').trim();
  const challengeToken = String(body.challengeToken || '').trim();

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
      message: 'Session expirée. Reconnectez-vous.',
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
      reason: 'too_many_bad_passkeys',
      status: 429,
      alert: true,
    });

    return res.status(429).json({
      error: 'too_many_attempts',
      message: 'Trop de tentatives invalides. Reconnectez-vous.',
    });
  }

  const config = getWebAuthnConfig(req);
  if (!config.configured) {
    return res.status(503).json({
      error: 'webauthn_not_configured',
      message: 'Origine WebAuthn indisponible. Configurez SITE_URL ou WEBAUTHN_ORIGIN.',
    });
  }

  try {
    if (action === 'begin') {
      const passkeys = await listPasskeys(record.userId);
      if (passkeys.length === 0) {
        return res.status(400).json({
          error: 'passkey_not_available',
          message: 'Aucune passkey enregistrée pour ce compte.',
        });
      }

      const options = await generateAuthenticationOptions({
        rpID: config.rpID,
        allowCredentials: passkeys.map((passkey) => ({
          id: passkey.id,
          ...(passkey.transports.length ? { transports: passkey.transports } : {}),
        })),
        userVerification: 'preferred',
      });

      await updateChallenge(check.nonce, {
        ...record,
        passkeyChallenge: options.challenge,
        passkeyChallengeExpiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
      });

      return res.status(200).json({ ok: true, options, expiresIn: 300 });
    }

    if (action === 'finish') {
      const response = body.response;
      if (!response || typeof response !== 'object') {
        return res.status(400).json({
          error: 'missing_response',
          message: 'Réponse passkey manquante.',
        });
      }

      if (
        !record.passkeyChallenge ||
        !record.passkeyChallengeExpiresAt ||
        Date.parse(record.passkeyChallengeExpiresAt) <= Date.now()
      ) {
        return res.status(400).json({
          error: 'passkey_challenge_expired',
          message: 'Défi passkey expiré. Réessayez.',
        });
      }

      const saved = await findPasskey(record.userId, response.id);
      let verification = { verified: false };

      if (saved) {
        try {
          verification = await verifyAuthenticationResponse({
            response,
            expectedChallenge: record.passkeyChallenge,
            expectedOrigin: config.origin,
            expectedRPID: config.rpID,
            credential: {
              id: saved.id,
              publicKey: new Uint8Array(Buffer.from(saved.publicKey, 'base64url')),
              counter: Number(saved.counter) || 0,
              transports: saved.transports || [],
            },
            requireUserVerification: false,
          });
        } catch (error) {
          console.error('Passkey authentication verify error:', error?.message || error);
          verification = { verified: false };
        }
      }

      if (!verification.verified) {
        const attempts = Number(record.attempts || 0) + 1;
        const locked = attempts >= MAX_ATTEMPTS;

        if (locked) {
          await deleteChallenge(check.nonce);
          await revokeSession(record.session);
        } else {
          try {
            await updateChallenge(check.nonce, {
              ...record,
              attempts,
              passkeyChallenge: '',
              passkeyChallengeExpiresAt: '',
            });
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
          reason: saved ? 'bad_passkey' : 'unknown_passkey',
          status: 401,
          details: `method=passkey; attempts=${attempts}`,
          alert: true,
        });

        return res.status(401).json({
          error: 'invalid_passkey',
          message: locked
            ? 'Trop de tentatives invalides. Reconnectez-vous.'
            : `Passkey refusée. ${MAX_ATTEMPTS - attempts} tentative(s) restante(s).`,
          attemptsLeft: Math.max(0, MAX_ATTEMPTS - attempts),
        });
      }

      await deleteChallenge(check.nonce);
      await updatePasskeyUsage(record.userId, saved.id, verification.authenticationInfo.newCounter);

      const admission = await admitSession(record.session?.access_token, {
        userId: record.userId,
        email: record.email,
        method: '2fa:passkey',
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
        reason: 'method:passkey',
        status: 200,
        details: `passkey=${saved.name}`,
      });

      return res.status(200).json({
        ok: true,
        session: record.session,
        user: { id: record.userId, email: record.email || '' },
      });
    }

    return res.status(400).json({ error: 'unknown_action' });
  } catch (error) {
    console.error('Admin passkey login error:', error?.message || error);
    return res.status(500).json({ error: 'passkey_login_failed' });
  }
}
