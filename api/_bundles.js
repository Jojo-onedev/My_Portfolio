import { supabase } from './_supabase.js';
import { slugify } from '../src/utils/slug.js';
import { normalizeFaq } from './_shopData.js';

/**
 * Packs / bundles are stored in the existing `settings` table as a JSON string
 * (`shop_bundles`). A bundle references published products and is sold at a
 * discounted price computed server-side from the current product prices.
 */
export const SHOP_BUNDLES_KEY = 'shop_bundles';

const MAX_BUNDLES = 100;
const MAX_DISCOUNT = 90;

const toText = (value) => (value == null ? '' : String(value).trim());
const toPositiveNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
};

function clampDiscount(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 10;
  return Math.min(MAX_DISCOUNT, Math.max(0, Math.round(number)));
}

export function normalizeBundle(raw = {}, index = 0) {
  const title = toText(raw.title);
  const id = toText(raw.id) || `bundle-${Date.now()}-${index}`;
  const productIds = Array.isArray(raw.productIds)
    ? [...new Set(raw.productIds.map(toText).filter(Boolean))]
    : [];

  return {
    id,
    type: 'bundle',
    title,
    slug: slugify(raw.slug || title) || `pack-${id}`,
    subtitle: toText(raw.subtitle),
    description: toText(raw.description),
    image: toText(raw.image),
    faq: normalizeFaq(raw.faq),
    productIds,
    discountPercent: clampDiscount(raw.discountPercent),
    price: toPositiveNumber(raw.price),
    currency: toText(raw.currency) || 'XOF',
    status: raw.status === 'published' ? 'published' : 'draft',
    featured: Boolean(raw.featured),
    order: Number.isFinite(Number(raw.order)) ? Number(raw.order) : index,
    createdAt: toText(raw.createdAt) || new Date().toISOString(),
  };
}

export function normalizeBundles(items = []) {
  const usedSlugs = new Set();

  return (Array.isArray(items) ? items : [])
    .slice(0, MAX_BUNDLES)
    .map((raw, index) => {
      const bundle = normalizeBundle(raw, index);
      let { slug } = bundle;

      if (usedSlugs.has(slug)) slug = `${slug}-${bundle.id}`;
      usedSlugs.add(slug);

      return { ...bundle, slug };
    });
}

/**
 * Compute the final price of a bundle from its products.
 * The bundle is only sellable when every referenced product exists and is
 * published in the same currency.
 */
export function computeBundlePricing(bundle, products = []) {
  const ids = Array.isArray(bundle?.productIds) ? bundle.productIds : [];
  const included = ids
    .map((id) => products.find((product) => String(product.id) === String(id)))
    .filter(Boolean);
  const missing = ids.filter(
    (id) => !products.some((product) => String(product.id) === String(id))
  );
  const unpublished = included.filter((product) => product.status !== 'published');
  const currencies = new Set(included.map((product) => product.currency || 'XOF'));
  const subtotal = included.reduce((sum, product) => sum + (Number(product.price) || 0), 0);
  const discountPercent = clampDiscount(bundle?.discountPercent);
  const explicitPrice = toPositiveNumber(bundle?.price);
  const computedPrice = explicitPrice
    ? Math.round(explicitPrice)
    : Math.round(subtotal * (1 - discountPercent / 100));

  const complete = ids.length >= 2 && missing.length === 0 && unpublished.length === 0;
  const sameCurrency = currencies.size <= 1;
  const price = complete && sameCurrency ? Math.max(0, computedPrice) : 0;

  return {
    ok: Boolean(complete && sameCurrency && included.length >= 2 && price > 0),
    price,
    oldPrice: subtotal > price ? subtotal : null,
    currency: included[0]?.currency || bundle?.currency || 'XOF',
    discountPercent,
    missing,
    unpublished: unpublished.map((product) => product.id),
    included,
  };
}

export function toPublicBundle(bundle, pricing) {
  return {
    id: bundle.id,
    type: 'bundle',
    title: bundle.title,
    slug: bundle.slug,
    subtitle: bundle.subtitle,
    description: bundle.description,
    image: bundle.image,
    price: pricing.price,
    oldPrice: pricing.oldPrice,
    currency: pricing.currency,
    status: bundle.status,
    level: 'all',
    duration: '',
    modules: pricing.included.reduce(
      (sum, product) => sum + (Number(product.modules) || 0),
      0
    ) || null,
    format: '',
    highlights: [],
    faq: Array.isArray(bundle.faq) ? bundle.faq : [],
    productIds: bundle.productIds,
    includes: pricing.included.map((product) => ({
      id: product.id,
      title: product.title,
      slug: product.slug,
      image: product.image,
    })),
    featured: bundle.featured,
    order: bundle.order,
    comingSoon: false,
  };
}

export async function readBundles() {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', SHOP_BUNDLES_KEY)
    .maybeSingle();

  if (error) throw error;
  if (!data?.value) return [];

  try {
    const parsed = JSON.parse(data.value);
    return Array.isArray(parsed) ? normalizeBundles(parsed) : [];
  } catch {
    return [];
  }
}

export async function writeBundles(bundles) {
  const normalized = normalizeBundles(bundles);

  const { error } = await supabase
    .from('settings')
    .upsert({ key: SHOP_BUNDLES_KEY, value: JSON.stringify(normalized) }, { onConflict: 'key' });

  if (error) throw error;
  return normalized;
}

export function sortBundles(bundles = []) {
  return [...bundles].sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    return String(a.title).localeCompare(String(b.title));
  });
}
