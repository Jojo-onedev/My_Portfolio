import { readProducts } from './_shopData.js';
import { retrieveCheckoutSession } from './_sebpay.js';
import { buildAccessEmail, sendMail } from './_email.js';
import { recordOrder, findOrder } from './_shopOrders.js';

/**
 * In-memory fast path. Persistent dedupe lives in `shop_orders` so a restart
 * (or another serverless instance) still knows an email was already sent.
 */
const deliveredSessions = new Set();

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

export class DeliveryError extends Error {
  constructor(message, status = 500, code = 'delivery_failed') {
    super(message);
    this.name = 'DeliveryError';
    this.status = status;
    this.code = code;
  }
}

function toPaymentStatus(session) {
  const raw = String(session?.transaction_status || session?.status || '').toLowerCase();
  return PAYMENT_STATUS_MAP[raw] || 'unknown';
}

async function safeFindOrder(sessionId) {
  try {
    return await findOrder(sessionId);
  } catch (error) {
    console.error('Shop order lookup error:', error?.message || error);
    return null;
  }
}

/**
 * Verify a SebPay checkout session and send the course access email.
 * Every attempt (success or failure) is persisted so the admin can see which
 * paid orders are still undelivered and resend them.
 */
export async function deliverAccessEmail({ sessionId, overrideEmail = '', force = false } = {}) {
  const id = String(sessionId || '').trim();
  if (!id) {
    throw new DeliveryError('Session de paiement manquante.', 400, 'missing_session_id');
  }

  const existingOrder = await safeFindOrder(id);

  if (!force && (deliveredSessions.has(id) || existingOrder?.deliveryStatus === 'sent')) {
    return {
      delivered: true,
      duplicate: true,
      sessionId: id,
      to: existingOrder?.buyerEmail || '',
      productTitle: existingOrder?.productTitle || '',
    };
  }

  const attempts = Number(existingOrder?.deliveryAttempts) || 0;

  const session = await retrieveCheckoutSession(id);
  const productId = session.metadata?.product_id;
  const buyerEmail =
    String(overrideEmail || '').trim() || String(session.metadata?.buyer_email || '').trim();
  const buyerName = String(session.metadata?.buyer_name || '').trim();
  const lang = session.metadata?.lang === 'en' ? 'en' : 'fr';
  const paymentStatus = toPaymentStatus(session);

  let product = null;
  try {
    const products = await readProducts();
    product = products.find((item) => String(item.id) === String(productId)) || null;
  } catch (error) {
    console.error('Access link lookup error:', error?.message || error);
  }

  const orderBase = {
    sessionId: id,
    reference: session.external_reference,
    buyerEmail,
    buyerName,
    productId,
    productTitle: product?.title || session.description || '',
    productSlug: session.metadata?.product_slug || product?.slug || '',
    amount: session.amount,
    currency: session.currency,
    lang,
    paymentStatus,
    deliveryAttempts: attempts,
  };

  await recordOrder(orderBase);

  if (paymentStatus !== 'approved') {
    throw new DeliveryError(
      "Le paiement n'est pas encore confirmé.",
      409,
      'payment_not_approved'
    );
  }

  if (!buyerEmail) {
    throw new DeliveryError(
      "Aucune adresse e-mail n'est associée à cette commande.",
      409,
      'buyer_email_missing'
    );
  }

  if (!product) {
    throw new DeliveryError('Formation introuvable.', 404, 'product_not_found');
  }

  if (!product.accessLink) {
    throw new DeliveryError(
      "Aucun lien d'accès n'est configuré pour cette formation.",
      409,
      'access_link_missing'
    );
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

  const nextAttempts = attempts + 1;

  try {
    await sendMail({
      to: buyerEmail,
      toName: buyerName,
      subject: email.subject,
      html: email.html,
      plain: email.plain,
      tags: {
        type: force ? 'course_access_resend' : 'course_access',
        product_id: String(product.id),
      },
    });
  } catch (error) {
    await recordOrder({
      ...orderBase,
      deliveryStatus: 'failed',
      deliveryError: error?.message || "L'e-mail n'a pas pu être envoyé.",
      deliveryAttempts: nextAttempts,
    });
    throw error;
  }

  await recordOrder({
    ...orderBase,
    deliveryStatus: 'sent',
    deliveryError: '',
    deliveryAttempts: nextAttempts,
    deliveredAt: new Date().toISOString(),
  });
  deliveredSessions.add(id);

  return {
    delivered: true,
    sessionId: id,
    to: buyerEmail,
    productTitle: product.title,
    amount: session.amount,
    currency: session.currency,
  };
}
