import { SebpayError } from '../_sebpay.js';
import { MailerooError } from '../_email.js';
import { deliverAccessEmail, DeliveryError } from '../_delivery.js';

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 20;
const requestLog = new Map();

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

function clientIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '')
    .split(',')[0]
    .trim();
  return forwarded || req.socket?.remoteAddress || 'unknown';
}

/** Small in-memory guard against abuse of the public delivery endpoint. */
function isRateLimited(key) {
  const now = Date.now();
  const recent = (requestLog.get(key) || []).filter((time) => now - time < RATE_WINDOW_MS);

  if (recent.length >= RATE_MAX_REQUESTS) {
    requestLog.set(key, recent);
    return true;
  }

  recent.push(now);
  requestLog.set(key, recent);

  if (requestLog.size > 1000) {
    for (const [entryKey, entries] of requestLog) {
      if (!entries.some((time) => now - time < RATE_WINDOW_MS)) {
        requestLog.delete(entryKey);
      }
    }
  }

  return false;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = readBody(req.body);
  const sessionId = String(body.sessionId || '').trim();
  const force = Boolean(body.force);

  if (!sessionId) {
    return res.status(400).json({ error: 'missing_session_id' });
  }

  if (isRateLimited(clientIp(req))) {
    return res.status(429).json({
      error: 'rate_limited',
      message: 'Trop de demandes. Réessayez dans quelques minutes.',
    });
  }

  try {
    // `overrideEmail` is intentionally NOT accepted here: only the admin
    // endpoint may redirect a private access link to another address.
    const result = await deliverAccessEmail({ sessionId, force });

    if (result.duplicate) {
      return res.status(200).json(result);
    }

    return res.status(200).json({ delivered: true, to: result.to });
  } catch (error) {
    if (error instanceof MailerooError) {
      console.error('Maileroo error:', error.code, error.message);
      return res.status(error.status === 503 ? 503 : 502).json({
        error: error.code || 'maileroo_error',
        message:
          error.status === 503
            ? "L'envoi automatique des e-mails n'est pas disponible pour le moment. Contactez-moi pour recevoir votre accès."
            : "L'e-mail n'a pas pu être envoyé. Réessayez plus tard.",
      });
    }

    if (error instanceof DeliveryError) {
      return res.status(error.status).json({
        error: error.code,
        message: error.message,
      });
    }

    if (error instanceof SebpayError) {
      console.error('SebPay delivery error:', error.code, error.message);
      return res.status(error.status === 404 ? 404 : 502).json({
        error: error.code || 'sebpay_error',
        message: error.message,
      });
    }

    console.error('Delivery error:', error?.message || error);
    return res.status(500).json({
      error: 'delivery_failed',
      message: "L'e-mail n'a pas pu être envoyé.",
    });
  }
}
