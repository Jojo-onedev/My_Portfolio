import {
  retrieveCheckoutSession,
  verifyWebhookSignature,
  getWebhookSecret,
} from '../_sebpay.js';
import { deliverAccessEmail } from '../_delivery.js';
import { recordOrder, readOrders } from '../_shopOrders.js';
import { hasHandledEvent, markEventHandled } from '../_webhookEvents.js';
import { logSecurityEvent } from '../_securityLog.js';

// SebPay signs the raw bytes we received, so the JSON body must not be
// re-serialized before the signature check.
export const config = { api: { bodyParser: false }, maxDuration: 30 };

const PAYMENT_STATUS_MAP = {
  approved: 'approved',
  rejected: 'declined',
  declined: 'declined',
  cancelled: 'cancelled',
  canceled: 'cancelled',
  expired: 'cancelled',
  pending: 'pending',
  processing: 'pending',
};

const toPaymentStatus = (value) =>
  PAYMENT_STATUS_MAP[String(value || '').toLowerCase()] || 'unknown';

async function readRawBody(req) {
  if (typeof req.rawBody === 'string') return req.rawBody;
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody.toString('utf8');
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body);

  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

/**
 * SebPay sends `checkout_session_id` for checkout events. Fall back to the
 * order recorded at session creation (matched on our external reference) when
 * an older event does not include it.
 */
async function resolveSessionId(body) {
  const direct = String(
    body.checkout_session_id ||
      body.checkoutSessionId ||
      body.session_id ||
      body.sessionId ||
      body.data?.checkout_session_id ||
      body.data?.session_id ||
      ''
  ).trim();

  if (direct) return direct;

  const reference = String(body.external_reference || '').trim();
  if (!reference) return '';

  try {
    const orders = await readOrders();
    const match = orders.find((order) => order.reference === reference);
    return match?.sessionId || '';
  } catch (error) {
    console.error('Webhook order lookup error:', error?.message || error);
    return '';
  }
}

function orderPatchFromPayload(body, sessionId, paymentStatus) {
  return {
    sessionId,
    reference: body.external_reference || '',
    buyerEmail: body.metadata?.buyer_email || '',
    buyerName: body.metadata?.buyer_name || '',
    productId: body.metadata?.product_id || '',
    productSlug: body.metadata?.product_slug || '',
    amount: body.amount,
    currency: body.currency,
    lang: body.metadata?.lang === 'en' ? 'en' : 'fr',
    paymentStatus,
    ...(paymentStatus === 'approved' ? { paymentApprovedAt: new Date().toISOString() } : {}),
  };
}

async function markHandled(eventId) {
  if (!eventId) return;
  try {
    await markEventHandled(eventId);
  } catch (error) {
    console.error('Webhook event dedupe write error:', error?.message || error);
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rawBody = await readRawBody(req);
  const signature =
    req.headers['x-sebpay-webhook-signature'] || req.headers['X-SebPay-Webhook-Signature'] || '';

  const secret = getWebhookSecret();
  if (!secret) {
    console.error('SebPay webhook: SEBPAY_WEBHOOK_SECRET is not configured');
    await logSecurityEvent({
      type: 'sebpay_webhook_rejected',
      outcome: 'fail',
      req,
      reason: 'missing_secret',
      status: 503,
      throttleSeconds: 60,
    });
    return res.status(503).json({ error: 'webhook_not_configured' });
  }

  const check = verifyWebhookSignature(rawBody, signature, secret);
  if (!check.ok) {
    console.warn('SebPay webhook rejected:', check.reason);
    await logSecurityEvent({
      type: 'sebpay_webhook_rejected',
      outcome: 'fail',
      req,
      reason: check.reason,
      status: 401,
      throttleSeconds: 30,
    });
    return res.status(401).json({ error: 'invalid_signature', reason: check.reason });
  }

  let body;
  try {
    body = JSON.parse(rawBody || '{}');
  } catch {
    await logSecurityEvent({
      type: 'sebpay_webhook_rejected',
      outcome: 'fail',
      req,
      reason: 'invalid_json',
      status: 400,
      throttleSeconds: 30,
    });
    return res.status(400).json({ error: 'invalid_json' });
  }

  const eventId = String(body.event_id || '').trim();

  // SebPay retries (and the dashboard can resend) with the same event id.
  if (eventId) {
    try {
      if (await hasHandledEvent(eventId)) {
        return res.status(200).json({ ok: true, duplicate: true, eventId });
      }
    } catch (error) {
      console.error('Webhook event dedupe read error:', error?.message || error);
    }
  }

  const sessionId = await resolveSessionId(body);
  if (!sessionId) {
    return res.status(400).json({ error: 'missing_session_id' });
  }

  // Rejected payments never get an access email; keep them visible in the admin.
  const payloadStatus = toPaymentStatus(body.status);
  if (payloadStatus === 'declined' || payloadStatus === 'cancelled') {
    await recordOrder(orderPatchFromPayload(body, sessionId, payloadStatus));
    await markHandled(eventId);
    return res.status(200).json({ ok: true, ignored: true, status: payloadStatus });
  }

  // Never trust the payload alone: confirm the final state with the API.
  let session;
  try {
    session = await retrieveCheckoutSession(sessionId);
  } catch (error) {
    console.error('Webhook verify error:', error?.message || error);
    // 5xx so SebPay retries this delivery (it retries up to 3 times).
    return res.status(502).json({ ok: false, error: 'verify_failed' });
  }

  const sessionStatus = toPaymentStatus(session?.transaction_status || session?.status);
  if (sessionStatus !== 'approved') {
    await recordOrder({
      sessionId,
      paymentStatus: sessionStatus,
      buyerEmail: session.metadata?.buyer_email || '',
      buyerName: session.metadata?.buyer_name || '',
      productId: session.metadata?.product_id || '',
      amount: session.amount,
      currency: session.currency,
      reference: session.external_reference,
    });
    await markHandled(eventId);
    return res.status(200).json({ ok: true, ignored: true, status: sessionStatus });
  }

  try {
    const result = await deliverAccessEmail({ sessionId });
    await markHandled(eventId);
    return res.status(200).json({ ok: true, ...result });
  } catch (error) {
    console.error('Webhook delivery error:', error?.code || error?.message || error);
    // 5xx triggers SebPay retries; the cron also picks the order up later.
    return res.status(500).json({ ok: false, error: error?.code || 'delivery_failed' });
  }
}
