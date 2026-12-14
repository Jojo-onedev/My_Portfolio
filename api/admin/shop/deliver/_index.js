import { requireAdmin } from '../../../_adminAuth.js';
import { SebpayError } from '../../../_sebpay.js';
import { MailerooError, getMailerooConfig } from '../../../_email.js';
import { deliverAccessEmail, DeliveryError } from '../../../_delivery.js';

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

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const body = readBody(req.body);
  const sessionId = String(body.sessionId || '').trim();
  const overrideEmail = String(body.to || '').trim();

  if (!sessionId) {
    return res.status(400).json({ error: 'missing_session_id' });
  }

  try {
    const result = await deliverAccessEmail({
      sessionId,
      overrideEmail,
      force: true,
    });

    return res.status(200).json(result);
  } catch (error) {
    if (error instanceof MailerooError) {
      const config = getMailerooConfig();
      console.error('Maileroo error:', error.code, error.message);
      return res.status(error.status === 503 ? 503 : 502).json({
        error: error.code || 'maileroo_error',
        message: error.message || "L'e-mail n'a pas pu être envoyé.",
        details: !config.configured ? 'Configuration Maileroo manquante ou invalide.' : undefined,
      });
    }

    if (error instanceof DeliveryError) {
      return res.status(error.status).json({
        error: error.code,
        message: error.message,
      });
    }

    if (error instanceof SebpayError) {
      console.error('SebPay admin delivery error:', error.code, error.message);
      return res.status(error.status === 404 ? 404 : 502).json({
        error: error.code || 'sebpay_error',
        message: error.message,
      });
    }

    console.error('Admin delivery error:', error?.message || error);
    return res.status(500).json({
      error: 'delivery_failed',
      message: "L'e-mail n'a pas pu être envoyé.",
    });
  }
}
