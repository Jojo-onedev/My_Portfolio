import { readProducts } from '../_shopData.js';
import { retrieveCheckoutSession, SebpayError } from '../_sebpay.js';
import { buildAccessEmail, sendMail, MailerooError } from '../_email.js';

/**
 * In-memory idempotency guard. On a warm serverless instance (or a long-running
 * Node process) the same checkout session can never trigger two emails.
 * The success page also guards itself with localStorage.
 */
const deliveredSessions = new Set();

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

  if (!sessionId) {
    return res.status(400).json({ error: 'missing_session_id' });
  }

  if (deliveredSessions.has(sessionId)) {
    return res.status(200).json({ delivered: true, duplicate: true });
  }

  try {
    const session = await retrieveCheckoutSession(sessionId);

    if (session.transaction_status !== 'approved') {
      return res.status(409).json({
        error: 'payment_not_approved',
        message: "Le paiement n'est pas encore confirmé.",
      });
    }

    const productId = session.metadata?.product_id;
    const buyerEmail = String(session.metadata?.buyer_email || '').trim();
    const buyerName = String(session.metadata?.buyer_name || '').trim();
    const lang = session.metadata?.lang === 'en' ? 'en' : 'fr';

    if (!buyerEmail) {
      return res.status(409).json({
        error: 'buyer_email_missing',
        message: "Aucune adresse e-mail n'est associée à cette commande.",
      });
    }

    const products = await readProducts();
    const product = products.find((item) => String(item.id) === String(productId));

    if (!product) {
      return res.status(404).json({ error: 'product_not_found' });
    }

    if (!product.accessLink) {
      return res.status(409).json({
        error: 'access_link_missing',
        message: "Aucun lien d'accès n'est configuré pour cette formation.",
      });
    }

    const email = buildAccessEmail({
      productTitle: product.title,
      accessLink: product.accessLink,
      buyerName,
      amount: session.amount,
      currency: session.currency,
      reference: session.external_reference,
      lang,
    });

    deliveredSessions.add(sessionId);

    try {
      await sendMail({
        to: buyerEmail,
        toName: buyerName,
        subject: email.subject,
        html: email.html,
        plain: email.plain,
        tags: {
          type: 'course_access',
          product_id: String(product.id),
        },
      });
    } catch (error) {
      deliveredSessions.delete(sessionId);
      throw error;
    }

    return res.status(200).json({ delivered: true, to: buyerEmail });
  } catch (error) {
    if (error instanceof MailerooError) {
      console.error('Maileroo error:', error.code, error.message);
      return res.status(error.status === 503 ? 503 : 502).json({
        error: error.code || 'maileroo_error',
        message:
          error.status === 503
            ? error.message || "L'envoi d'e-mails n'est pas encore configuré."
            : "L'e-mail n'a pas pu être envoyé. Réessayez plus tard.",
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
