import { requireAdmin } from '../../../_adminAuth.js';
import { readOrders, recordOrder } from '../../../_shopOrders.js';
import { retrieveCheckoutSession } from '../../../_sebpay.js';
import { readRevocations } from '../../../_accessLinks.js';
import { logAction } from '../../../_auditLog.js';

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
        const metadata = session.metadata || {};
        await recordOrder({
          sessionId: order.sessionId,
          reference: session.external_reference,
          buyerEmail: metadata.buyer_email || order.buyerEmail,
          buyerName: metadata.buyer_name || order.buyerName,
          productId: metadata.product_id || order.productId,
          productSlug: metadata.product_slug || order.productSlug,
          ...(metadata.terms_version ? { termsVersion: metadata.terms_version } : {}),
          ...(metadata.terms_accepted_at ? { termsAcceptedAt: metadata.terms_accepted_at } : {}),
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

const parseDate = (value) => {
  const time = Date.parse(value || '');
  return Number.isFinite(time) ? time : null;
};

const toCsv = (orders) => {
  const header = [
    'sessionId',
    'reference',
    'createdAt',
    'buyerEmail',
    'buyerName',
    'productId',
    'productTitle',
    'amount',
    'currency',
    'paymentStatus',
    'deliveryStatus',
    'deliveryAttempts',
    'deliveredAt',
    'manualDelivery',
    'termsVersion',
    'termsAcceptedAt',
    'adminNote',
  ];
  const escape = (value) => {
    const text = value == null ? '' : String(value);
    if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
  };
  const rows = orders.map((order) =>
    header.map((key) => escape(order[key])).join(',')
  );
  return [header.join(','), ...rows].join('\n');
};

export default async function handler(req, res) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    if (req.method === 'PATCH') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
      const sessionId = String(body.sessionId || '').trim();
      if (!sessionId) {
        return res.status(400).json({ error: 'missing_session_id' });
      }

      const patch = {};
      if (body.adminNote !== undefined) patch.adminNote = String(body.adminNote || '').trim();
      if (body.paymentStatus !== undefined) {
        const allowed = ['pending', 'approved', 'declined', 'cancelled', 'refunded', 'unknown'];
        const nextStatus = String(body.paymentStatus || '').trim();
        if (!allowed.includes(nextStatus)) {
          return res.status(400).json({ error: 'invalid_payment_status' });
        }
        patch.paymentStatus = nextStatus;
        if (nextStatus === 'refunded') {
          patch.refundedAt = new Date().toISOString();
          patch.refundedBy = admin.email || admin.id || '';
        }
      }
      if (body.manualDelivery !== undefined) {
        patch.manualDelivery = Boolean(body.manualDelivery);
        if (patch.manualDelivery) {
          patch.manualDeliveryAt = new Date().toISOString();
          patch.manualDeliveryBy = admin.email || admin.id || '';
          patch.deliveryStatus = 'sent';
          patch.deliveredAt = patch.manualDeliveryAt;
        }
      }

      const updated = await recordOrder({ sessionId, ...patch });
      await logAction({
        actor: admin.email || admin.id || 'admin',
        action: 'order.update',
        target: sessionId,
        details: Object.keys(patch).join(','),
      });
      return res.status(200).json({ order: updated });
    }

    if (req.method !== 'GET') {
      res.setHeader('Allow', ['GET', 'PATCH']);
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const refresh = String(req.query?.refresh || '') === '1';
    if (refresh) {
      await refreshPendingOrders(await readOrders());
    }

    let orders = await readOrders();
    const revocations = await readRevocations();

    const search = String(req.query?.search || '').trim().toLowerCase();
    const paymentStatus = String(req.query?.paymentStatus || '').trim();
    const deliveryStatus = String(req.query?.deliveryStatus || '').trim();
    const from = parseDate(req.query?.from);
    const to = parseDate(req.query?.to);

    orders = orders.filter((order) => {
      if (search) {
        const haystack = [
          order.buyerEmail,
          order.buyerName,
          order.reference,
          order.sessionId,
          order.productTitle,
          order.productId,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      if (paymentStatus && order.paymentStatus !== paymentStatus) return false;
      if (deliveryStatus && order.deliveryStatus !== deliveryStatus) return false;
      const created = parseDate(order.createdAt);
      if (from && (!created || created < from)) return false;
      if (to && (!created || created > to + 86400000)) return false;
      return true;
    });

    const enriched = orders.map((order) => ({
      ...order,
      accessRevoked: Boolean(revocations[order.sessionId]),
      accessRevokedAt: revocations[order.sessionId]?.revokedAt || '',
    }));

    if (String(req.query?.format || '').toLowerCase() === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="commandes.csv"');
      return res.status(200).send(toCsv(enriched));
    }

    return res.status(200).json({ orders: enriched });
  } catch (error) {
    console.error('Admin orders error:', error?.message || error);
    return res.status(500).json({
      error: 'orders_failed',
      message: 'Impossible de charger les commandes.',
    });
  }
}
