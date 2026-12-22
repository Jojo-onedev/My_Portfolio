import { readProducts, sortProducts, toPublicProduct, isProductPublic, autoPublishScheduledProducts, writeProducts } from './_shopData.js';
import {
  computeBundlePricing,
  readBundles,
  sortBundles,
  toPublicBundle,
} from './_bundles.js';
import { listPublicReviews, readReviews, summarizeReviews } from './_reviews.js';
import { fail } from './_supabase.js';

const PUBLIC_PRODUCT_STATUSES = ['published', 'coming_soon'];
const SEO_REVIEWS_PER_PRODUCT = 5;
export const MAX_CART_ITEMS = 20;

function withReviewSummary(product, reviews) {
  const rating = summarizeReviews(reviews, product.id);
  if (!rating) return product;
  return {
    ...product,
    rating,
    reviews: listPublicReviews(reviews, product.id, SEO_REVIEWS_PER_PRODUCT),
  };
}

/**
 * Read the full catalogue (products + bundles) and expose public versions.
 * Bundles are merged into the public `products` list so the existing shop and
 * product pages can render packs without a second lookup.
 */
export async function readCatalog() {
  const [products, bundles, reviews] = await Promise.all([
    readProducts(),
    readBundles(),
    // Reviews are best-effort: a review read failure must not hide the shop.
    readReviews().catch(() => []),
  ]);

  const { products: nextProducts, changed } = autoPublishScheduledProducts(products);
  if (changed) {
    await writeProducts(nextProducts).catch(() => null);
  }

  const publicProducts = sortProducts(
    nextProducts
      .filter((product) => isProductPublic(product))
      .map(toPublicProduct)
      .map((product) => withReviewSummary(product, reviews))
  );

  const publicBundles = sortBundles(bundles)
    .map((bundle) => ({ bundle, pricing: computeBundlePricing(bundle, products) }))
    .filter(({ bundle, pricing }) => bundle.status === 'published' && pricing.ok)
    .map(({ bundle, pricing }) => toPublicBundle(bundle, pricing));

  return { products, bundles, publicProducts, publicBundles };
}

function resolveCatalogItemFromData(target, products, bundles, { sellableOnly = true } = {}) {
  const product = products.find(
    (item) => String(item.id) === target || item.slug === target
  );

  if (product) {
    const t = Date.parse(product.publishAt || '');
    const scheduledLive = product.status === 'scheduled' && Number.isFinite(t) && t <= Date.now();
    if (sellableOnly && !(product.status === 'published' || scheduledLive)) return null;
    return {
      type: 'product',
      item: product,
      price: Number(product.price) || 0,
      currency: product.currency || 'XOF',
      title: product.title,
      includedProducts: [product],
      pricing: null,
    };
  }

  const bundle = bundles.find(
    (item) => String(item.id) === target || item.slug === target
  );
  if (!bundle) return null;

  const pricing = computeBundlePricing(bundle, products);
  if (sellableOnly && (!pricing.ok || bundle.status !== 'published')) return null;

  return {
    type: 'bundle',
    item: bundle,
    price: pricing.price,
    currency: pricing.currency,
    title: bundle.title,
    includedProducts: pricing.included,
    pricing,
  };
}

/**
 * Resolve a checkout/access target by id or slug.
 * Returns `{ type, item, price, currency, title, includedProducts, pricing }`.
 */
export async function findCatalogItem(idOrSlug, { sellableOnly = true } = {}) {
  const target = String(idOrSlug || '').trim();
  if (!target) return null;

  const [products, bundles] = await Promise.all([readProducts(), readBundles()]);
  return resolveCatalogItemFromData(target, products, bundles, { sellableOnly });
}

/**
 * Resolve a multi-item cart server-side. Every line is re-priced from the
 * catalogue, duplicates are removed (digital goods, one access per product)
 * and the whole cart must share a single currency.
 *
 * Returns `{ type: 'cart', item, price, currency, title, itemIds, cartItems,
 * includedProducts }` or null when one of the items is missing or not sellable.
 */
export async function resolveCartItems(productIds = [], { sellableOnly = true, lang = 'fr' } = {}) {
  const ids = Array.from(
    new Set(
      (Array.isArray(productIds) ? productIds : [])
        .map((value) => String(value || '').trim())
        .filter(Boolean)
    )
  ).slice(0, MAX_CART_ITEMS);

  if (ids.length === 0) return null;

  const [products, bundles] = await Promise.all([readProducts(), readBundles()]);
  const resolved = [];
  for (const id of ids) {
    const entry = resolveCatalogItemFromData(id, products, bundles, { sellableOnly });
    if (!entry) return null;
    resolved.push(entry);
  }

  const currency = resolved[0].currency || 'XOF';
  if (resolved.some((entry) => (entry.currency || 'XOF') !== currency)) return null;
  if (resolved.some((entry) => !Number.isFinite(entry.price) || entry.price <= 0)) return null;

  const seenIncluded = new Set();
  const includedProducts = [];
  resolved.forEach((entry) => {
    (entry.includedProducts || []).forEach((product) => {
      const key = String(product.id);
      if (seenIncluded.has(key)) return;
      seenIncluded.add(key);
      includedProducts.push(product);
    });
  });

  const cartItems = resolved.map((entry) => ({
    id: String(entry.item.id),
    title: entry.title,
    price: Math.round(entry.price),
    type: entry.type,
  }));
  const total = cartItems.reduce((sum, item) => sum + item.price, 0);
  const count = cartItems.length;
  const english = lang === 'en';

  return {
    type: 'cart',
    item: { id: 'cart', slug: '' },
    price: total,
    currency,
    title: english
      ? `Order (${count} ${count === 1 ? 'item' : 'items'})`
      : `Commande (${count} ${count === 1 ? 'article' : 'articles'})`,
    itemIds: cartItems.map((item) => item.id),
    cartItems,
    includedProducts,
    pricing: null,
  };
}

/**
 * Resolve the catalogue target attached to a SebPay session's metadata.
 * Supports single products, bundles and multi-item carts.
 */
export async function resolveSessionCatalogItem(metadata = {}, { sellableOnly = false } = {}) {
  const type = String(metadata?.product_type || '');
  if (type === 'cart') {
    const ids = String(metadata?.product_ids || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    const lang = metadata?.lang === 'en' ? 'en' : 'fr';
    return resolveCartItems(ids, { sellableOnly, lang });
  }

  const productId = String(metadata?.product_id || '').trim();
  if (!productId) return null;
  return findCatalogItem(productId, { sellableOnly });
}

/** GET /api/shop/products: published products, pre-sales and bundles. */
export async function publicCatalogHandler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { publicProducts, publicBundles } = await readCatalog();
    const items = [...publicProducts, ...publicBundles].sort((a, b) => {
      const featured = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
      if (featured !== 0) return featured;
      return (Number(a.order) || 0) - (Number(b.order) || 0);
    });

    return res.status(200).json({ products: items, bundles: publicBundles });
  } catch (error) {
    return fail(res, error, 'Public catalog error');
  }
}
