import { createHmac, randomUUID } from 'node:crypto';
import { supabase } from './_supabase.js';
import { readOrders, writeOrders } from './_shopOrders.js';
import { readSubscribers, writeSubscribers } from './_newsletter.js';
import { readReviews, writeReviews } from './_reviews.js';

/**
 * GDPR buyer data requests (export / deletion).
 *
 * Stored in `settings.shop_privacy_requests` (private `shop_*` key). Pending
 * requests keep the buyer email so the admin can match orders; once processed
 * the request is pseudonymised (email replaced by an HMAC) and kept only as
 * proof that the request was handled.
 */
export const PRIVACY_REQUESTS_KEY = 'shop_privacy_requests';

const MAX_REQUESTS = 500;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_MESSAGE = 1000;
const MAX_ORDER_REF = 120;

export const PRIVACY_REQUEST_TYPES = ['export', 'deletion'];
export const PRIVACY_REQUEST_STATUSES = ['pending', 'completed', 'rejected'];

const toText = (value) => (value == null ? '' : String(value).trim());
const nowIso = () => new Date().toISOString();

const stripControl = (value) =>
  // eslint-disable-next-line no-control-regex -- strip invisible control characters from buyer input
  toText(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

export class PrivacyError extends Error {
  constructor(code, message, status = 400) {
    super(message || code);
    this.code = code;
    this.status = status;
  }
}

function getHashSecret() {
  return String(
    process.env.PRIVACY_HASH_SECRET ||
      process.env.ADMIN_SECURITY_SECRET ||
      process.env.ACCESS_LINK_SECRET ||
      process.env.SEBPAY_WEBHOOK_SECRET ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      'portfolio-privacy'
  ).trim();
}

/** Pseudonymous identifier kept after a request has been processed. */
export function hashRequesterEmail(email) {
  const clean = toText(email).toLowerCase();
  if (!clean) return '';
  return createHmac('sha256', getHashSecret()).update(clean).digest('hex').slice(0, 32);
}

export function normalizePrivacyRequest(raw = {}) {
  const type = PRIVACY_REQUEST_TYPES.includes(raw.type) ? raw.type : 'export';
  const status = PRIVACY_REQUEST_STATUSES.includes(raw.status) ? raw.status : 'pending';
  const createdAt = toText(raw.createdAt) || nowIso();

  return {
    id: toText(raw.id) || randomUUID(),
    email: toText(raw.email).toLowerCase(),
    emailHash: toText(raw.emailHash),
    type,
    orderRef: stripControl(raw.orderRef).slice(0, MAX_ORDER_REF),
    message: stripControl(raw.message).slice(0, MAX_MESSAGE),
    lang: raw.lang === 'en' ? 'en' : 'fr',
    status,
    resolutionAction: toText(raw.resolutionAction),
    resolutionNote: stripControl(raw.resolutionNote).slice(0, 300),
    createdAt,
    updatedAt: toText(raw.updatedAt) || createdAt,
    processedAt: toText(raw.processedAt),
    processedBy: toText(raw.processedBy).slice(0, 120),
  };
}

export function validatePrivacyRequestInput(body = {}) {
  const email = toText(body.email).toLowerCase();
  const type = toText(body.type).toLowerCase();

  if (!EMAIL_RE.test(email)) {
    return { ok: false, code: 'invalid_email' };
  }
  if (!PRIVACY_REQUEST_TYPES.includes(type)) {
    return { ok: false, code: 'invalid_type' };
  }

  const rawMessage = toText(body.message);
  if (rawMessage.length > MAX_MESSAGE) {
    return { ok: false, code: 'message_too_long' };
  }

  const rawOrderRef = toText(body.orderRef);
  if (rawOrderRef.length > MAX_ORDER_REF) {
    return { ok: false, code: 'order_ref_too_long' };
  }

  return {
    ok: true,
    value: {
      email,
      type,
      orderRef: stripControl(rawOrderRef),
      message: stripControl(rawMessage),
      lang: body.lang === 'en' ? 'en' : 'fr',
    },
  };
}

export async function readPrivacyRequests() {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', PRIVACY_REQUESTS_KEY)
    .maybeSingle();

  if (error) throw error;
  if (!data?.value) return [];

  try {
    const parsed = JSON.parse(data.value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry) => normalizePrivacyRequest(entry))
      .filter((entry) => entry.id)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, MAX_REQUESTS);
  } catch {
    return [];
  }
}

export async function writePrivacyRequests(requests) {
  const normalized = (Array.isArray(requests) ? requests : [])
    .map((entry) => normalizePrivacyRequest(entry))
    .filter((entry) => entry.id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, MAX_REQUESTS);

  const { error } = await supabase
    .from('settings')
    .upsert({ key: PRIVACY_REQUESTS_KEY, value: JSON.stringify(normalized) }, { onConflict: 'key' });

  if (error) throw error;
  return normalized;
}

/** Admin list: pending requests keep contact details; processed ones are pseudonymised. */
export function publicPrivacyRequest(request = {}) {
  const pending = request.status === 'pending';
  return {
    id: request.id,
    type: request.type,
    status: request.status,
    lang: request.lang,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
    processedAt: request.processedAt,
    processedBy: request.processedBy,
    resolutionAction: request.resolutionAction,
    resolutionNote: request.resolutionNote,
    email: pending ? request.email : '',
    emailHash: request.emailHash || '',
    orderRef: pending ? request.orderRef : '',
    message: pending ? request.message : '',
  };
}

export async function createPrivacyRequest(input = {}) {
  const validation = validatePrivacyRequestInput(input);
  if (!validation.ok) {
    throw new PrivacyError(validation.code, 'Invalid privacy request', 400);
  }

  const requests = await readPrivacyRequests();
  const { email, type, orderRef, message, lang } = validation.value;

  const duplicate = requests.find(
    (request) =>
      request.status === 'pending' &&
      request.email === email &&
      request.type === type &&
      Date.now() - Date.parse(request.createdAt || '') < 24 * 60 * 60 * 1000
  );

  if (duplicate) {
    return { request: duplicate, duplicate: true };
  }

  const now = nowIso();
  const request = normalizePrivacyRequest({
    id: randomUUID(),
    email,
    type,
    orderRef,
    message,
    lang,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  });

  await writePrivacyRequests([request, ...requests]);
  return { request, duplicate: false };
}

export async function collectBuyerData(email) {
  const clean = toText(email).toLowerCase();
  if (!clean) {
    return { generatedAt: nowIso(), subject: '', orders: [], newsletter: [], reviews: [] };
  }

  const [orders, subscribers, reviews] = await Promise.all([
    readOrders(),
    readSubscribers(),
    readReviews(),
  ]);

  const matchingOrders = orders.filter(
    (order) => toText(order.buyerEmail).toLowerCase() === clean
  );
  const sessionIds = new Set(matchingOrders.map((order) => order.sessionId));

  return {
    generatedAt: nowIso(),
    subject: clean,
    orders: matchingOrders.map((order) => ({
      sessionId: order.sessionId,
      reference: order.reference,
      buyerName: order.buyerName,
      buyerEmail: order.buyerEmail,
      productId: order.productId,
      productTitle: order.productTitle,
      productSlug: order.productSlug,
      productType: order.productType,
      bundleTitle: order.bundleTitle,
      amount: order.amount,
      subtotalAmount: order.subtotalAmount,
      discountAmount: order.discountAmount,
      currency: order.currency,
      lang: order.lang,
      paymentStatus: order.paymentStatus,
      paymentApprovedAt: order.paymentApprovedAt,
      termsVersion: order.termsVersion,
      termsAcceptedAt: order.termsAcceptedAt,
      deliveryStatus: order.deliveryStatus,
      deliveredAt: order.deliveredAt,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    })),
    newsletter: subscribers
      .filter((subscriber) => subscriber.email === clean)
      .map((subscriber) => ({
        id: subscriber.id,
        email: subscriber.email,
        lang: subscriber.lang,
        status: subscriber.status,
        source: subscriber.source,
        createdAt: subscriber.createdAt,
        confirmedAt: subscriber.confirmedAt,
        unsubscribedAt: subscriber.unsubscribedAt,
      })),
    reviews: reviews
      .filter((review) => sessionIds.has(review.sessionId))
      .map((review) => ({
        id: review.id,
        productId: review.productId,
        rating: review.rating,
        comment: review.comment,
        author: review.author,
        lang: review.lang,
        status: review.status,
        createdAt: review.createdAt,
      })),
  };
}

function finishRequest(request, { actor, status = 'completed', action, note = '' }) {
  const now = nowIso();
  return normalizePrivacyRequest({
    ...request,
    email: '',
    emailHash: request.emailHash || hashRequesterEmail(request.email),
    orderRef: '',
    message: '',
    status,
    resolutionAction: action,
    resolutionNote: note,
    processedAt: now,
    processedBy: toText(actor) || 'admin',
    updatedAt: now,
  });
}

export async function processPrivacyExport({ id, actor = 'admin' } = {}) {
  const target = toText(id);
  if (!target) throw new PrivacyError('missing_request_id', 'Missing request id', 400);

  const requests = await readPrivacyRequests();
  const index = requests.findIndex((request) => request.id === target);
  if (index < 0) throw new PrivacyError('request_not_found', 'Request not found', 404);

  const request = requests[index];
  if (!request.email) {
    throw new PrivacyError('request_already_processed', 'Request already processed', 400);
  }

  const data = await collectBuyerData(request.email);
  const completed = finishRequest(request, {
    actor,
    action: 'export',
    note: 'Export des données transmis à l’acheteur',
  });

  const next = requests.slice();
  next[index] = completed;
  await writePrivacyRequests(next);

  return {
    export: {
      generatedAt: data.generatedAt,
      request: {
        id: request.id,
        type: request.type,
        createdAt: request.createdAt,
        processedAt: completed.processedAt,
      },
      ...data,
    },
    request: publicPrivacyRequest(completed),
  };
}

export async function processPrivacyDeletion({ id, actor = 'admin' } = {}) {
  const target = toText(id);
  if (!target) throw new PrivacyError('missing_request_id', 'Missing request id', 400);

  const requests = await readPrivacyRequests();
  const index = requests.findIndex((request) => request.id === target);
  if (index < 0) throw new PrivacyError('request_not_found', 'Request not found', 404);

  const request = requests[index];
  const email = toText(request.email).toLowerCase();
  if (!email) {
    throw new PrivacyError('request_already_processed', 'Request already processed', 400);
  }

  const now = nowIso();

  // 1. Orders: keep accounting fields, remove buyer identity and free-text notes.
  const orders = await readOrders();
  const sessionIds = new Set(
    orders
      .filter((order) => toText(order.buyerEmail).toLowerCase() === email)
      .map((order) => order.sessionId)
  );

  let ordersAnonymized = 0;
  if (sessionIds.size > 0) {
    const updatedOrders = orders.map((order) => {
      if (!sessionIds.has(order.sessionId)) return order;
      ordersAnonymized += 1;
      return {
        ...order,
        buyerEmail: '',
        buyerName: '',
        adminNote: '',
        deliveryError: '',
        deliveryLog: (order.deliveryLog || []).map((entry) => ({ ...entry, message: '' })),
        updatedAt: now,
      };
    });
    await writeOrders(updatedOrders);
  }

  // 2. Newsletter: remove the subscriber row.
  const subscribers = await readSubscribers();
  const remainingSubscribers = subscribers.filter((subscriber) => subscriber.email !== email);
  const subscribersRemoved = subscribers.length - remainingSubscribers.length;
  if (subscribersRemoved > 0) {
    await writeSubscribers(remainingSubscribers);
  }

  // 3. Reviews attached to the deleted buyer's orders.
  const reviews = await readReviews();
  const remainingReviews = reviews.filter((review) => !sessionIds.has(review.sessionId));
  const reviewsRemoved = reviews.length - remainingReviews.length;
  if (reviewsRemoved > 0) {
    await writeReviews(remainingReviews);
  }

  const completed = finishRequest(request, {
    actor,
    action: 'deletion',
    note: 'Données de l’acheteur supprimées ou anonymisées',
  });

  const next = requests.slice();
  next[index] = completed;
  await writePrivacyRequests(next);

  return {
    summary: { ordersAnonymized, subscribersRemoved, reviewsRemoved },
    request: publicPrivacyRequest(completed),
  };
}

export async function processPrivacyReject({ id, actor = 'admin', note = '' } = {}) {
  const target = toText(id);
  if (!target) throw new PrivacyError('missing_request_id', 'Missing request id', 400);

  const requests = await readPrivacyRequests();
  const index = requests.findIndex((request) => request.id === target);
  if (index < 0) throw new PrivacyError('request_not_found', 'Request not found', 404);

  const rejected = finishRequest(requests[index], {
    actor,
    status: 'rejected',
    action: 'rejected',
    note: stripControl(note).slice(0, 300) || 'Demande refusée',
  });

  const next = requests.slice();
  next[index] = rejected;
  await writePrivacyRequests(next);

  return { request: publicPrivacyRequest(rejected) };
}
