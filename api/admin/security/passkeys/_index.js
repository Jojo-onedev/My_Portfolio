import { createHash } from 'node:crypto';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import { bearerToken, requireAdmin } from '../../../_adminAuth.js';
import { enforceRateLimit } from '../../../_rateLimit.js';
import { confirmSessionMfa } from '../../../_adminSessions.js';
import { getTwoFactorForUser } from '../../../_adminTwoFactor.js';
import {
  addPasskey,
  createWebAuthnChallenge,
  deletePasskey,
  deleteWebAuthnChallenge,
  getWebAuthnConfig,
  listPasskeys,
  passkeysConfigured,
  publicPasskey,
  readWebAuthnChallenge,
  renamePasskey,
  sanitizePasskeyName,
} from '../../../_adminPasskeys.js';
import { logSecurityEvent } from '../../../_securityLog.js';
import { logAction } from '../../../_auditLog.js';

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

async function logPasskeyChange({ req, admin, type, reason, details }) {
  await logSecurityEvent({
    type,
    outcome: 'success',
    req,
    email: admin.email || '',
    userId: admin.id,
    reason,
    status: 200,
    details,
  });

  await logAction({
    actor: admin.email || admin.id,
    action: type,
    target: admin.email || admin.id,
    details,
  });
}

export default async function handler(req, res) {
  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  const admin = await requireAdmin(req, res, { allowMfaPending: true });
  if (!admin) return;

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'admin:security:passkeys',
      limit: 30,
      windowSeconds: 60,
    }))
  ) {
    return undefined;
  }

  if (req.method === 'GET') {
    const passkeys = await listPasskeys(admin.id);
    const config = getWebAuthnConfig(req);
    return res.status(200).json({
      passkeys: passkeys.map(publicPasskey),
      passkeyCount: passkeys.length,
      serverConfigured: passkeysConfigured(),
      webauthnConfigured: config.configured,
      rpID: config.rpID,
      required: REQUIRE_MFA,
    });
  }

  const body = readBody(req.body);
  const action = String(body.action || '').trim();

  if (!passkeysConfigured()) {
    return res.status(503).json({
      error: 'passkey_not_configured',
      message: 'ADMIN_SECURITY_SECRET manquant côté serveur : les passkeys ne peuvent pas être utilisées.',
    });
  }

  try {
    if (action === 'begin_registration') {
      const config = getWebAuthnConfig(req);
      if (!config.configured) {
        return res.status(503).json({
          error: 'webauthn_not_configured',
          message: 'Origine WebAuthn indisponible. Configurez SITE_URL ou WEBAUTHN_ORIGIN.',
        });
      }

      const existing = await listPasskeys(admin.id);
      const userID = new Uint8Array(
        createHash('sha256').update(String(admin.id)).digest()
      ).slice(0, 16);

      const options = await generateRegistrationOptions({
        rpName: config.rpName,
        rpID: config.rpID,
        userName: admin.email || admin.id,
        userDisplayName: admin.email || 'Admin',
        userID,
        attestationType: 'none',
        excludeCredentials: existing.map((passkey) => ({
          id: passkey.id,
          ...(passkey.transports.length ? { transports: passkey.transports } : {}),
        })),
        authenticatorSelection: {
          residentKey: 'preferred',
          userVerification: 'preferred',
        },
      });

      const challengeId = await createWebAuthnChallenge('registration', {
        userId: admin.id,
        email: admin.email || '',
        challenge: options.challenge,
      });

      return res.status(200).json({ ok: true, challengeId, options });
    }

    if (action === 'finish_registration') {
      const config = getWebAuthnConfig(req);
      if (!config.configured) {
        return res.status(503).json({
          error: 'webauthn_not_configured',
          message: 'Origine WebAuthn indisponible. Configurez SITE_URL ou WEBAUTHN_ORIGIN.',
        });
      }

      const challengeId = String(body.challengeId || '').trim();
      const response = body.response;
      if (!challengeId || !response || typeof response !== 'object') {
        return res.status(400).json({ error: 'missing_registration_response' });
      }

      const challenge = await readWebAuthnChallenge(challengeId, 'registration');
      if (!challenge || String(challenge.userId) !== String(admin.id)) {
        await deleteWebAuthnChallenge(challengeId);
        return res.status(400).json({
          error: 'challenge_expired',
          message: 'Demande d’enregistrement expirée. Réessayez.',
        });
      }

      // One-time challenge: remove it before verifying so a failed attempt
      // cannot be replayed.
      await deleteWebAuthnChallenge(challengeId);

      let verification;
      try {
        verification = await verifyRegistrationResponse({
          response,
          expectedChallenge: challenge.challenge,
          expectedOrigin: config.origin,
          expectedRPID: config.rpID,
          requireUserVerification: false,
        });
      } catch (error) {
        console.error('Passkey registration verify error:', error?.message || error);
        verification = { verified: false };
      }

      if (!verification.verified || !verification.registrationInfo?.credential) {
        await logSecurityEvent({
          type: 'admin_passkey_failed',
          outcome: 'fail',
          req,
          email: admin.email || '',
          userId: admin.id,
          reason: 'registration_verification_failed',
          status: 400,
        });
        return res.status(400).json({
          error: 'passkey_verification_failed',
          message: 'La passkey n’a pas pu être vérifiée. Réessayez.',
        });
      }

      const { registrationInfo } = verification;
      const credential = registrationInfo.credential;
      const transports =
        Array.isArray(credential.transports) && credential.transports.length
          ? credential.transports
          : Array.isArray(response?.response?.transports)
            ? response.response.transports
            : [];

      const name = sanitizePasskeyName(body.name);
      let saved;
      try {
        saved = await addPasskey(admin.id, {
          id: credential.id,
          publicKey: Buffer.from(credential.publicKey).toString('base64url'),
          counter: credential.counter || 0,
          transports,
          name,
          deviceType: registrationInfo.credentialDeviceType || '',
          backedUp: Boolean(registrationInfo.credentialBackedUp),
          createdAt: new Date().toISOString(),
        });
      } catch (error) {
        if (error?.message === 'passkey_already_registered') {
          return res.status(409).json({
            error: 'passkey_already_registered',
            message: 'Cette passkey est déjà enregistrée.',
          });
        }
        if (error?.message === 'too_many_passkeys') {
          return res.status(400).json({
            error: 'too_many_passkeys',
            message: 'Nombre maximum de passkeys atteint (10).',
          });
        }
        throw error;
      }

      await confirmSessionMfa(bearerToken(req));

      await logPasskeyChange({
        req,
        admin,
        type: 'admin_passkey_added',
        reason: 'registration',
        details: `Passkey ajoutée: ${saved.name}`,
      });

      return res.status(200).json({
        ok: true,
        passkey: publicPasskey(saved),
        passkeys: (await listPasskeys(admin.id)).map(publicPasskey),
      });
    }

    if (action === 'rename') {
      const id = String(body.id || '').trim();
      const name = sanitizePasskeyName(body.name);
      if (!id) return res.status(400).json({ error: 'missing_passkey_id' });

      const updated = await renamePasskey(admin.id, id, name);
      if (!updated) return res.status(404).json({ error: 'passkey_not_found' });

      await logPasskeyChange({
        req,
        admin,
        type: 'admin_passkey_renamed',
        reason: 'rename',
        details: `Passkey renommée: ${updated.name}`,
      });

      return res.status(200).json({
        ok: true,
        passkey: publicPasskey(updated),
        passkeys: (await listPasskeys(admin.id)).map(publicPasskey),
      });
    }

    if (action === 'delete') {
      const id = String(body.id || '').trim();
      if (!id) return res.status(400).json({ error: 'missing_passkey_id' });

      const existing = await listPasskeys(admin.id);
      if (!existing.some((passkey) => passkey.id === id)) {
        return res.status(404).json({ error: 'passkey_not_found' });
      }

      if (REQUIRE_MFA && existing.length <= 1) {
        const twoFactor = await getTwoFactorForUser(admin.id);
        if (!twoFactor.enabled) {
          return res.status(403).json({
            error: 'mfa_required',
            message:
              'La double authentification est obligatoire : ajoutez ou activez un autre facteur avant de supprimer cette passkey.',
          });
        }
      }

      const removed = await deletePasskey(admin.id, id);
      if (!removed) return res.status(404).json({ error: 'passkey_not_found' });

      await logPasskeyChange({
        req,
        admin,
        type: 'admin_passkey_removed',
        reason: 'manual',
        details: 'Passkey supprimée',
      });

      return res.status(200).json({
        ok: true,
        passkeys: (await listPasskeys(admin.id)).map(publicPasskey),
      });
    }

    return res.status(400).json({ error: 'unknown_action' });
  } catch (error) {
    console.error('Admin passkey action error:', error?.message || error);
    return res.status(500).json({ error: 'passkey_action_failed' });
  }
}
