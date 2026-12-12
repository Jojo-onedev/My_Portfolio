import { requireAdmin } from '../../../_adminAuth.js';
import {
  readReviews,
  removeReview,
  REVIEW_STATUSES,
  updateReviewStatus,
} from '../../../_reviews.js';
import { readProducts } from '../../../_shopData.js';
import { logAction } from '../../../_auditLog.js';

function readBody(body) {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body || '{}');
    } catch {
      return {};
    }
  }
  return body || {};
}

async function decorate(reviews) {
  const products = await readProducts().catch(() => []);
  const titles = new Map(products.map((product) => [String(product.id), product.title]));
  return reviews.map((review) => ({
    ...review,
    productTitle: titles.get(String(review.productId)) || '',
  }));
}

/** Admin review moderation: GET all, PATCH status, DELETE one. */
export default async function handler(req, res) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    if (req.method === 'GET') {
      const status = String(req.query?.status || '').trim();
      const reviews = await readReviews();
      const filtered = REVIEW_STATUSES.includes(status)
        ? reviews.filter((review) => review.status === status)
        : reviews;
      return res.status(200).json({ reviews: await decorate(filtered) });
    }

    if (req.method === 'PATCH' || req.method === 'POST') {
      const body = readBody(req.body);
      const id = String(body.id || '').trim();
      const status = String(body.status || '').trim();
      if (!id || !REVIEW_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'invalid_review_update' });
      }

      const review = await updateReviewStatus(id, status, admin.email || admin.id || 'admin');
      await logAction({
        actor: admin.email || admin.id || 'admin',
        action: 'reviews.update',
        target: id,
        details: status,
      });

      const reviews = await readReviews();
      return res.status(200).json({ success: true, review, reviews: await decorate(reviews) });
    }

    if (req.method === 'DELETE') {
      const id = String(req.query?.id || '').trim();
      if (!id) return res.status(400).json({ error: 'missing_id' });

      const reviews = await removeReview(id);
      await logAction({
        actor: admin.email || admin.id || 'admin',
        action: 'reviews.delete',
        target: id,
        details: '',
      });
      return res.status(200).json({ success: true, reviews: await decorate(reviews) });
    }

    res.setHeader('Allow', ['GET', 'PATCH', 'POST', 'DELETE']);
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('Admin reviews error:', error?.message || error);
    return res.status(error.status || 500).json({ error: error.code || error.message || 'Server error' });
  }
}
