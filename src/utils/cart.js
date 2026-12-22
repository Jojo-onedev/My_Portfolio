export const CART_STORAGE_KEY = 'pf-cart';
export const MAX_CART_ITEMS = 20;

function toPrice(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(number) : 0;
}

/** Keep only the fields needed to display and re-checkout a cart line. */
export function normalizeCartItem(product = {}) {
  const id = String(product.id || product.slug || '').trim();
  if (!id) return null;
  const title = String(product.title || '').trim();
  if (!title) return null;
  return {
    id,
    slug: String(product.slug || '').trim(),
    title,
    price: toPrice(product.price),
    oldPrice: toPrice(product.oldPrice),
    currency: String(product.currency || 'XOF').trim() || 'XOF',
    image: String(product.image || '').trim(),
    type: product.type === 'bundle' ? 'bundle' : 'product',
  };
}

export function sanitizeCartItems(raw) {
  const list = Array.isArray(raw) ? raw : [];
  const seen = new Set();
  const items = [];
  for (const entry of list) {
    const item = normalizeCartItem(entry);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    items.push(item);
    if (items.length >= MAX_CART_ITEMS) break;
  }
  return items;
}

export function addCartItem(items = [], product = {}) {
  const item = normalizeCartItem(product);
  if (!item) return items;
  if (items.some((entry) => entry.id === item.id)) {
    // Refresh the stored snapshot (title, price, image) without duplicating.
    return items.map((entry) => (entry.id === item.id ? item : entry));
  }
  if (items.length >= MAX_CART_ITEMS) return items;
  return [...items, item];
}

export function removeCartItem(items = [], id = '') {
  const target = String(id || '');
  return items.filter((item) => item.id !== target);
}

export function cartCount(items = []) {
  return Array.isArray(items) ? items.length : 0;
}

export function cartTotal(items = []) {
  if (!Array.isArray(items)) return 0;
  return items.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
}

function getStorage(storage) {
  if (storage) return storage;
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

export function readStoredCart(storage) {
  try {
    const raw = getStorage(storage)?.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeCartItems(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function writeStoredCart(storage, items) {
  try {
    const target = getStorage(storage);
    if (!target) return false;
    const clean = sanitizeCartItems(items);
    if (clean.length === 0) {
      target.removeItem(CART_STORAGE_KEY);
    } else {
      target.setItem(CART_STORAGE_KEY, JSON.stringify(clean));
    }
    return true;
  } catch {
    return false;
  }
}
