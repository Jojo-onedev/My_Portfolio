import { timingSafeEqual } from 'node:crypto';
import { runDeliveryMaintenance } from '../_deliveryMaintenance.js';
import {
  logSecurityEvent,
  maybePurgeSecurityData,
  sendDailySecurityDigest,
} from '../_securityLog.js';
import { purgeExpiredChallenges } from '../_adminTwoFactor.js';
import { purgeOldAnalytics } from '../_analyticsRetention.js';

function safeEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && timingSafeEqual(a, b);
}

function isAuthorized(req) {
  const secret = String(process.env.CRON_SECRET || '').trim();
  const isProduction =
    process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';

  if (!secret) {
    // Local development and manual tests without CRON_SECRET are allowed.
    return !isProduction;
  }

  return safeEqual(req.headers.authorization || '', `Bearer ${secret}`);
}

export default async function handler(req, res) {
  // Vercel Cron / GitHub Actions / manual triggers: GET or POST.
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!isAuthorized(req)) {
    await logSecurityEvent({
      type: 'cron_unauthorized',
      outcome: 'blocked',
      req,
      reason: 'bad_or_missing_secret',
      status: 401,
      throttleSeconds: 120,
      alert: true,
    });
    return res.status(401).json({ error: 'unauthorized' });
  }

  try {
    const result = await runDeliveryMaintenance();

    // Retention: purge old security events / blocks / dead 2FA challenges
    // and analytics visits older than the configured retention window.
    await Promise.allSettled([
      maybePurgeSecurityData(),
      purgeExpiredChallenges(),
      purgeOldAnalytics(),
      sendDailySecurityDigest(),
    ]);

    return res.status(200).json(result);
  } catch (error) {
    console.error('Cron retry error:', error?.message || error);
    return res.status(500).json({ error: 'cron_failed', message: error?.message });
  }
}
