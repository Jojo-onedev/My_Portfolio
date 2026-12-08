import { supabase } from './_supabase.js';

export const SHOP_COUPONS_KEY = 'shop_coupons';

const toText = (v) => (v == null ? '' : String(v).trim());
const toNumber = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export function normalizeCoupon(raw = {}) {
  const code = toText(raw.code).toUpperCase();
  const type = raw.type === 'fixed' ? 'fixed' : 'percent';
  const value = toNumber(raw.value);
  return {
    code,
    type,
    value,
    maxUses: toNumber(raw.maxUses) || 0,
    usedCount: toNumber(raw.usedCount),
    expiresAt: toText(raw.expiresAt),
    active: raw.active !== false,
    createdAt: toText(raw.createdAt) || new Date().toISOString(),
  };
}

export async function readCoupons() {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', SHOP_COUPONS_KEY)
    .maybeSingle();
  if (error) throw error;
  if (!data?.value) return [];
  try {
    const parsed = JSON.parse(data.value);
    return Array.isArray(parsed) ? parsed.map(normalizeCoupon) : [];
  } catch {
    return [];
  }
}

export async function writeCoupons(coupons) {
  const normalized = coupons.map(normalizeCoupon).filter((c) => c.code);
  const { error } = await supabase
    .from('settings')
    .upsert({ key: SHOP_COUPONS_KEY, value: JSON.stringify(normalized) }, { onConflict: 'key' });
  if (error) throw error;
  return normalized;
}

export function validateCoupon(coupon, { now = Date.now() } = {}) {
  if (!coupon || !coupon.active) return { ok: false, reason: 'inactive' };
  if (coupon.expiresAt) {
    const exp = Date.parse(coupon.expiresAt);
    if (Number.isFinite(exp) && exp < now) return { ok: false, reason: 'expired' };
  }
  if (coupon.maxUses > 0 && coupon.usedCount >= coupon.maxUses) return { ok: false, reason: 'exhausted' };
  if (coupon.value <= 0) return { ok: false, reason: 'invalid' };
  return { ok: true };
}

export function applyCoupon(coupon, price) {
  if (coupon.type === 'fixed') {
    return Math.max(0, Math.round(price - coupon.value));
  }
  const discounted = price * (1 - coupon.value / 100);
  return Math.max(0, Math.round(discounted));
}

export async function incrementCouponUsage(code) {
  const coupons = await readCoupons();
  const idx = coupons.findIndex((c) => c.code === String(code).toUpperCase());
  if (idx < 0) return null;
  coupons[idx].usedCount = (coupons[idx].usedCount || 0) + 1;
  await writeCoupons(coupons);
  return coupons[idx];
}
