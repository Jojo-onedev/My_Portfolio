import { supabase } from './_supabase.js';

/**
 * Purchase log used by the admin to spot paid orders whose access email was
 * never delivered (the success page is the only delivery trigger today).
 * Stored in the existing `settings` table as JSON under `shop_orders`.
 */
export const SHOP_ORDERS_KEY = 'shop_orders';

const MAX_ORDERS = 500;

const toText = (value) => (value == null ? '' : String(value).trim());

const DELIVERY_STATUSES = ['pending', 'sending', 'sent', 'failed'];
const PAYMENT_STATUSES = ['pending', 'approved', 'declined', 'cancelled', 'unknown'];
const MAX_LOG_ENTRIES = 20;

const toNumber = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);

function normalizeDeliveryLog(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      return {
        at: toText(entry.at) || new Date().toISOString(),
        status: toText(entry.status) || 'unknown',
        code: toText(entry.code),
        httpStatus: Number.isFinite(Number(entry.httpStatus)) ? Number(entry.httpStatus) : null,
        message: toText(entry.message),
      };
    })
    .filter(Boolean)
    .slice(-MAX_LOG_ENTRIES);
}

export function normalizeOrder(raw = {}) {
  const sessionId = toText(raw.sessionId);
  const deliveryStatus = DELIVERY_STATUSES.includes(raw.deliveryStatus)
    ? raw.deliveryStatus
    : 'pending';
  const paymentStatus = PAYMENT_STATUSES.includes(raw.paymentStatus)
    ? raw.paymentStatus
    : toText(raw.paymentStatus) || 'unknown';

  return {
    sessionId,
    reference: toText(raw.reference),
    buyerEmail: toText(raw.buyerEmail),
    buyerName: toText(raw.buyerName),
    productId: toText(raw.productId),
    productTitle: toText(raw.productTitle),
    productSlug: toText(raw.productSlug),
    amount: Number.isFinite(Number(raw.amount)) ? Number(raw.amount) : null,
    currency: toText(raw.currency) || 'XOF',
    lang: raw.lang === 'en' ? 'en' : 'fr',
    paymentStatus,
    deliveryStatus,
    deliveryError: toText(raw.deliveryError),
    deliveryAttempts: toNumber(raw.deliveryAttempts),
    deliveryLog: normalizeDeliveryLog(raw.deliveryLog),
    resendCount: toNumber(raw.resendCount),
    lastResendAt: toText(raw.lastResendAt),
    adminAlerted: Boolean(raw.adminAlerted),
    paymentApprovedAt: toText(raw.paymentApprovedAt),
    adminNote: toText(raw.adminNote),
    manualDelivery: Boolean(raw.manualDelivery),
    manualDeliveryAt: toText(raw.manualDeliveryAt),
    manualDeliveryBy: toText(raw.manualDeliveryBy),
    couponCode: toText(raw.couponCode),
    cartReminderSent: Boolean(raw.cartReminderSent),
    cartReminderAt: toText(raw.cartReminderAt),
    accessOpenedAt: toText(raw.accessOpenedAt),
    accessReminderSent: Boolean(raw.accessReminderSent),
    accessReminderAt: toText(raw.accessReminderAt),
    deliveredAt: toText(raw.deliveredAt),
    createdAt: toText(raw.createdAt) || new Date().toISOString(),
    updatedAt: toText(raw.updatedAt) || new Date().toISOString(),
  };
}

export function appendDeliveryLog(order, entry) {
  return normalizeDeliveryLog([...(order?.deliveryLog || []), entry]);
}

export async function readOrders() {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', SHOP_ORDERS_KEY)
    .maybeSingle();

  if (error) throw error;
  if (!data?.value) return [];

  try {
    const parsed = JSON.parse(data.value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((order) => normalizeOrder(order))
      .filter((order) => order.sessionId)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, MAX_ORDERS);
  } catch {
    return [];
  }
}

export async function writeOrders(orders) {
  const normalized = (Array.isArray(orders) ? orders : [])
    .map((order) => normalizeOrder(order))
    .filter((order) => order.sessionId)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, MAX_ORDERS);

  const { error } = await supabase
    .from('settings')
    .upsert({ key: SHOP_ORDERS_KEY, value: JSON.stringify(normalized) }, { onConflict: 'key' });

  if (error) throw error;

  return normalized;
}

/**
 * Merge a patch into the order matching `sessionId`, creating it if needed.
 * Returns the saved order (or null when it could not be persisted).
 */
export async function recordOrder(patch = {}) {
  const sessionId = toText(patch.sessionId);
  if (!sessionId) return null;

  try {
    const orders = await readOrders();
    const index = orders.findIndex((order) => order.sessionId === sessionId);
    const existing = index >= 0 ? orders[index] : null;
    const now = new Date().toISOString();

    const merged = normalizeOrder({
      ...(existing || {}),
      ...patch,
      sessionId,
      createdAt: existing?.createdAt || patch.createdAt || now,
      updatedAt: now,
    });

    const next = index >= 0 ? orders.slice() : [merged, ...orders];
    if (index >= 0) next[index] = merged;

    await writeOrders(next);
    return merged;
  } catch (error) {
    // Tracking is best-effort: never block a payment or a delivery.
    console.error('Shop order tracking error:', error?.message || error);
    return null;
  }
}

export async function findOrder(sessionId) {
  const id = toText(sessionId);
  if (!id) return null;
  const orders = await readOrders();
  return orders.find((order) => order.sessionId === id) || null;
}
