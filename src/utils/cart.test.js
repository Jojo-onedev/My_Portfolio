import { describe, expect, it, vi } from 'vitest';
import {
  CART_STORAGE_KEY,
  MAX_CART_ITEMS,
  addCartItem,
  cartCount,
  cartTotal,
  normalizeCartItem,
  readStoredCart,
  removeCartItem,
  sanitizeCartItems,
  writeStoredCart,
} from './cart';

function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: vi.fn((key) => (data.has(key) ? data.get(key) : null)),
    setItem: vi.fn((key, value) => data.set(key, String(value))),
    removeItem: vi.fn((key) => data.delete(key)),
  };
}

const PRODUCT = {
  id: 'p1',
  slug: 'react-de-zero',
  title: 'React de zéro',
  price: 15000,
  currency: 'XOF',
  image: '/images/react.jpg',
  type: 'product',
};

describe('cart helpers', () => {
  it('normalizes a product snapshot and rejects incomplete items', () => {
    expect(normalizeCartItem(PRODUCT)).toEqual({
      id: 'p1',
      slug: 'react-de-zero',
      title: 'React de zéro',
      price: 15000,
      oldPrice: 0,
      currency: 'XOF',
      image: '/images/react.jpg',
      type: 'product',
    });
    expect(normalizeCartItem({ id: 'b1', title: 'Pack', type: 'bundle', price: 22500 })).toMatchObject({
      type: 'bundle',
      price: 22500,
    });
    expect(normalizeCartItem({ title: 'Sans id' })).toBeNull();
    expect(normalizeCartItem({ id: 'p2' })).toBeNull();
  });

  it('removes duplicates and caps the cart size', () => {
    const items = sanitizeCartItems([
      PRODUCT,
      { ...PRODUCT, title: 'Doublon' },
      { id: 'p2', title: 'Autre', price: 5000 },
    ]);
    expect(items).toHaveLength(2);
    expect(items[0].title).toBe('React de zéro');

    const many = Array.from({ length: MAX_CART_ITEMS + 5 }, (_, index) => ({
      id: `p${index}`,
      title: `Produit ${index}`,
      price: 1000,
    }));
    expect(sanitizeCartItems(many)).toHaveLength(MAX_CART_ITEMS);
  });

  it('adds, refreshes and removes items without duplicating them', () => {
    const added = addCartItem([], PRODUCT);
    expect(added).toHaveLength(1);

    const refreshed = addCartItem(added, { ...PRODUCT, price: 18000, title: 'React de zéro v2' });
    expect(refreshed).toHaveLength(1);
    expect(refreshed[0]).toMatchObject({ price: 18000, title: 'React de zéro v2' });

    expect(removeCartItem(refreshed, 'p1')).toEqual([]);
    expect(removeCartItem(refreshed, 'missing')).toHaveLength(1);
    expect(addCartItem([], { id: '' })).toEqual([]);
  });

  it('computes count and total', () => {
    const items = [
      { id: 'p1', title: 'A', price: 15000 },
      { id: 'p2', title: 'B', price: 22500 },
    ];
    expect(cartCount(items)).toBe(2);
    expect(cartTotal(items)).toBe(37500);
    expect(cartTotal(null)).toBe(0);
  });

  it('reads and writes the cart in storage', () => {
    const storage = createStorage({
      [CART_STORAGE_KEY]: JSON.stringify([PRODUCT]),
    });
    expect(readStoredCart(storage)).toHaveLength(1);

    writeStoredCart(storage, []);
    expect(storage.removeItem).toHaveBeenCalledWith(CART_STORAGE_KEY);

    writeStoredCart(storage, [PRODUCT]);
    expect(storage.setItem).toHaveBeenCalledWith(
      CART_STORAGE_KEY,
      expect.stringContaining('"id":"p1"')
    );
  });

  it('returns an empty cart on invalid storage data', () => {
    expect(readStoredCart(createStorage({ [CART_STORAGE_KEY]: '{oops' }))).toEqual([]);
    expect(readStoredCart(createStorage({ [CART_STORAGE_KEY]: '{"a":1}' }))).toEqual([]);
    expect(readStoredCart({ getItem: () => { throw new Error('blocked'); } })).toEqual([]);
    expect(writeStoredCart({ setItem: () => { throw new Error('blocked'); } }, [PRODUCT])).toBe(false);
  });
});
