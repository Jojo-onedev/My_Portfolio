import { resolveSessionCatalogItem } from './_catalog.js';
import { retrieveCheckoutSession } from './_sebpay.js';
import { buildAccessEmail, sendMail, getMailerooConfig, MailerooError, buildReceiptEmail } from './_email.js';
import { recordOrder, findOrder, appendDeliveryLog, markCouponUsed } from './_shopOrders.js';
import { buildAccessUrl, isAccessRevoked } from './_accessLinks.js';
import { readEmailTemplates, applyEmailTemplate } from './_emailTemplates.js';

/**
 * In-memory fast path. Persistent dedupe lives in `shop_orders` so a restart
 * (or another serverless instance) still knows an email was already sent.
 */
const deliveredSessions = new Set();

const RESEND_COOLDOWN_MS = 5 * 60 * 1000;
const ALERT_AFTER_ATTEMPTS = 2;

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

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildAlertText({ order, attempts }) {
  return [
    'Commande payée non livrée',
    `Session : ${order.sessionId}`,
    `Formation : ${order.productTitle || '—'}`,
    `Acheteur : ${order.buyerEmail || '—'}`,
    `Tentatives : ${attempts}`,
    `Erreur : ${order.deliveryError || 'inconnue'}`,
  ].join('\n');
}

/** Optional second channel (Slack, Discord, WhatsApp via CallMeBot, etc.). */
async function postAlertWebhook(text, order, attempts) {
  const url = String(process.env.ADMIN_ALERT_WEBHOOK_URL || '').trim();
  if (!url) return false;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        sessionId: order.sessionId,
        productTitle: order.productTitle || '',
        buyerEmail: order.buyerEmail || '',
        deliveryError: order.deliveryError || '',
        attempts,
      }),
    });
    return response.ok;
  } catch (error) {
    console.error('Admin alert webhook failed:', error?.message || error);
    return false;
  }
}

async function sendAdminAlert({ order, attempts }) {
  const text = buildAlertText({ order, attempts });
  let delivered = false;

  const { configured } = getMailerooConfig();
  const adminEmail = String(
    process.env.ADMIN_ALERT_EMAIL ||
      process.env.MAILEROO_REPLY_TO ||
      process.env.MAILEROO_FROM_EMAIL ||
      ''
  ).trim();

  if (configured && adminEmail) {
    const subject = `⚠️ Commande payée non livrée — ${order.productTitle || order.sessionId}`;
    const html = `<p>La commande <strong>${escapeHtml(order.sessionId)}</strong>
(${escapeHtml(order.productTitle || 'formation')}) a été payée mais l'e-mail d'accès
n'a pas pu être envoyé après ${Number(attempts)} tentative(s).</p>
<p>Erreur : ${escapeHtml(order.deliveryError || 'inconnue')}</p>
<p>Acheteur : ${escapeHtml(order.buyerEmail || '—')}</p>`;

    try {
      await sendMail({ to: adminEmail, subject, html, plain: text });
      delivered = true;
    } catch (error) {
      console.error('Admin alert email failed:', error?.message || error);
    }
  }

  if (await postAlertWebhook(text, order, attempts)) delivered = true;
  return delivered;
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

  if (force && existingOrder?.lastResendAt) {
    const lastResend = Date.parse(existingOrder.lastResendAt);
    if (Number.isFinite(lastResend) && Date.now() - lastResend < RESEND_COOLDOWN_MS) {
      throw new DeliveryError(
        "Veuillez patienter quelques minutes avant de renvoyer l'e-mail.",
        429,
        'resend_rate_limited'
      );
    }
  }

  const attempts = Number(existingOrder?.deliveryAttempts) || 0;
  const now = new Date().toISOString();

  const session = await retrieveCheckoutSession(id);
  const productId = session.metadata?.product_id;
  const rawProductType = session.metadata?.product_type;
  const productType = ['bundle', 'cart'].includes(rawProductType) ? rawProductType : 'product';
  const buyerEmail =
    String(overrideEmail || '').trim() || String(session.metadata?.buyer_email || '').trim();
  const buyerName = String(session.metadata?.buyer_name || '').trim();
  const lang = session.metadata?.lang === 'en' ? 'en' : 'fr';
  const paymentStatus = toPaymentStatus(session);

  let catalogItem = null;
  try {
    catalogItem = await resolveSessionCatalogItem(session.metadata || {}, { sellableOnly: false });
  } catch (error) {
    console.error('Access link lookup error:', error?.message || error);
  }

  const includedIds = Array.isArray(catalogItem?.includedProducts)
    ? catalogItem.includedProducts.map((product) => String(product.id))
    : String(session.metadata?.product_ids || '')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);

  const orderBase = {
    sessionId: id,
    reference: session.external_reference,
    buyerEmail,
    buyerName,
    productId,
    productTitle: catalogItem?.title || session.description || '',
    productSlug: catalogItem?.item?.slug || session.metadata?.product_slug || '',
    productType,
    bundleId: productType === 'bundle' ? productId : '',
    bundleTitle: productType === 'bundle' ? catalogItem?.title || session.description || '' : '',
    productIds: includedIds,
    cartItems:
      productType === 'cart'
        ? catalogItem?.cartItems || existingOrder?.cartItems || []
        : [],
    amount: session.amount,
    subtotalAmount: session.metadata?.subtotal_amount,
    discountAmount: session.metadata?.discount_amount,
    currency: session.currency,
    lang,
    paymentStatus,
    couponCode: session.metadata?.coupon_code || existingOrder?.couponCode || '',
    deliveryAttempts: attempts,
    paymentApprovedAt:
      paymentStatus === 'approved'
        ? existingOrder?.paymentApprovedAt || now
        : existingOrder?.paymentApprovedAt || '',
    // Written at the start of a manual resend so failed attempts are also
    // rate-limited (1 resend / 5 min max).
    ...(force ? { lastResendAt: now } : {}),
  };

  await recordOrder(orderBase);

  if (paymentStatus !== 'approved') {
    throw new DeliveryError(
      "Le paiement n'est pas encore confirmé.",
      409,
      'payment_not_approved'
    );
  }

  // Count the promo code once the payment is confirmed (not when the checkout
  // session is created, so abandoned carts cannot exhaust a code).
  await markCouponUsed(orderBase);

  if (!buyerEmail) {
    throw new DeliveryError(
      "Aucune adresse e-mail n'est associée à cette commande.",
      409,
      'buyer_email_missing'
    );
  }

  if (!catalogItem) {
    throw new DeliveryError('Formation introuvable.', 404, 'product_not_found');
  }

  const accessProducts = catalogItem.includedProducts.filter((product) => product.accessLink);

  if (accessProducts.length === 0) {
    throw new DeliveryError(
      "Aucun lien d'accès n'est configuré pour cette formation.",
      409,
      'access_link_missing'
    );
  }

  try {
    if (await isAccessRevoked(id)) {
      throw new DeliveryError(
        "L'accès à cette formation a été révoqué.",
        403,
        'access_revoked'
      );
    }
  } catch (error) {
    if (error instanceof DeliveryError) throw error;
    console.error('Access revocation check error:', error?.message || error);
  }

  // Email per-buyer signed links (one per included product for a pack). If the
  // site origin is not configured we fall back to the raw link so the customer
  // is not blocked.
  const accessLinks = accessProducts.map((product) => ({
    productId: product.id,
    title: product.title,
    url:
      buildAccessUrl({ sessionId: id, productId: product.id }) || product.accessLink,
  }));

  if (!accessLinks.some((link) => link.url)) {
    throw new DeliveryError(
      "Aucun lien d'accès n'est configuré pour cette formation.",
      409,
      'access_link_missing'
    );
  }

  const primaryLink = accessLinks[0];

  const emailTemplates = await readEmailTemplates().catch(() => null);
  const email = applyEmailTemplate(buildAccessEmail({
    productTitle: catalogItem.title,
    accessLink: primaryLink.url,
    accessLinks,
    buyerName,
    amount: session.amount,
    currency: session.currency,
    reference: session.external_reference,
    lang,
  }), {
    id: 'delivery',
    lang,
    templates: emailTemplates,
    variables: {
      productTitle: catalogItem.title,
      buyerName: buyerName || '',
      amount: session.amount ?? '',
      reference: session.external_reference || '',
    },
  });

  const nextAttempts = attempts + 1;

  try {
    const mailResult = await sendMail({
      to: buyerEmail,
      toName: buyerName,
      subject: email.subject,
      html: email.html,
      plain: email.plain,
      tags: {
        type: force ? 'course_access_resend' : 'course_access',
        product_id: String(catalogItem.item.id),
      },
    });

    const mailId =
      mailResult?.id || mailResult?.reference_id || mailResult?.message_id || '';

    const successLog = appendDeliveryLog(existingOrder, {
      at: new Date().toISOString(),
      status: 'sent',
      code: 'MAILEROO_OK',
      httpStatus: 200,
      message: mailId ? `Email sent (Maileroo id: ${mailId})` : 'Email sent successfully',
    });

    await recordOrder({
      ...orderBase,
      deliveryStatus: 'sent',
      deliveryError: '',
      deliveryAttempts: nextAttempts,
      deliveryLog: successLog,
      deliveredAt: new Date().toISOString(),
      ...(force
        ? {
            resendCount: (existingOrder?.resendCount || 0) + 1,
            lastResendAt: new Date().toISOString(),
          }
        : {}),
    });
  deliveredSessions.add(id);

  // Send a separate payment receipt (best-effort, non-blocking).
  try {
    const receipt = applyEmailTemplate(buildReceiptEmail({
      productTitle: catalogItem.title,
      amount: session.amount,
      currency: session.currency,
      reference: session.external_reference,
      buyerName,
      lang,
    }), {
      id: 'receipt',
      lang,
      templates: emailTemplates,
      variables: {
        productTitle: catalogItem.title,
        buyerName: buyerName || '',
        amount: session.amount ?? '',
        reference: session.external_reference || '',
      },
    });
    await sendMail({
      to: buyerEmail,
      toName: buyerName,
      subject: receipt.subject,
      html: receipt.html,
      plain: receipt.plain,
      tags: { type: 'payment_receipt', product_id: String(catalogItem.item.id) },
    });
  } catch (error) {
    console.error('Receipt email error:', error?.message || error);
  }

  return {
      delivered: true,
      sessionId: id,
      to: buyerEmail,
      productTitle: catalogItem.title,
      productType: catalogItem.type,
      accessLinks: accessLinks.map((link) => ({ productId: link.productId, title: link.title })),
      amount: session.amount,
      currency: session.currency,
    };
  } catch (error) {
    const rawMessage =
      (error instanceof MailerooError && error.payload?.message) ||
      error?.message ||
      "L'e-mail n'a pas pu être envoyé.";
    const logEntry = {
      at: new Date().toISOString(),
      status: 'failed',
      code: error instanceof MailerooError ? error.code : 'delivery_error',
      httpStatus: error instanceof MailerooError ? error.status : 500,
      message: rawMessage,
    };
    const mergedLog = appendDeliveryLog(existingOrder, logEntry);

    await recordOrder({
      ...orderBase,
      deliveryStatus: 'failed',
      deliveryError: rawMessage,
      deliveryAttempts: nextAttempts,
      deliveryLog: mergedLog,
    });

    if (nextAttempts >= ALERT_AFTER_ATTEMPTS && !existingOrder?.adminAlerted) {
      const alerted = await sendAdminAlert({
        order: { ...orderBase, deliveryError: rawMessage },
        attempts: nextAttempts,
      });
      if (alerted) {
        await recordOrder({
          ...orderBase,
          deliveryAttempts: nextAttempts,
          adminAlerted: true,
        });
      }
    }

    throw error;
  }
}
