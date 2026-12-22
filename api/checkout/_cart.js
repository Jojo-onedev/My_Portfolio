import { randomUUID } from 'node:crypto';
import { resolveCartItems } from '../_catalog.js';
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

  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)) {
    return `${protocol || 'http'}://${host}`;
  }

  return normalizeOrigin(process.env.SITE_URL) || (host ? `${protocol || 'https'}://${host}` : '');
}

/** Accept `items: ['id']`, `items: [{ id }]` or `productIds: ['id']`. */
export function extractCartItemIds(body = {}) {
  const source = Array.isArray(body.items)
    ? body.items
    : Array.isArray(body.productIds)
      ? body.productIds
      : [];

  return Array.from(
    new Set(
      source
        .map((entry) => {
          if (typeof entry === 'string') return entry.trim();
          if (entry && typeof entry === 'object') {
            return String(entry.id || entry.productId || entry.slug || '').trim();
          }
          return '';
        })
        .filter(Boolean)
    )
  );
}

/** POST /api/checkout/cart — create a SebPay session for a multi-item cart. */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'checkout:cart',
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
    const itemIds = extractCartItemIds(body);
    const lang = body.lang === 'en' ? 'en' : 'fr';
    const buyerEmail = String(body.buyerEmail || '').trim();
    const buyerName = String(body.buyerName || '').trim().slice(0, 120);
    const couponCode = String(body.couponCode || '').trim().toUpperCase();

    if (itemIds.length === 0) {
      return res.status(400).json({
        error: 'empty_cart',
        message: lang === 'en' ? 'Your cart is empty.' : 'Votre panier est vide.',
      });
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

    // Re-price every line from the catalogue; browser-supplied prices are ignored.
    const cart = await resolveCartItems(itemIds, { sellableOnly: true, lang });
    if (!cart) {
      return res.status(404).json({
        error: 'product_not_found',
        message:
          lang === 'en'
            ? 'One of the items in your cart is no longer available. Please review your cart.'
            : 'Un article de votre panier n’est plus disponible. Vérifiez votre panier.',
      });
    }

    const subtotal = Math.round(cart.price);
    if (!Number.isFinite(subtotal) || subtotal <= 0) {
      return res.status(400).json({ error: 'cart_has_no_price' });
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

    const minimumAmount = getMinimumCheckoutAmount(cart.currency);
    if (minimumAmount && finalPrice < minimumAmount) {
      return res.status(400).json({
        error: 'amount_too_low',
        message:
          lang === 'en'
            ? `The minimum amount for a Mobile Money payment is ${formatPrice(minimumAmount, cart.currency, 'en')}.`
            : `Le montant minimum pour un paiement Mobile Money est de ${formatPrice(minimumAmount, cart.currency, 'fr')}.`,
      });
    }

    const origin = getOrigin(req);
    if (!origin) {
      return res.status(500).json({
        error: 'site_url_missing',
        message: "Impossible de déterminer l'URL du site pour le retour de paiement.",
      });
    }

    const webhookUrl = origin.startsWith('https://') ? `${origin}/api/checkout/webhook` : '';
    const termsAcceptedAt = new Date().toISOString();

    const session = await createCheckoutSession({
      amount: finalPrice,
      currency: cart.currency,
      redirect_url: `${origin}/${lang}/boutique/succes`,
      cancel_url: `${origin}/${lang}/panier`,
      ...(webhookUrl ? { callback_url: webhookUrl } : {}),
      description: cart.title.slice(0, 255),
      external_reference: `cart-${randomUUID()}`,
      ...(buyerEmail ? { customer_email: buyerEmail } : {}),
      ...(buyerName ? { customer_name: buyerName } : {}),
      metadata: {
        product_id: 'cart',
        product_slug: '',
        product_title: cart.title,
        product_type: 'cart',
        product_ids: cart.itemIds.join(','),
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
      productId: 'cart',
      productTitle: cart.title,
      productSlug: '',
      productType: 'cart',
      productIds: cart.itemIds,
      cartItems: cart.cartItems,
      amount: finalPrice,
      subtotalAmount: subtotal,
      discountAmount,
      currency: cart.currency,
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
      currency: cart.currency,
      items: cart.cartItems,
    });
  } catch (error) {
    if (error instanceof SebpayError) {
      console.error('SebPay cart checkout error:', error.code, error.message);
      return res.status(error.status >= 500 ? 502 : 400).json({
        error: error.code || 'sebpay_error',
        message: error.message,
      });
    }

    console.error('Cart checkout error:', error?.message || error);
    return res.status(500).json({ error: 'checkout_failed', message: 'Impossible de démarrer le paiement.' });
  }
}
