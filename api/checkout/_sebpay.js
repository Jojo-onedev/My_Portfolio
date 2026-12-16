import { randomUUID } from 'node:crypto';
import { findCatalogItem } from '../_catalog.js';
import { createCheckoutSession, getSebpayConfig, SebpayError } from '../_sebpay.js';
import { recordOrder } from '../_shopOrders.js';
import { enforceRateLimit } from '../_rateLimit.js';
import { formatPrice, getMinimumCheckoutAmount } from '../../src/utils/currency.js';
import { TERMS_VERSION } from '../../src/data/legal.js';
import { readCoupons, validateCoupon, applyCoupon } from '../_coupons.js';

function normalizeOrigin(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';

  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;

  try {
    const url = new URL(withScheme);
    return `${url.protocol}//${url.host}`;
  } catch {
    return '';
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function getOrigin(req) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim();
  const protocol = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim();

  // In local development, always come back to the local server even when
  // SITE_URL points to the production domain.
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)) {
    return `${protocol || 'http'}://${host}`;
  }

  return normalizeOrigin(process.env.SITE_URL) || (host ? `${protocol || 'https'}://${host}` : '');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'checkout:sebpay',
      limit: 15,
      windowSeconds: 600,
    }))
  ) {
    return undefined;
  }

  const { configured } = getSebpayConfig();
  if (!configured) {
    return res.status(503).json({
      error: 'sebpay_not_configured',
      message: "Le paiement SebPay n'est pas encore configuré.",
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const productId = String(body.productId || body.bundleId || '').trim();
    const lang = body.lang === 'en' ? 'en' : 'fr';
    const buyerEmail = String(body.buyerEmail || '').trim();
    const buyerName = String(body.buyerName || '').trim().slice(0, 120);
    const couponCode = String(body.couponCode || '').trim().toUpperCase();

    if (!productId) {
      return res.status(400).json({ error: 'Missing productId' });
    }

    if (body.consent !== true) {
      return res.status(400).json({
        error: 'consent_required',
        message:
          lang === 'en'
            ? 'Please accept the terms of sale and the privacy policy before paying.'
            : 'Veuillez accepter les CGV et la politique de confidentialité avant de payer.',
      });
    }

    if (buyerEmail && !EMAIL_PATTERN.test(buyerEmail)) {
      return res.status(400).json({
        error: 'invalid_email',
        message: 'Adresse e-mail invalide.',
      });
    }

    // Resolve products and bundles server-side. Draft or coming-soon products
    // are never sellable, and the browser-supplied price is ignored.
    const catalogItem = await findCatalogItem(productId, { sellableOnly: true });

    if (!catalogItem) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const subtotal = Math.round(catalogItem.price);
    if (!Number.isFinite(subtotal) || subtotal <= 0) {
      return res.status(400).json({ error: 'Product has no price' });
    }

    let finalPrice = subtotal;
    let appliedCoupon = '';

    if (couponCode) {
      const coupons = await readCoupons();
      const coupon = coupons.find((c) => c.code === couponCode);
      const v = validateCoupon(coupon);
      if (!v.ok) {
        return res.status(400).json({
          error: 'invalid_coupon',
          message:
            lang === 'en'
              ? 'This promo code is invalid or has expired.'
              : 'Code promo invalide ou expiré.',
        });
      }
      finalPrice = applyCoupon(coupon, subtotal);
      appliedCoupon = coupon.code;
    }

    const discountAmount = Math.max(0, subtotal - finalPrice);

    // SebPay accepts 100 XOF sessions, but Orange Money BF (and similar
    // operators) refuse "goods and services" payments below 500 XOF.
    const minimumAmount = getMinimumCheckoutAmount(catalogItem.currency);
    if (minimumAmount && finalPrice < minimumAmount) {
      return res.status(400).json({
        error: 'amount_too_low',
        message:
          lang === 'en'
            ? `The minimum amount for a Mobile Money payment is ${formatPrice(minimumAmount, catalogItem.currency, 'en')}.`
            : `Le montant minimum pour un paiement Mobile Money est de ${formatPrice(minimumAmount, catalogItem.currency, 'fr')}.`,
      });
    }

    const origin = getOrigin(req);
    if (!origin) {
      return res.status(500).json({
        error: 'site_url_missing',
        message: "Impossible de déterminer l'URL du site pour le retour de paiement.",
      });
    }

    // SebPay only accepts a public https callback URL. In local dev (http) the
    // webhook is skipped and the success page still delivers the access email.
    const webhookUrl = origin.startsWith('https://') ? `${origin}/api/checkout/webhook` : '';

    const isBundle = catalogItem.type === 'bundle';
    const productIds = catalogItem.includedProducts.map((product) => String(product.id));
    const termsAcceptedAt = new Date().toISOString();

    const session = await createCheckoutSession({
      amount: finalPrice,
      currency: catalogItem.currency || 'XOF',
      redirect_url: `${origin}/${lang}/boutique/succes`,
      cancel_url: `${origin}/${lang}/boutique`,
      ...(webhookUrl ? { callback_url: webhookUrl } : {}),
      description: catalogItem.title.slice(0, 255),
      external_reference: `${isBundle ? 'pack' : 'course'}-${catalogItem.item.id}-${randomUUID()}`,
      ...(buyerEmail ? { customer_email: buyerEmail } : {}),
      ...(buyerName ? { customer_name: buyerName } : {}),
      metadata: {
        product_id: catalogItem.item.id,
        product_slug: catalogItem.item.slug,
        product_title: catalogItem.title,
        product_type: catalogItem.type,
        ...(isBundle
          ? {
              bundle_id: catalogItem.item.id,
              bundle_title: catalogItem.title,
              product_ids: productIds.join(','),
            }
          : {}),
        lang,
        subtotal_amount: subtotal,
        discount_amount: discountAmount,
        terms_accepted_at: termsAcceptedAt,
        terms_version: TERMS_VERSION,
        ...(buyerEmail ? { buyer_email: buyerEmail } : {}),
        ...(buyerName ? { buyer_name: buyerName } : {}),
        ...(appliedCoupon ? { coupon_code: appliedCoupon } : {}),
      },
    });

    await recordOrder({
      sessionId: session.id,
      reference: session.external_reference,
      buyerEmail,
      buyerName,
      productId: catalogItem.item.id,
      productTitle: catalogItem.title,
      productSlug: catalogItem.item.slug,
      productType: catalogItem.type,
      bundleId: isBundle ? catalogItem.item.id : '',
      bundleTitle: isBundle ? catalogItem.title : '',
      productIds,
      amount: finalPrice,
      subtotalAmount: subtotal,
      discountAmount,
      currency: catalogItem.currency || 'XOF',
      lang,
      paymentStatus: 'pending',
      termsVersion: TERMS_VERSION,
      termsAcceptedAt,
      couponCode: appliedCoupon,
    });

    return res.status(200).json({
      checkoutUrl: session.checkout_url,
      sessionId: session.id,
      expiresAt: session.expires_at,
      amount: finalPrice,
      subtotal,
      discountAmount,
      currency: catalogItem.currency || 'XOF',
    });
  } catch (error) {
    if (error instanceof SebpayError) {
      console.error('SebPay checkout error:', error.code, error.message);
      return res.status(error.status >= 500 ? 502 : 400).json({
        error: error.code || 'sebpay_error',
        message: error.message,
      });
    }

    console.error('Checkout error:', error?.message || error);
    return res.status(500).json({ error: 'checkout_failed', message: 'Impossible de démarrer le paiement.' });
  }
}
