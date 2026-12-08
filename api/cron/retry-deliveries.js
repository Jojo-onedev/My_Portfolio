import { readOrders, recordOrder } from '../_shopOrders.js';
import { deliverAccessEmail } from '../_delivery.js';
import { retrieveCheckoutSession } from '../_sebpay.js';
import { readRevocations } from '../_accessLinks.js';
import { buildAbandonedCartEmail, sendMail } from '../_email.js';

const MAX_ATTEMPTS = 5;
const MAX_RETRIES_PER_RUN = 8;
const MAX_REFRESH_PER_RUN = 5;
const CONCURRENCY = 2;
const STALE_MS = 5 * 60 * 1000;
const PENDING_REFRESH_MS = 10 * 60 * 1000;

const PAYMENT_STATUS_MAP = {
  approved: 'approved',
  declined: 'declined',
  rejected: 'declined',
  failed: 'declined',
  cancelled: 'cancelled',
  canceled: 'cancelled',
  expired: 'cancelled',
  pending: 'pending',
  processing: 'pending',
};

const toPaymentStatus = (value) =>
  PAYMENT_STATUS_MAP[String(value || '').toLowerCase()] || 'unknown';

const timestamp = (value) => {
  const time = Date.parse(value || '');
  return Number.isFinite(time) ? time : 0;
};

/** Ask SebPay for the real status of an order whose payment is still unknown. */
async function refreshPendingPayment(order) {
  try {
    const session = await retrieveCheckoutSession(order.sessionId);
    const paymentStatus = toPaymentStatus(session?.transaction_status || session?.status);

    await recordOrder({
      sessionId: order.sessionId,
      paymentStatus,
      buyerEmail: session.metadata?.buyer_email || order.buyerEmail,
      buyerName: session.metadata?.buyer_name || order.buyerName,
      productId: session.metadata?.product_id || order.productId,
      productSlug: session.metadata?.product_slug || order.productSlug,
      amount: session.amount,
      currency: session.currency,
      reference: session.external_reference,
      ...(paymentStatus === 'approved'
        ? { paymentApprovedAt: order.paymentApprovedAt || new Date().toISOString() }
        : {}),
    });

    return paymentStatus;
  } catch (error) {
    console.error('Cron payment refresh error:', order.sessionId, error?.message || error);
    return order.paymentStatus;
  }
}

function isAuthorized(req) {
  const secret = String(process.env.CRON_SECRET || '').trim();
  const isProduction =
    process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';

  if (!secret) {
    // Local development and manual tests without CRON_SECRET are allowed.
    return !isProduction;
  }

  return String(req.headers.authorization || '') === `Bearer ${secret}`;
}

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  // Vercel Cron sends GET; POST allows a manual trigger.
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!isAuthorized(req)) {
    return res.status(401).json({ error: 'unauthorized' });
  }

  try {
    const now = Date.now();
    const orders = await readOrders();

    // Payments that are still pending may have been approved while both the
    // success page and the webhook failed: re-check them with SebPay.
    const pendingToRefresh = orders
      .filter(
        (order) =>
          order.paymentStatus !== 'approved' &&
          order.paymentStatus !== 'declined' &&
          order.paymentStatus !== 'cancelled' &&
          now - timestamp(order.updatedAt || order.createdAt) > PENDING_REFRESH_MS
      )
      .slice(0, MAX_REFRESH_PER_RUN);

    await Promise.allSettled(pendingToRefresh.map(refreshPendingPayment));

    const refreshedOrders = pendingToRefresh.length > 0 ? await readOrders() : orders;
    const revocations = await readRevocations();

    const candidates = refreshedOrders
      .filter(
        (order) =>
          order.paymentStatus === 'approved' &&
          ['failed', 'pending', 'sending'].includes(order.deliveryStatus) &&
          (order.deliveryAttempts || 0) < MAX_ATTEMPTS &&
          !revocations[order.sessionId] &&
          now - timestamp(order.updatedAt || order.createdAt) > STALE_MS
      )
      .slice(0, MAX_RETRIES_PER_RUN);

    const results = [];

    for (let index = 0; index < candidates.length; index += CONCURRENCY) {
      const batch = candidates.slice(index, index + CONCURRENCY);
      const settled = await Promise.allSettled(
        batch.map((order) => deliverAccessEmail({ sessionId: order.sessionId }))
      );

      settled.forEach((outcome, position) => {
        const order = batch[position];
        if (outcome.status === 'fulfilled') {
          results.push({
            sessionId: order.sessionId,
            status: outcome.value?.duplicate ? 'duplicate' : 'sent',
          });
        } else {
          results.push({
            sessionId: order.sessionId,
            status: 'failed',
            error: outcome.reason?.code || 'delivery_failed',
          });
        }
      });
    }

    // Abandoned cart reminders: pending orders older than 1 hour, not yet reminded.
    const ONE_HOUR = 60 * 60 * 1000;
    const abandoned = refreshedOrders.filter(
      (order) =>
        order.paymentStatus === 'pending' &&
        !order.cartReminderSent &&
        now - timestamp(order.createdAt) > ONE_HOUR
    ).slice(0, 5);

    const abandonedResults = [];
    for (const order of abandoned) {
      try {
        const session = await retrieveCheckoutSession(order.sessionId);
        const checkoutUrl = session?.checkout_url || '';
        const mail = buildAbandonedCartEmail({
          productTitle: order.productTitle,
          amount: order.amount,
          currency: order.currency,
          checkoutUrl,
          buyerName: order.buyerName,
          lang: order.lang,
        });
        await sendMail({
          to: order.buyerEmail,
          toName: order.buyerName,
          subject: mail.subject,
          html: mail.html,
          plain: mail.plain,
          tags: { type: 'abandoned_cart' },
        });
        await recordOrder({ sessionId: order.sessionId, cartReminderSent: true, cartReminderAt: new Date().toISOString() });
        abandonedResults.push({ sessionId: order.sessionId, status: 'sent' });
      } catch (error) {
        abandonedResults.push({ sessionId: order.sessionId, status: 'failed', error: error?.message });
      }
    }

    return res.status(200).json({
      scanned: refreshedOrders.length,
      refreshedPayments: pendingToRefresh.length,
      retried: candidates.length,
      results,
      abandoned: abandonedResults,
    });
  } catch (error) {
    console.error('Cron retry error:', error?.message || error);
    return res.status(500).json({ error: 'cron_failed', message: error?.message });
  }
}
