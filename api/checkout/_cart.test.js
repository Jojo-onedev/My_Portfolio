import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  enforceRateLimit: vi.fn(async () => true),
  getSebpayConfig: vi.fn(() => ({ configured: true })),
  createCheckoutSession: vi.fn(async (payload) => ({
    id: 'sess_cart_1',
    checkout_url: 'https://pay.example/cart',
    external_reference: payload.external_reference,
    expires_at: '2026-12-22T12:00:00.000Z',
  })),
  resolveCartItems: vi.fn(async () => ({
    type: 'cart',
    item: { id: 'cart', slug: '' },
    price: 35000,
    currency: 'XOF',
    title: 'Commande (2 articles)',
    itemIds: ['p1', 'p2'],
    cartItems: [
      { id: 'p1', title: 'React de zéro', price: 15000, type: 'product' },
      { id: 'p2', title: 'API Laravel', price: 20000, type: 'product' },
    ],
    includedProducts: [],
  })),
  recordOrder: vi.fn(async () => ({})),
  readCoupons: vi.fn(async () => [
    { code: 'LANCE10', type: 'percent', value: 10 },
    { code: 'EXPIRE', type: 'percent', value: 10, expired: true },
  ]),
  validateCoupon: vi.fn((coupon) => (coupon && coupon.code !== 'EXPIRE' ? { ok: true } : { ok: false, reason: 'expired' })),
  applyCoupon: vi.fn((_coupon, amount) => Math.round(amount * 0.9)),
}));

vi.mock('../_rateLimit.js', () => ({ enforceRateLimit: mocks.enforceRateLimit }));
vi.mock('../_sebpay.js', () => ({
  getSebpayConfig: mocks.getSebpayConfig,
  createCheckoutSession: mocks.createCheckoutSession,
  SebpayError: class SebpayError extends Error {},
}));
vi.mock('../_catalog.js', () => ({ resolveCartItems: mocks.resolveCartItems }));
vi.mock('../_shopOrders.js', () => ({ recordOrder: mocks.recordOrder }));
vi.mock('../_coupons.js', () => ({
  readCoupons: mocks.readCoupons,
  validateCoupon: mocks.validateCoupon,
  applyCoupon: mocks.applyCoupon,
}));

import handler, { extractCartItemIds } from './_cart.js';

function createRes() {
  return {
    statusCode: 200,
    body: null,
    setHeader: vi.fn(),
    status: vi.fn(function status(code) {
      this.statusCode = code;
      return this;
    }),
    json: vi.fn(function json(payload) {
      this.body = payload;
      return this;
    }),
  };
}

function createReq(body, headers = {}) {
  return {
    method: 'POST',
    headers: {
      host: 'localhost:3000',
      'x-forwarded-proto': 'http',
      ...headers,
    },
    body,
  };
}

describe('cart checkout handler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSebpayConfig.mockReturnValue({ configured: true });
    mocks.enforceRateLimit.mockResolvedValue(true);
  });

  it('extracts and dedupes item ids from supported payloads', () => {
    expect(extractCartItemIds({ items: ['p1', { id: 'p2' }, { slug: 'p1' }, ' p1 '] })).toEqual([
      'p1',
      'p2',
    ]);
    expect(extractCartItemIds({ productIds: [{ productId: 'p3' }, null, ''] })).toEqual(['p3']);
    expect(extractCartItemIds({})).toEqual([]);
  });

  it('rejects an empty cart', async () => {
    const res = createRes();
    await handler(createReq({ items: [], consent: true }), res);
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('empty_cart');
    expect(mocks.resolveCartItems).not.toHaveBeenCalled();
  });

  it('requires consent and a valid email', async () => {
    let res = createRes();
    await handler(createReq({ items: ['p1'] }), res);
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('consent_required');

    res = createRes();
    await handler(createReq({ items: ['p1'], consent: true, buyerEmail: 'bad' }), res);
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('invalid_email');
  });

  it('re-prices the cart server-side and creates a cart session', async () => {
    const res = createRes();
    await handler(
      createReq({
        items: [{ id: 'p1' }, { id: 'p2' }],
        consent: true,
        buyerEmail: 'awa@example.com',
        buyerName: 'Awa',
        lang: 'fr',
      }),
      res
    );

    expect(mocks.resolveCartItems).toHaveBeenCalledWith(['p1', 'p2'], {
      sellableOnly: true,
      lang: 'fr',
    });
    expect(mocks.createCheckoutSession).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 35000,
        currency: 'XOF',
        redirect_url: 'http://localhost:3000/fr/boutique/succes',
        cancel_url: 'http://localhost:3000/fr/panier',
        customer_email: 'awa@example.com',
        customer_name: 'Awa',
        metadata: expect.objectContaining({
          product_id: 'cart',
          product_type: 'cart',
          product_ids: 'p1,p2',
          subtotal_amount: 35000,
          discount_amount: 0,
        }),
      })
    );
    expect(mocks.recordOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: 'sess_cart_1',
        productType: 'cart',
        productIds: ['p1', 'p2'],
        amount: 35000,
        paymentStatus: 'pending',
      })
    );
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({
      checkoutUrl: 'https://pay.example/cart',
      sessionId: 'sess_cart_1',
      amount: 35000,
      subtotal: 35000,
      discountAmount: 0,
    });
  });

  it('applies a valid coupon to the server-computed subtotal', async () => {
    const res = createRes();
    await handler(
      createReq({ items: ['p1', 'p2'], consent: true, couponCode: 'lance10' }),
      res
    );

    expect(mocks.applyCoupon).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'LANCE10' }),
      35000
    );
    expect(mocks.createCheckoutSession).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 31500,
        metadata: expect.objectContaining({
          coupon_code: 'LANCE10',
          subtotal_amount: 35000,
          discount_amount: 3500,
        }),
      })
    );
    expect(mocks.recordOrder).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 31500, subtotalAmount: 35000, discountAmount: 3500 })
    );
  });

  it('rejects an invalid coupon', async () => {
    const res = createRes();
    await handler(
      createReq({ items: ['p1', 'p2'], consent: true, couponCode: 'EXPIRE' }),
      res
    );
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('invalid_coupon');
    expect(mocks.createCheckoutSession).not.toHaveBeenCalled();
  });

  it('rejects a cart containing an unavailable item', async () => {
    mocks.resolveCartItems.mockResolvedValueOnce(null);
    const res = createRes();
    await handler(createReq({ items: ['p1', 'gone'], consent: true }), res);
    expect(res.statusCode).toBe(404);
    expect(res.body.error).toBe('product_not_found');
    expect(mocks.createCheckoutSession).not.toHaveBeenCalled();
  });

  it('returns 503 when SebPay is not configured', async () => {
    mocks.getSebpayConfig.mockReturnValueOnce({ configured: false });
    const res = createRes();
    await handler(createReq({ items: ['p1'], consent: true }), res);
    expect(res.statusCode).toBe(503);
    expect(res.body.error).toBe('sebpay_not_configured');
  });
});
