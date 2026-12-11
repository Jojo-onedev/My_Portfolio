import { readOrders, recordOrder } from './_shopOrders.js';
import { deliverAccessEmail } from './_delivery.js';
import { retrieveCheckoutSession } from './_sebpay.js';
import { readRevocations, buildAccessUrl } from './_accessLinks.js';
import { buildAbandonedCartEmail, buildAccessReminderEmail, sendMail } from './_email.js';

const MAX_ATTEMPTS = 5;
const MAX_RETRIES_PER_RUN = 8;
const MAX_REFRESH_PER_RUN = 5;
const MAX_REMINDERS_PER_RUN = 5;
const CONCURRENCY = 2;
const STALE_MS = 5 * 60 * 1000;
const PENDING_REFRESH_MS = 10 * 60 * 1000;
const ACCESS_REMINDER_DELAY_MS = 2 * 24 * 60 * 60 * 1000;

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

    const isBundle = session.metadata?.product_type === 'bundle';
    await recordOrder({
      sessionId: order.sessionId,
      paymentStatus,
      buyerEmail: session.metadata?.buyer_email || order.buyerEmail,
      buyerName: session.metadata?.buyer_name || order.buyerName,
      productId: session.metadata?.product_id || order.productId,
      productTitle: order.productTitle || session.metadata?.product_title,
      productSlug: session.metadata?.product_slug || order.productSlug,
      productType: isBundle ? 'bundle' : order.productType || 'product',
      bundleId: isBundle ? session.metadata?.bundle_id || order.bundleId : order.bundleId,
      bundleTitle: isBundle ? session.metadata?.bundle_title || order.bundleTitle : order.bundleTitle,
      productIds: isBundle
        ? session.metadata?.product_ids || order.productIds
        : order.productIds,
      subtotalAmount: session.metadata?.subtotal_amount ?? order.subtotalAmount,
      discountAmount: session.metadata?.discount_amount ?? order.discountAmount,
      couponCode: session.metadata?.coupon_code || order.couponCode,
      amount: session.amount,
      currency: session.currency,
      reference: session.external_reference,
      ...(paymentStatus === 'approved'
        ? { paymentApprovedAt: order.paymentApprovedAt || new Date().toISOString() }
        : {}),
    });

    return paymentStatus;
  } catch (error) {
    console.error('Payment refresh error:', order.sessionId, error?.message || error);
    return order.paymentStatus;
  }
}

export async function runDeliveryMaintenance() {
  const now = Date.now();
  const orders = await readOrders();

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
      Boolean(order.buyerEmail) &&
      !order.cartReminderSent &&
      now - timestamp(order.createdAt) > ONE_HOUR
  ).slice(0, MAX_REMINDERS_PER_RUN);

  const abandonedResults = [];
  for (const order of abandoned) {
    try {
      const session = await retrieveCheckoutSession(order.sessionId);
      const checkoutUrl = session?.checkout_url || '';

      if (!checkoutUrl) {
        // Expired session or no reusable link: stop retrying for this order.
        await recordOrder({
          sessionId: order.sessionId,
          cartReminderSent: true,
          cartReminderAt: new Date().toISOString(),
        });
        abandonedResults.push({ sessionId: order.sessionId, status: 'skipped', reason: 'no_checkout_url' });
        continue;
      }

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

  // J+2 reminder: paid and delivered, but the buyer never opened the access link.
  const accessReminders = refreshedOrders
    .filter(
      (order) =>
        order.paymentStatus === 'approved' &&
        order.deliveryStatus === 'sent' &&
        Boolean(order.buyerEmail) &&
        !order.accessOpenedAt &&
        !order.accessReminderSent &&
        !revocations[order.sessionId] &&
        now - timestamp(order.deliveredAt || order.paymentApprovedAt || order.createdAt) >
          ACCESS_REMINDER_DELAY_MS
    )
    .slice(0, MAX_REMINDERS_PER_RUN);

  const accessReminderResults = [];
  for (const order of accessReminders) {
    try {
      // For a bundle, `productId` is the pack id; the signed link must point to
      // one of the included products so the access endpoint can resolve it.
      const reminderProductId =
        order.productType === 'bundle' && Array.isArray(order.productIds) && order.productIds.length
          ? order.productIds[0]
          : order.productId;
      const accessUrl = buildAccessUrl({
        sessionId: order.sessionId,
        productId: reminderProductId,
      });

      if (!accessUrl) {
        // Without a public origin we cannot build a signed link; keep the order
        // pending so the reminder is retried once SITE_URL is configured.
        accessReminderResults.push({ sessionId: order.sessionId, status: 'skipped', reason: 'missing_origin' });
        continue;
      }

      const mail = buildAccessReminderEmail({
        productTitle: order.productTitle,
        accessUrl,
        buyerName: order.buyerName,
        lang: order.lang,
      });
      await sendMail({
        to: order.buyerEmail,
        toName: order.buyerName,
        subject: mail.subject,
        html: mail.html,
        plain: mail.plain,
        tags: { type: 'access_reminder' },
      });
      await recordOrder({
        sessionId: order.sessionId,
        accessReminderSent: true,
        accessReminderAt: new Date().toISOString(),
      });
      accessReminderResults.push({ sessionId: order.sessionId, status: 'sent' });
    } catch (error) {
      accessReminderResults.push({ sessionId: order.sessionId, status: 'failed', error: error?.message });
    }
  }

  return {
    scanned: refreshedOrders.length,
    refreshedPayments: pendingToRefresh.length,
    retried: candidates.length,
    results,
    abandoned: abandonedResults,
    accessReminders: accessReminderResults,
  };
}
