import { readCoupons, validateCoupon, applyCoupon } from '../_coupons.js';
import { findCatalogItem, resolveCartItems } from '../_catalog.js';
import { enforceRateLimit } from '../_rateLimit.js';

function extractIds(body = {}) {
  const source = Array.isArray(body.items)
    ? body.items
    : Array.isArray(body.productIds)
      ? body.productIds
      : [];
  return source
    .map((entry) => {
      if (typeof entry === 'string') return entry.trim();
      if (entry && typeof entry === 'object') {
        return String(entry.id || entry.productId || entry.slug || '').trim();
      }
      return '';
    })
    .filter(Boolean);
}

/**
 * Validate a promo code server-side before SebPay.
 * `productId` may be a product or a bundle (id or slug); `productIds` (or
 * `items`) may be a multi-item cart. Never trust a price sent by the browser:
 * the amount is always recomputed from the catalogue.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'checkout:coupon',
      limit: 30,
      windowSeconds: 600,
    }))
  ) {
    return undefined;
  }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const code = String(body.code || '').trim().toUpperCase();
    const productId = String(body.productId || body.bundleId || '').trim();
    const cartIds = extractIds(body);
    if (!code) return res.status(400).json({ error: 'missing_code' });

    const coupons = await readCoupons();
    const coupon = coupons.find((c) => c.code === code);
    const v = validateCoupon(coupon);
    if (!v.ok) return res.status(400).json({ error: v.reason });

    let originalPrice = null;
    let currency = 'XOF';
    if (cartIds.length > 0) {
      const cart = await resolveCartItems(cartIds, {
        sellableOnly: true,
        lang: body.lang === 'en' ? 'en' : 'fr',
      });
      if (!cart) {
        return res.status(404).json({
          error: 'product_not_found',
          message:
            body.lang === 'en'
              ? 'One of the items in your cart is no longer available.'
              : 'Un article de votre panier n’est plus disponible.',
        });
      }
      originalPrice = cart.price;
      currency = cart.currency;
    } else if (productId) {
      const item = await findCatalogItem(productId, { sellableOnly: true });
      if (item) {
        originalPrice = item.price;
        currency = item.currency;
      }
    }

    const discountedPrice = originalPrice != null ? applyCoupon(coupon, originalPrice) : null;
    return res.status(200).json({
      ok: true,
      code: coupon.code,
      type: coupon.type,
      value: coupon.value,
      originalPrice,
      discountedPrice,
      discountAmount:
        originalPrice != null ? Math.max(0, originalPrice - discountedPrice) : null,
      currency,
    });
  } catch (error) {
    console.error('Coupon validation error:', error?.message || error);
    return res.status(500).json({ error: 'coupon_failed', message: 'Code promo indisponible.' });
  }
}
