import { SebpayError } from '../_sebpay.js';
import { MailerooError } from '../_email.js';
import { deliverAccessEmail, DeliveryError } from '../_delivery.js';
import { enforceRateLimit } from '../_rateLimit.js';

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
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = readBody(req.body);
  const sessionId = String(body.sessionId || '').trim();
  const force = Boolean(body.force);

  if (!sessionId) {
    return res.status(400).json({ error: 'missing_session_id' });
  }

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'checkout:deliver',
      limit: 20,
      windowSeconds: 600,
    }))
  ) {
    return undefined;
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
