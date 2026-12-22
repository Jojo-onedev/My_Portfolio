import { beforeEach, describe, expect, it, vi } from 'vitest';

const PRODUCTS = [
  {
    id: 'p1',
    slug: 'react-de-zero',
    title: 'React de zéro',
    price: 15000,
    currency: 'XOF',
    status: 'published',
  },
  {
    id: 'p2',
    slug: 'laravel-api',
    title: 'API Laravel',
    price: 20000,
    currency: 'XOF',
    status: 'published',
  },
  {
    id: 'p3',
    slug: 'brouillon',
    title: 'Brouillon',
    price: 10000,
    currency: 'XOF',
    status: 'draft',
  },
  {
    id: 'p-usd',
    slug: 'usd-course',
    title: 'USD course',
    price: 30,
    currency: 'USD',
    status: 'published',
  },
];

const BUNDLES = [
  {
    id: 'b1',
    slug: 'pack-web',
    title: 'Pack Web',
    status: 'published',
    productIds: ['p1', 'p2'],
    discountPercent: 10,
  },
];

vi.mock('./_shopData.js', () => ({
  readProducts: vi.fn(async () => PRODUCTS),
  sortProducts: vi.fn((items) => items),
  toPublicProduct: vi.fn((product) => product),
  isProductPublic: vi.fn(() => true),
  autoPublishScheduledProducts: vi.fn((products) => ({ products, changed: false })),
  writeProducts: vi.fn(async () => null),
}));

vi.mock('./_bundles.js', () => ({
  computeBundlePricing: vi.fn((bundle, products) => {
    const included = (bundle.productIds || [])
      .map((id) => products.find((product) => product.id === id))
      .filter(Boolean);
    const price = Math.round(
      included.reduce((sum, product) => sum + product.price, 0) * (1 - (bundle.discountPercent || 0) / 100)
    );
    return {
      ok: bundle.status === 'published' && included.length === (bundle.productIds || []).length && price > 0,
      price,
      oldPrice: null,
      currency: included[0]?.currency || 'XOF',
      discountPercent: bundle.discountPercent || 0,
      missing: [],
      unpublished: [],
      included,
    };
  }),
  readBundles: vi.fn(async () => BUNDLES),
  sortBundles: vi.fn((items) => items),
  toPublicBundle: vi.fn((bundle, pricing) => ({ ...bundle, type: 'bundle', price: pricing.price })),
}));

vi.mock('./_reviews.js', () => ({
  listPublicReviews: vi.fn(() => []),
  readReviews: vi.fn(async () => []),
  summarizeReviews: vi.fn(() => null),
}));

vi.mock('./_supabase.js', () => ({
  fail: vi.fn(),
}));

import { resolveCartItems, resolveSessionCatalogItem } from './_catalog.js';

describe('cart catalogue resolution', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('re-prices products and bundles server-side', async () => {
    const cart = await resolveCartItems(['p1', 'b1', 'p1']);
    expect(cart).toMatchObject({
      type: 'cart',
      currency: 'XOF',
      itemIds: ['p1', 'b1'],
    });
    // p1 = 15000, bundle = (15000 + 20000) * 0.9 = 31500
    expect(cart.price).toBe(46500);
    expect(cart.cartItems).toEqual([
      { id: 'p1', title: 'React de zéro', price: 15000, type: 'product' },
      { id: 'b1', title: 'Pack Web', price: 31500, type: 'bundle' },
    ]);
    expect(cart.includedProducts.map((product) => product.id)).toEqual(['p1', 'p2']);
    expect(cart.title).toBe('Commande (2 articles)');
  });

  it('localizes the cart title in English', async () => {
    const cart = await resolveCartItems(['p1'], { lang: 'en' });
    expect(cart.title).toBe('Order (1 item)');
  });

  it('rejects empty, unsellable, unknown or mixed-currency carts', async () => {
    expect(await resolveCartItems([])).toBeNull();
    expect(await resolveCartItems(['unknown'])).toBeNull();
    expect(await resolveCartItems(['p3'])).toBeNull();
    expect(await resolveCartItems(['p1', 'p-usd'])).toBeNull();
  });

  it('resolves session metadata for single products, bundles and carts', async () => {
    const product = await resolveSessionCatalogItem({ product_type: 'product', product_id: 'p1' });
    expect(product).toMatchObject({ type: 'product', title: 'React de zéro' });

    const bundle = await resolveSessionCatalogItem({ product_type: 'bundle', product_id: 'b1' });
    expect(bundle).toMatchObject({ type: 'bundle', title: 'Pack Web' });

    const cart = await resolveSessionCatalogItem({
      product_type: 'cart',
      product_ids: 'p1,p2',
      lang: 'fr',
    });
    expect(cart).toMatchObject({ type: 'cart', itemIds: ['p1', 'p2'], price: 35000 });
    expect(cart.includedProducts.map((item) => item.id)).toEqual(['p1', 'p2']);

    expect(await resolveSessionCatalogItem({})).toBeNull();
  });
});
