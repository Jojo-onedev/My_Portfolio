import { describe, it, expect } from 'vitest';
import {
  findSessionReview,
  isValidReviewRating,
  listPublicReviews,
  normalizeReview,
  publicReview,
  summarizeReviews,
  validateReviewInput,
} from './_reviews.js';

const REVIEWS = [
  {
    id: 'r1',
    sessionId: 's1',
    productId: 'p1',
    rating: 5,
    comment: 'Excellent',
    author: 'Awa',
    status: 'approved',
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'r2',
    sessionId: 's2',
    productId: 'p1',
    rating: 3,
    comment: 'Bien',
    author: 'Koffi',
    status: 'approved',
    createdAt: '2026-12-02T10:00:00.000Z',
  },
  {
    id: 'r3',
    sessionId: 's3',
    productId: 'p1',
    rating: 1,
    comment: 'Pas aimé',
    author: 'Ana',
    status: 'pending',
    createdAt: '2026-12-03T10:00:00.000Z',
  },
  {
    id: 'r4',
    sessionId: 's4',
    productId: 'p2',
    rating: 4,
    comment: 'Autre produit',
    author: 'Moussa',
    status: 'approved',
    createdAt: '2026-12-04T10:00:00.000Z',
  },
];

describe('review normalization', () => {
  it('keeps ratings in range and defaults to pending', () => {
    // Out-of-range ratings are invalid rather than clamped: they are dropped
    // from public summaries and rejected by `validateReviewInput`.
    expect(normalizeReview({ rating: 9 }).rating).toBe(0);
    expect(normalizeReview({ rating: -2 }).rating).toBe(0);
    expect(normalizeReview({ rating: 3.4 }).rating).toBe(3);
    expect(normalizeReview({ rating: 4 }).status).toBe('pending');
    expect(normalizeReview({ rating: 4, status: 'approved' }).status).toBe('approved');
    expect(normalizeReview({ rating: 4, status: 'nope' }).status).toBe('pending');
  });

  it('strips control characters and caps the comment', () => {
    const review = normalizeReview({
      rating: 5,
      comment: `Bon\u0000jour ${'x'.repeat(2000)}`,
    });
    expect(review.comment.startsWith('Bonjour')).toBe(true);
    expect(review.comment.length).toBe(1500);
  });

  it('validates ratings and comment length', () => {
    expect(isValidReviewRating(5)).toBe(true);
    expect(isValidReviewRating(0)).toBe(false);
    expect(isValidReviewRating('4')).toBe(true);
    expect(validateReviewInput({ rating: 0 })).toEqual({ ok: false, code: 'invalid_rating' });
    expect(validateReviewInput({ rating: 5, comment: 'x'.repeat(1501) })).toEqual({
      ok: false,
      code: 'comment_too_long',
    });
    expect(validateReviewInput({ rating: 5, comment: 'Super' })).toEqual({ ok: true });
  });
});

describe('public reviews', () => {
  it('only summarizes approved reviews for the requested product', () => {
    const summary = summarizeReviews(REVIEWS, 'p1');
    expect(summary).toEqual({ average: 4, count: 2 });
    expect(summarizeReviews(REVIEWS, 'missing')).toBeNull();
  });

  it('lists approved reviews newest first without private fields', () => {
    const reviews = listPublicReviews(REVIEWS, 'p1');
    expect(reviews.map((review) => review.id)).toEqual(['r2', 'r1']);
    expect(reviews[0].sessionId).toBeUndefined();
    expect(reviews[0].verified).toBe(true);
    expect(listPublicReviews(REVIEWS, 'p1', 1).length).toBe(1);
  });

  it('never exposes a raw review with private fields publicly', () => {
    expect(publicReview(REVIEWS[0]).sessionId).toBeUndefined();
    expect(publicReview(REVIEWS[0]).productId).toBe('p1');
  });

  it('finds a previous review for the same session and product', () => {
    expect(findSessionReview(REVIEWS, 's1', 'p1')?.id).toBe('r1');
    expect(findSessionReview(REVIEWS, 's1', 'p2')).toBeNull();
  });
});
