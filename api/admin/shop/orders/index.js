import { requireAdmin } from '../../../_adminAuth.js';
import { readOrders, recordOrder } from '../../../_shopOrders.js';
import { retrieveCheckoutSession } from '../../../_sebpay.js';
import { readRevocations } from '../../../_accessLinks.js';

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

const toPaymentStatus = (session) => {
  const raw = String(session?.transaction_status || session?.status || '').toLowerCase();
  return PAYMENT_STATUS_MAP[raw] || 'unknown';
};

/** Re-check SebPay for orders that are not settled yet (max 10 per call). */
async function refreshPendingOrders(orders) {
  const toRefresh = orders
    .filter(
      (order) =>
        order.paymentStatus === 'pending' ||
        order.paymentStatus === 'unknown' ||
        order.deliveryStatus === 'failed'
    )
    .slice(0, 10);

  await Promise.allSettled(
    toRefresh.map(async (order) => {
      try {
        const session = await retrieveCheckoutSession(order.sessionId);
        await recordOrder({
          sessionId: order.sessionId,
          reference: session.external_reference,
          buyerEmail: session.metadata?.buyer_email || order.buyerEmail,
          buyerName: session.metadata?.buyer_name || order.buyerName,
          productId: session.metadata?.product_id || order.productId,
          productSlug: session.metadata?.product_slug || order.productSlug,
          amount: session.amount,
          currency: session.currency,
          paymentStatus: toPaymentStatus(session),
        });
      } catch (error) {
        console.error('Order refresh error:', order.sessionId, error?.message || error);
      }
    })
  );
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    const refresh = String(req.query?.refresh || '') === '1';
    if (refresh) {
      await refreshPendingOrders(await readOrders());
    }

    const orders = await readOrders();
    const revocations = await readRevocations();

    return res.status(200).json({
      orders: orders.map((order) => ({
        ...order,
        accessRevoked: Boolean(revocations[order.sessionId]),
        accessRevokedAt: revocations[order.sessionId]?.revokedAt || '',
      })),
    });
  } catch (error) {
    console.error('Admin orders error:', error?.message || error);
    return res.status(500).json({
      error: 'orders_failed',
      message: 'Impossible de charger les commandes.',
    });
  }
}
