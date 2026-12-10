import { requireAdmin } from '../../../_adminAuth.js';
import { enforceRateLimit } from '../../../_rateLimit.js';
import {
  disableTwoFactorForUser,
  generateBackupCodes,
  getTwoFactorForUser,
  setBackupCodesForUser,
  setTwoFactorForUser,
  twoFactorConfigured,
} from '../../../_adminTwoFactor.js';
import { buildOtpauthUri, generateTotpSecret, verifyTotp } from '../../../_totp.js';
import { logSecurityEvent } from '../../../_securityLog.js';
import { logAction } from '../../../_auditLog.js';
import { getMailerooConfig } from '../../../_email.js';
import { bearerToken } from '../../../_adminAuth.js';
import { confirmSessionMfa } from '../../../_adminSessions.js';

const ISSUER = process.env.ADMIN_2FA_ISSUER || 'J.ADMIN';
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

function publicStatus(twoFactor) {
  return {
    enabled: Boolean(twoFactor.enabled),
    method: twoFactor.enabled ? twoFactor.method : null,
    backupCodeCount: twoFactor.backupCodeCount || 0,
    updatedAt: twoFactor.updatedAt || '',
    serverConfigured: twoFactorConfigured(),
    emailConfigured: getMailerooConfig().configured,
    required: REQUIRE_MFA,
  };
}

async function logTwoFactorChange({ req, admin, type, reason, details }) {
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
      namespace: 'admin:security:2fa',
      limit: 30,
      windowSeconds: 60,
    }))
  ) {
    return undefined;
  }

  if (req.method === 'GET') {
    const twoFactor = await getTwoFactorForUser(admin.id);
    return res.status(200).json({ twoFactor: publicStatus(twoFactor) });
  }

  const body = readBody(req.body);
  const action = String(body.action || '').trim();

  if (!twoFactorConfigured()) {
    return res.status(503).json({
      error: 'two_factor_not_configured',
      message: 'ADMIN_SECURITY_SECRET manquant côté serveur : la 2FA ne peut pas être activée.',
    });
  }

  try {
    if (action === 'begin_totp') {
      const secret = generateTotpSecret();
      const uri = buildOtpauthUri({
        secret,
        account: admin.email || admin.id,
        issuer: ISSUER,
      });

      return res.status(200).json({ ok: true, secret, otpauthUri: uri, issuer: ISSUER });
    }

    if (action === 'enable_totp') {
      const secret = String(body.secret || '').trim().toUpperCase();
      const code = String(body.code || '').trim();

      if (!secret || secret.length < 16) {
        return res.status(400).json({ error: 'invalid_secret' });
      }

      if (!verifyTotp(secret, code, { window: 1 })) {
        return res.status(400).json({
          error: 'invalid_code',
          message: "Le code ne correspond pas. Vérifiez l'heure de votre téléphone.",
        });
      }

      const backupCodes = generateBackupCodes();
      await setTwoFactorForUser(admin.id, {
        method: 'totp',
        totpSecret: secret,
        backupCodes,
      });

      // Lift the strict-mode restriction immediately on the current session.
      await confirmSessionMfa(bearerToken(req));

      await logTwoFactorChange({
        req,
        admin,
        type: 'admin_2fa_enabled',
        reason: 'totp',
        details: 'Double authentification TOTP activée',
      });

      return res.status(200).json({
        ok: true,
        method: 'totp',
        backupCodes,
        twoFactor: publicStatus(await getTwoFactorForUser(admin.id)),
      });
    }

    if (action === 'enable_email') {
      if (!getMailerooConfig().configured) {
        return res.status(503).json({
          error: 'email_not_configured',
          message: "L'envoi d'e-mail (Maileroo) n'est pas configuré.",
        });
      }

      const current = await getTwoFactorForUser(admin.id);
      const backupCodes = generateBackupCodes();

      await setTwoFactorForUser(admin.id, {
        method: 'email',
        totpSecret: current.totpSecret || '',
        backupCodes,
      });

      await confirmSessionMfa(bearerToken(req));

      await logTwoFactorChange({
        req,
        admin,
        type: 'admin_2fa_enabled',
        reason: 'email',
        details: 'Double authentification par code e-mail activée',
      });

      return res.status(200).json({
        ok: true,
        method: 'email',
        backupCodes,
        twoFactor: publicStatus(await getTwoFactorForUser(admin.id)),
      });
    }

    if (action === 'regenerate_backup_codes') {
      const current = await getTwoFactorForUser(admin.id);
      if (!current.enabled) {
        return res.status(400).json({ error: 'two_factor_not_enabled' });
      }

      const backupCodes = generateBackupCodes();
      await setBackupCodesForUser(admin.id, backupCodes);

      await logTwoFactorChange({
        req,
        admin,
        type: 'admin_2fa_backup_codes',
        reason: 'regenerated',
        details: 'Codes de secours régénérés',
      });

      return res.status(200).json({
        ok: true,
        backupCodes,
        twoFactor: publicStatus(await getTwoFactorForUser(admin.id)),
      });
    }

    if (action === 'disable') {
      if (REQUIRE_MFA) {
        return res.status(403).json({
          error: 'mfa_required',
          message:
            'La double authentification est obligatoire sur ce site et ne peut pas être désactivée.',
        });
      }

      const disabled = await disableTwoFactorForUser(admin.id);

      await logTwoFactorChange({
        req,
        admin,
        type: 'admin_2fa_disabled',
        reason: 'manual',
        details: disabled ? 'Double authentification désactivée' : 'Aucune 2FA active',
      });

      return res.status(200).json({
        ok: true,
        twoFactor: publicStatus(await getTwoFactorForUser(admin.id)),
      });
    }

    return res.status(400).json({ error: 'unknown_action' });
  } catch (error) {
    console.error('Admin 2FA action error:', error?.message || error);
    return res.status(500).json({ error: 'two_factor_action_failed' });
  }
}
