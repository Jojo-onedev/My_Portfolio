import { supabase } from './_supabase.js';

/**
 * Pre-sale / waitlist signups for products that are not on sale yet.
 * Stored as JSON in `settings` under `shop_waitlist` (same pattern as orders).
 */
export const SHOP_WAITLIST_KEY = 'shop_waitlist';

const MAX_ENTRIES = 5000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const toText = (value) => (value == null ? '' : String(value).trim());

export function normalizeWaitlistEntry(raw = {}) {
  return {
    email: toText(raw.email).toLowerCase(),
    productId: toText(raw.productId),
    productTitle: toText(raw.productTitle),
    productSlug: toText(raw.productSlug),
    lang: raw.lang === 'en' ? 'en' : 'fr',
    source: toText(raw.source) || 'product_page',
    createdAt: toText(raw.createdAt) || new Date().toISOString(),
  };
}

export function isValidWaitlistEmail(value) {
  return EMAIL_RE.test(toText(value));
}

export async function readWaitlist() {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', SHOP_WAITLIST_KEY)
    .maybeSingle();

  if (error) throw error;
  if (!data?.value) return [];

  try {
    const parsed = JSON.parse(data.value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeWaitlistEntry)
      .filter((entry) => entry.email && entry.productId)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, MAX_ENTRIES);
  } catch {
    return [];
  }
}

export async function writeWaitlist(entries) {
  const normalized = (Array.isArray(entries) ? entries : [])
    .map(normalizeWaitlistEntry)
    .filter((entry) => entry.email && entry.productId)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, MAX_ENTRIES);

  const { error } = await supabase
    .from('settings')
    .upsert({ key: SHOP_WAITLIST_KEY, value: JSON.stringify(normalized) }, { onConflict: 'key' });

  if (error) throw error;
  return normalized;
}

/**
 * Add an email once per product. Returns the stored entry and whether it was
 * already registered, so the API can stay idempotent.
 */
export async function addWaitlistEntry(raw = {}) {
  const entry = normalizeWaitlistEntry(raw);
  if (!isValidWaitlistEmail(entry.email) || !entry.productId) {
    throw new Error('invalid_waitlist_entry');
  }

  const entries = await readWaitlist();
  const existing = entries.find(
    (item) => item.email === entry.email && item.productId === entry.productId
  );
  if (existing) return { entry: existing, alreadyRegistered: true };

  const next = [entry, ...entries];
  await writeWaitlist(next);
  return { entry, alreadyRegistered: false };
}

export async function removeWaitlistEntry({ email, productId } = {}) {
  const targetEmail = toText(email).toLowerCase();
  const targetProduct = toText(productId);
  const entries = await readWaitlist();
  const next = entries.filter(
    (entry) =>
      !(
        (!targetEmail || entry.email === targetEmail) &&
        (!targetProduct || entry.productId === targetProduct)
      )
  );
  return writeWaitlist(next);
}
