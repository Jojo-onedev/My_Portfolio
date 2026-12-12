import { describe, it, expect } from 'vitest';
import {
  computeBundlePricing,
  normalizeBundle,
  normalizeBundles,
  sortBundles,
  toPublicBundle,
} from './_bundles.js';
import {
  applyCoupon,
  normalizeCoupon,
  validateCoupon,
} from './_coupons.js';
import {
  isValidWaitlistEmail,
  normalizeWaitlistEntry,
} from './_waitlist.js';
import { normalizeProduct, normalizeFaq, toPublicProduct } from './_shopData.js';

const PRODUCTS = [
  {
    id: 'p1',
    title: 'Créer sa formation',
    slug: 'creer-sa-formation',
    price: 15000,
    currency: 'XOF',
    status: 'published',
    modules: 4,
    image: 'a.jpg',
    order: 0,
  },
  {
    id: 'p2',
    title: 'Vendre sa formation',
    slug: 'vendre-sa-formation',
    price: 10000,
    currency: 'XOF',
    status: 'published',
    modules: 3,
    image: 'b.jpg',
    order: 1,
  },
  {
    id: 'p3',
    title: 'Brouillon',
    slug: 'brouillon',
    price: 5000,
    currency: 'XOF',
    status: 'draft',
    order: 2,
  },
  {
    id: 'p4',
    title: 'Prix en euros',
    slug: 'prix-en-euros',
    price: 40,
    currency: 'EUR',
    status: 'published',
    order: 3,
  },
];

const BUNDLE = {
  id: 'bundle-1',
  title: 'Pack Créer & Vendre',
  slug: 'pack-creer-vendre',
  productIds: ['p1', 'p2'],
  discountPercent: 20,
  currency: 'XOF',
  status: 'published',
  featured: true,
};

describe('bundle pricing', () => {
  it('applies the discount to the sum of published products', () => {
    const pricing = computeBundlePricing(BUNDLE, PRODUCTS);
    expect(pricing.ok).toBe(true);
    expect(pricing.price).toBe(20000); // (15000 + 10000) * 0.8
    expect(pricing.oldPrice).toBe(25000);
    expect(pricing.currency).toBe('XOF');
    expect(pricing.included.map((product) => product.id)).toEqual(['p1', 'p2']);
  });

  it('refuses a bundle with fewer than two products', () => {
    const pricing = computeBundlePricing({ ...BUNDLE, productIds: ['p1'] }, PRODUCTS);
    expect(pricing.ok).toBe(false);
  });

  it('reports missing and unpublished products', () => {
    const pricing = computeBundlePricing(
      { ...BUNDLE, productIds: ['p1', 'p2', 'p3', 'nope'] },
      PRODUCTS
    );
    expect(pricing.ok).toBe(false);
    expect(pricing.missing).toEqual(['nope']);
    expect(pricing.unpublished).toEqual(['p3']);
  });

  it('refuses to mix currencies', () => {
    const pricing = computeBundlePricing({ ...BUNDLE, productIds: ['p1', 'p4'] }, PRODUCTS);
    expect(pricing.ok).toBe(false);
    expect(pricing.price).toBe(0);
  });

  it('honours an explicit price and keeps the old price for display', () => {
    const pricing = computeBundlePricing({ ...BUNDLE, price: 18000 }, PRODUCTS);
    expect(pricing.ok).toBe(true);
    expect(pricing.price).toBe(18000);
    expect(pricing.oldPrice).toBe(25000);
  });
});

describe('bundle normalization', () => {
  it('clamps the discount and derives a slug', () => {
    const bundle = normalizeBundle({ title: 'Pack Été', discountPercent: 140, status: 'published' });
    expect(bundle.slug).toBe('pack-ete');
    expect(bundle.discountPercent).toBe(90);
    expect(bundle.status).toBe('published');
    expect(bundle.type).toBe('bundle');
  });

  it('deduplicates slugs across bundles', () => {
    const bundles = normalizeBundles([
      { id: 'a', title: 'Pack', slug: 'pack' },
      { id: 'b', title: 'Pack', slug: 'pack' },
    ]);
    expect(bundles[0].slug).toBe('pack');
    expect(bundles[1].slug).toBe('pack-b');
  });

  it('sorts bundles by order then title', () => {
    const sorted = sortBundles([
      { title: 'B', order: 2 },
      { title: 'C', order: 1 },
      { title: 'A', order: 2 },
    ]);
    expect(sorted.map((bundle) => bundle.title)).toEqual(['C', 'A', 'B']);
  });

  it('exposes only public fields on a bundle', () => {
    const pricing = computeBundlePricing(BUNDLE, PRODUCTS);
    const publicBundle = toPublicBundle(BUNDLE, pricing);
    expect(publicBundle.type).toBe('bundle');
    expect(publicBundle.comingSoon).toBe(false);
    expect(publicBundle.includes.map((item) => item.id)).toEqual(['p1', 'p2']);
    expect(publicBundle.modules).toBe(7);
    expect(publicBundle.accessLink).toBeUndefined();
    expect(publicBundle.productIds).toEqual(['p1', 'p2']);
  });
});

describe('coupons', () => {
  const coupon = normalizeCoupon({
    code: ' lance10 ',
    type: 'percent',
    value: 10,
    maxUses: 100,
    usedCount: 2,
    expiresAt: '2027-01-01T00:00:00.000Z',
  });

  it('normalizes the code and values', () => {
    expect(coupon.code).toBe('LANCE10');
    expect(coupon.type).toBe('percent');
    expect(coupon.active).toBe(true);
  });

  it('accepts an active coupon and rejects exhausted or expired ones', () => {
    expect(validateCoupon(coupon, { now: Date.parse('2026-06-01') }).ok).toBe(true);
    expect(
      validateCoupon({ ...coupon, usedCount: 100 }, { now: Date.parse('2026-06-01') })
    ).toEqual({ ok: false, reason: 'exhausted' });
    expect(
      validateCoupon(coupon, { now: Date.parse('2027-06-01') })
    ).toEqual({ ok: false, reason: 'expired' });
    expect(validateCoupon({ ...coupon, active: false }).ok).toBe(false);
    expect(validateCoupon({ ...coupon, value: 0 }).ok).toBe(false);
  });

  it('applies percent and fixed discounts without going below zero', () => {
    expect(applyCoupon(coupon, 25000)).toBe(22500);
    expect(applyCoupon({ type: 'fixed', value: 5000 }, 12000)).toBe(7000);
    expect(applyCoupon({ type: 'fixed', value: 5000 }, 3000)).toBe(0);
  });
});

describe('waitlist entries', () => {
  it('validates emails', () => {
    expect(isValidWaitlistEmail('awa@example.com')).toBe(true);
    expect(isValidWaitlistEmail(' AWA@EXAMPLE.COM ')).toBe(true);
    expect(isValidWaitlistEmail('not-an-email')).toBe(false);
    expect(isValidWaitlistEmail('a@b')).toBe(false);
  });

  it('normalizes an entry', () => {
    const entry = normalizeWaitlistEntry({
      email: ' AWA@Example.com ',
      productId: 'p1',
      productTitle: 'Formation',
      lang: 'en',
    });
    expect(entry.email).toBe('awa@example.com');
    expect(entry.lang).toBe('en');
    expect(entry.source).toBe('product_page');
    expect(Date.parse(entry.createdAt)).toBeGreaterThan(0);
  });
});

describe('public product mapping', () => {
  it('marks pre-sales and strips private access links', () => {
    const product = normalizeProduct({
      id: 'p9',
      title: 'Bientôt',
      status: 'coming_soon',
      accessLink: 'https://secret.example',
    });
    const publicProduct = toPublicProduct(product);
    expect(publicProduct.comingSoon).toBe(true);
    expect(publicProduct.accessLink).toBeUndefined();
    expect(publicProduct.type).toBe('product');
  });

  it('normalizes a per-product FAQ and drops incomplete rows', () => {
    const faq = normalizeFaq([
      { question: 'Comment accéder ?', answer: 'Par e-mail.' },
      { question: 'Sans réponse' },
      { answer: 'Sans question' },
      null,
      { question: '  Puis-je payer en plusieurs fois ? ', answer: ' Non. ' },
    ]);
    expect(faq).toEqual([
      { question: 'Comment accéder ?', answer: 'Par e-mail.' },
      { question: 'Puis-je payer en plusieurs fois ?', answer: 'Non.' },
    ]);
    expect(normalizeProduct({ title: 'Formation', faq }).faq).toEqual(faq);
  });
});
