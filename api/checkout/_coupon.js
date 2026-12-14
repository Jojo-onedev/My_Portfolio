import { readCoupons, validateCoupon, applyCoupon } from '../_coupons.js';
import { findCatalogItem } from '../_catalog.js';
import { enforceRateLimit } from '../_rateLimit.js';

/**
 * Validate a promo code server-side before SebPay.
 * `productId` may be a product or a bundle (id or slug). Never trust a price
 * sent by the browser: the amount is always recomputed from the catalogue.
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
    if (!code) return res.status(400).json({ error: 'missing_code' });

    const coupons = await readCoupons();
    const coupon = coupons.find((c) => c.code === code);
    const v = validateCoupon(coupon);
    if (!v.ok) return res.status(400).json({ error: v.reason });

    let originalPrice = null;
    let currency = 'XOF';
    if (productId) {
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
