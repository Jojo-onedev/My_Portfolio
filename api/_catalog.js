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

/**
 * Resolve a checkout/access target by id or slug.
 * Returns `{ type, item, price, currency, title, includedProducts, pricing }`.
 */
export async function findCatalogItem(idOrSlug, { sellableOnly = true } = {}) {
  const target = String(idOrSlug || '').trim();
  if (!target) return null;

  const [products, bundles] = await Promise.all([readProducts(), readBundles()]);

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
