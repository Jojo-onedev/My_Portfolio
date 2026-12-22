import { describe, expect, it } from 'vitest';
import { normalizeOrder } from './_shopOrders.js';

describe('shop order normalization', () => {
  it('accepts cart orders with their line items', () => {
    const order = normalizeOrder({
      sessionId: 's1',
      productId: 'cart',
      productType: 'cart',
      productTitle: 'Commande (2 articles)',
      productIds: ['p1', 'b1'],
      cartItems: [
        { id: 'p1', title: 'React de zéro', price: '15000', type: 'product' },
        { id: 'b1', title: 'Pack Web', price: 31500, type: 'bundle' },
        { title: 'Sans id', price: 1000 },
        null,
      ],
      amount: 46500,
    });

    expect(order.productType).toBe('cart');
    expect(order.productIds).toEqual(['p1', 'b1']);
    expect(order.cartItems).toEqual([
      { id: 'p1', title: 'React de zéro', price: 15000, type: 'product' },
      { id: 'b1', title: 'Pack Web', price: 31500, type: 'bundle' },
      { id: '', title: 'Sans id', price: 1000, type: 'product' },
    ]);
  });

  it('keeps single-product and bundle orders unchanged', () => {
    expect(normalizeOrder({ productType: 'bundle' }).productType).toBe('bundle');
    expect(normalizeOrder({ productType: 'product' }).productType).toBe('product');
    expect(normalizeOrder({ productType: 'unknown' }).productType).toBe('product');
    expect(normalizeOrder({ cartItems: 'invalid' }).cartItems).toEqual([]);
  });
});
