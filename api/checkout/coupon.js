import { readCoupons, validateCoupon, applyCoupon } from '../_coupons.js';
import { readProducts } from '../_shopData.js';
import { enforceRateLimit } from '../_rateLimit.js';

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
    const productId = String(body.productId || '').trim();
    if (!code) return res.status(400).json({ error: 'missing_code' });

    const coupons = await readCoupons();
    const coupon = coupons.find((c) => c.code === code);
    const v = validateCoupon(coupon);
    if (!v.ok) return res.status(400).json({ error: v.reason });

    let price = null;
    if (productId) {
      const products = await readProducts();
      const product = products.find((p) => String(p.id) === productId || p.slug === productId);
      if (product) price = product.price;
    }

    const discounted = price != null ? applyCoupon(coupon, price) : null;
    return res.status(200).json({
      ok: true,
      code: coupon.code,
      type: coupon.type,
      value: coupon.value,
      originalPrice: price,
      discountedPrice: discounted,
    });
  } catch (error) {
    return res.status(500).json({ error: 'coupon_failed', message: error?.message });
  }
}
