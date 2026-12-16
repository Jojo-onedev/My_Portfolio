import { supabase, missingConfig, configError, hasServiceKey, writeKeyError, fail } from './_supabase.js';
import { requireAdmin } from './_adminAuth.js';
import { SHOP_DEFAULTS, SHOP_LEVELS, SHOP_CURRENCIES, SHOP_STATUSES } from '../src/data/shopDefaults.js';
import { slugify } from '../src/utils/slug.js';

/**
 * Shop products are stored in the existing `settings` table as a JSON string
 * (key: `shop_products`). This keeps the admin CRUD simple and avoids creating
 * a new Supabase table.
 */
export const SHOP_STORE_KEY = 'shop_products';

const toText = (value) => (value == null ? '' : String(value).trim());

const toPositiveNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
};

function normalizeHighlights(value) {
  if (Array.isArray(value)) {
    return value.map((item) => toText(item)).filter(Boolean);
  }
  return toText(value)
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);
}

/** Per-product FAQ: `[{ question, answer }]`, capped to keep payloads small. */
export function normalizeFaq(value) {
  const items = Array.isArray(value) ? value : [];

  return items
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const question = toText(item.question).slice(0, 200);
      const answer = toText(item.answer).slice(0, 1500);
      return question && answer ? { question, answer } : null;
    })
    .filter(Boolean)
    .slice(0, 20);
}

/** Sanitize a product coming from the admin (or legacy data). */
export function normalizeProduct(raw = {}, index = 0) {
  const title = toText(raw.title);
  const id = toText(raw.id) || `${Date.now()}-${index}`;
  const slug = slugify(raw.slug || title) || `formation-${id}`;
  const price = toPositiveNumber(raw.price) || 0;
  const oldPrice = toPositiveNumber(raw.oldPrice);
  const modules = toPositiveNumber(raw.modules);
  const publishAtRaw = toText(raw.publishAt);
  const publishAt = publishAtRaw && !Number.isNaN(Date.parse(publishAtRaw)) ? new Date(publishAtRaw).toISOString() : '';

  return {
    id,
    type: 'product',
    title,
    slug,
    subtitle: toText(raw.subtitle),
    description: toText(raw.description),
    image: toText(raw.image),
    price,
    oldPrice,
    currency: SHOP_CURRENCIES.includes(raw.currency) ? raw.currency : 'XOF',
    level: SHOP_LEVELS.includes(raw.level) ? raw.level : 'all',
    duration: toText(raw.duration),
    modules: modules ? Math.round(modules) : null,
    format: toText(raw.format),
    highlights: normalizeHighlights(raw.highlights),
    faq: normalizeFaq(raw.faq),
    paymentLink: toText(raw.paymentLink),
    accessLink: toText(raw.accessLink),
    status: SHOP_STATUSES.includes(raw.status) ? raw.status : 'published',
    publishAt,
    order: Number.isFinite(Number(raw.order)) ? Number(raw.order) : index,
    featured: Boolean(raw.featured),
  };
}

/** Normalize a whole list and guarantee unique slugs. */
export function normalizeProducts(items = []) {
  const usedSlugs = new Set();

  return items.map((raw, index) => {
    const product = normalizeProduct(raw, index);
    let { slug } = product;

    if (usedSlugs.has(slug)) {
      slug = `${slug}-${product.id}`;
    }
    usedSlugs.add(slug);

    return { ...product, slug };
  });
}

export function sortProducts(products = []) {
  return [...products].sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return a.title.localeCompare(b.title);
  });
}

export function isProductPublic(product, now = Date.now()) {
  if (product?.status === 'published' || product?.status === 'coming_soon') return true;
  if (product?.status === 'scheduled') {
    const t = Date.parse(product?.publishAt || '');
    return Number.isFinite(t) && t <= now;
  }
  return false;
}

export function autoPublishScheduledProducts(products = [], now = Date.now()) {
  let changed = false;
  const next = products.map((product) => {
    if (product?.status === 'scheduled') {
      const t = Date.parse(product?.publishAt || '');
      if (Number.isFinite(t) && t <= now) {
        changed = true;
        return { ...product, status: 'published' };
      }
    }
    return product;
  });
  return { products: next, changed };
}

/** Remove fields that must never reach the browser before payment. */
export function toPublicProduct(product) {
  const publicProduct = {
    ...product,
    type: 'product',
    comingSoon: product?.status === 'coming_soon',
  };
  delete publicProduct.accessLink;
  return publicProduct;
}

export async function readProducts() {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', SHOP_STORE_KEY)
    .maybeSingle();

  if (error) throw error;

  if (!data?.value) return SHOP_DEFAULTS;

  try {
    const parsed = JSON.parse(data.value);
    return Array.isArray(parsed) ? normalizeProducts(parsed) : SHOP_DEFAULTS;
  } catch {
    return SHOP_DEFAULTS;
  }
}

export async function writeProducts(products) {
  if (!Array.isArray(products)) throw new Error('Products must be an array');

  const normalized = normalizeProducts(products);

  const { error } = await supabase
    .from('settings')
    .upsert({ key: SHOP_STORE_KEY, value: JSON.stringify(normalized) }, { onConflict: 'key' });

  if (error) throw error;

  return normalized;
}

/** Public read-only handler: only published products are exposed. */
export async function publicShopHandler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const products = await readProducts();
    const { products: nextProducts, changed } = autoPublishScheduledProducts(products);
    if (changed) {
      await writeProducts(nextProducts).catch(() => null);
    }
    const published = sortProducts(nextProducts.filter((product) => isProductPublic(product)).map(toPublicProduct));
    return res.status(200).json({ products: published });
  } catch (error) {
    return fail(res, error, 'Public shop error');
  }
}

/** Admin handler: GET all products, POST replaces the whole list, DELETE one. */
export async function adminShopHandler(req, res) {
  if (missingConfig) return res.status(500).json(configError());
  if (!hasServiceKey) return res.status(500).json(writeKeyError());

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    switch (req.method) {
      case 'GET': {
        const products = sortProducts(await readProducts());
        return res.status(200).json({ products });
      }

      case 'POST': {
        const items = req.body?.items;
        if (!Array.isArray(items)) {
          return res.status(400).json({ error: 'Invalid items payload' });
        }
        const products = await writeProducts(items);
        return res.status(200).json({ success: true, products: sortProducts(products) });
      }

      case 'DELETE': {
        const id = req.query?.id;
        if (!id) return res.status(400).json({ error: 'Missing ID' });

        const products = await readProducts();
        const next = products.filter((product) => String(product.id) !== String(id));
        const saved = await writeProducts(next);
        return res.status(200).json({ success: true, products: sortProducts(saved) });
      }

      default:
        res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
        return res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    return fail(res, error, 'Admin shop error');
  }
}
