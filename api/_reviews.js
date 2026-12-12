import { randomUUID } from 'node:crypto';
import { supabase } from './_supabase.js';

/**
 * Verified buyer reviews for shop products.
 *
 * A review is only accepted when the SebPay checkout session is approved and
 * the product is part of that purchase (see `/api/shop/reviews`). Reviews are
 * stored in the existing `settings` table as JSON under `shop_reviews`, like
 * orders and waitlist entries, then moderated from the admin before being
 * published.
 */
export const SHOP_REVIEWS_KEY = 'shop_reviews';

const MAX_REVIEWS = 2000;
const MAX_COMMENT = 1500;
const MAX_AUTHOR = 80;
export const REVIEW_STATUSES = ['pending', 'approved', 'rejected'];

export class ReviewError extends Error {
  constructor(code, message, status = 400) {
    super(message || code);
    this.code = code;
    this.status = status;
  }
}

const toText = (value) => (value == null ? '' : String(value).trim());

const stripControl = (value) =>
  // eslint-disable-next-line no-control-regex -- strip invisible control characters from buyer input
  toText(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');

const clampRating = (value) => {
  const rating = Math.round(Number(value));
  return Number.isFinite(rating) && rating >= 1 && rating <= 5 ? rating : 0;
};

export function normalizeReview(raw = {}, index = 0) {
  const rating = clampRating(raw.rating);
  const status = REVIEW_STATUSES.includes(raw.status) ? raw.status : 'pending';

  return {
    id: toText(raw.id) || `review-${Date.now()}-${index}`,
    sessionId: toText(raw.sessionId),
    productId: toText(raw.productId),
    rating,
    comment: stripControl(raw.comment).slice(0, MAX_COMMENT),
    author: stripControl(raw.author).slice(0, MAX_AUTHOR),
    lang: raw.lang === 'en' ? 'en' : 'fr',
    status,
    createdAt: toText(raw.createdAt) || new Date().toISOString(),
    moderatedAt: toText(raw.moderatedAt),
    moderatedBy: toText(raw.moderatedBy),
  };
}

export function isValidReviewRating(value) {
  return clampRating(value) > 0;
}

export function validateReviewInput({ rating, comment } = {}) {
  if (!isValidReviewRating(rating)) {
    return { ok: false, code: 'invalid_rating' };
  }
  if (toText(comment).length > MAX_COMMENT) {
    return { ok: false, code: 'comment_too_long' };
  }
  return { ok: true };
}

/** Only approved reviews are ever exposed publicly. */
export function publicReview(review) {
  return {
    id: review.id,
    productId: review.productId,
    rating: review.rating,
    comment: review.comment,
    author: review.author || '',
    lang: review.lang,
    createdAt: review.createdAt,
    verified: true,
  };
}

export function summarizeReviews(reviews = [], productId) {
  const approved = (Array.isArray(reviews) ? reviews : []).filter(
    (review) =>
      review &&
      review.status === 'approved' &&
      String(review.productId) === String(productId) &&
      review.rating >= 1 &&
      review.rating <= 5
  );

  if (approved.length === 0) return null;

  const total = approved.reduce((sum, review) => sum + review.rating, 0);
  return {
    average: Math.round((total / approved.length) * 10) / 10,
    count: approved.length,
  };
}

export function listPublicReviews(reviews = [], productId, limit = 50) {
  const max = Math.max(1, Math.min(Number(limit) || 50, 100));

  return (Array.isArray(reviews) ? reviews : [])
    .filter(
      (review) =>
        review &&
        review.status === 'approved' &&
        String(review.productId) === String(productId)
    )
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, max)
    .map(publicReview);
}

export async function readReviews() {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', SHOP_REVIEWS_KEY)
    .maybeSingle();

  if (error) throw error;
  if (!data?.value) return [];

  try {
    const parsed = JSON.parse(data.value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((review, index) => normalizeReview(review, index))
      .filter((review) => review.sessionId && review.productId)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, MAX_REVIEWS);
  } catch {
    return [];
  }
}

export async function writeReviews(reviews) {
  const normalized = (Array.isArray(reviews) ? reviews : [])
    .map((review, index) => normalizeReview(review, index))
    .filter((review) => review.sessionId && review.productId)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, MAX_REVIEWS);

  const { error } = await supabase
    .from('settings')
    .upsert({ key: SHOP_REVIEWS_KEY, value: JSON.stringify(normalized) }, { onConflict: 'key' });

  if (error) throw error;
  return normalized;
}

export function findSessionReview(reviews = [], sessionId, productId) {
  return (
    (Array.isArray(reviews) ? reviews : []).find(
      (review) =>
        String(review.sessionId) === String(sessionId) &&
        String(review.productId) === String(productId)
    ) || null
  );
}

/**
 * Persist a new review. Idempotent per (session, product): the same buyer
 * cannot leave several reviews for the same course.
 */
export async function addReview(raw = {}) {
  const validation = validateReviewInput(raw);
  if (!validation.ok) {
    throw new ReviewError(validation.code, 'Invalid review', 400);
  }

  const reviews = await readReviews();
  const sessionId = toText(raw.sessionId);
  const productId = toText(raw.productId);

  const existing = findSessionReview(reviews, sessionId, productId);
  // A rejected review can be submitted again; pending or approved ones cannot.
  if (existing && existing.status !== 'rejected') {
    return { review: existing, duplicate: true };
  }

  const review = normalizeReview({
    ...raw,
    id: existing?.id || randomUUID(),
    sessionId,
    productId,
    status: 'pending',
    author: toText(raw.author) || 'Acheteur vérifié',
    createdAt: new Date().toISOString(),
  });

  await writeReviews([
    review,
    ...reviews.filter((item) => item !== existing),
  ]);
  return { review, duplicate: false };
}

export async function updateReviewStatus(id, status, actor = 'admin') {
  const target = toText(id);
  if (!target) throw new ReviewError('missing_id', 'Missing review id', 400);
  if (!REVIEW_STATUSES.includes(status)) {
    throw new ReviewError('invalid_status', 'Invalid review status', 400);
  }

  const reviews = await readReviews();
  const index = reviews.findIndex((review) => String(review.id) === target);
  if (index < 0) throw new ReviewError('not_found', 'Review not found', 404);

  const updated = normalizeReview({
    ...reviews[index],
    status,
    moderatedAt: new Date().toISOString(),
    moderatedBy: toText(actor) || 'admin',
  });

  const next = reviews.slice();
  next[index] = updated;
  await writeReviews(next);
  return updated;
}

export async function removeReview(id) {
  const target = toText(id);
  const reviews = await readReviews();
  const next = reviews.filter((review) => String(review.id) !== target);
  return writeReviews(next);
}
