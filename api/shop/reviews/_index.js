import { findCatalogItem } from '../../_catalog.js';
import {
  addReview,
  isValidReviewRating,
  listPublicReviews,
  readReviews,
  summarizeReviews,
  validateReviewInput,
} from '../../_reviews.js';
import { getSebpayConfig, retrieveCheckoutSession, SebpayError } from '../../_sebpay.js';
import { enforceRateLimit } from '../../_rateLimit.js';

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

/**
 * GET  /api/shop/reviews?productId=...  published reviews + rating summary
 * POST /api/shop/reviews                 verified review for an approved order
 */
export default async function handler(req, res) {
  if (req.method === 'GET') {
    if (
      !(await enforceRateLimit(req, res, {
        namespace: 'shop:reviews:read',
        limit: 120,
        windowSeconds: 600,
      }))
    ) {
      return undefined;
    }

    const productId = String(req.query?.productId || req.query?.id || '').trim();
    if (!productId) return res.status(400).json({ error: 'missing_product_id' });

    try {
      const reviews = await readReviews();
      return res.status(200).json({
        reviews: listPublicReviews(reviews, productId),
        summary: summarizeReviews(reviews, productId),
      });
    } catch (error) {
      console.error('Public reviews error:', error?.message || error);
      return res.status(500).json({ error: 'reviews_unavailable' });
    }
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'shop:reviews:write',
      limit: 10,
      windowSeconds: 600,
    }))
  ) {
    return undefined;
  }

  const { configured } = getSebpayConfig();
  if (!configured) {
    return res.status(503).json({
      error: 'sebpay_not_configured',
      message: "Le paiement SebPay n'est pas encore configuré.",
    });
  }

  const body = readBody(req.body);
  const sessionId = String(body.sessionId || '').trim();
  const productId = String(body.productId || '').trim();

  if (!sessionId || !productId) {
    return res.status(400).json({ error: 'missing_session_or_product' });
  }

  const validation = validateReviewInput(body);
  if (!validation.ok) {
    const message =
      validation.code === 'invalid_rating'
        ? 'Choisissez une note entre 1 et 5 étoiles.'
        : 'Votre commentaire est trop long (1500 caractères maximum).';
    return res.status(400).json({ error: validation.code, message });
  }

  try {
    const session = await retrieveCheckoutSession(sessionId);

    if (String(session?.transaction_status || '').toLowerCase() !== 'approved') {
      return res.status(403).json({
        error: 'payment_not_approved',
        message: "Un avis ne peut être déposé qu'après confirmation du paiement.",
      });
    }

    const purchasedId = session?.metadata?.product_id;
    const catalogItem = purchasedId
      ? await findCatalogItem(purchasedId, { sellableOnly: false })
      : null;

    if (!catalogItem || String(catalogItem.item.id) !== String(purchasedId)) {
      return res.status(404).json({ error: 'product_not_found' });
    }

    const includedIds = catalogItem.includedProducts.map((product) => String(product.id));
    if (!includedIds.includes(productId)) {
      return res.status(403).json({
        error: 'not_purchased',
        message: "Cet avis ne correspond pas à une formation achetée avec ce paiement.",
      });
    }

    if (!isValidReviewRating(body.rating)) {
      return res.status(400).json({ error: 'invalid_rating' });
    }

    const { review, duplicate } = await addReview({
      sessionId,
      productId,
      rating: body.rating,
      comment: body.comment,
      author: body.name || session?.metadata?.buyer_name || '',
      lang: body.lang,
    });

    return res.status(duplicate ? 200 : 201).json({
      success: true,
      duplicate,
      review: listPublicReviews([review], productId, 1)[0] || {
        id: review.id,
        productId: review.productId,
        rating: review.rating,
        comment: review.comment,
        author: review.author,
        lang: review.lang,
        createdAt: review.createdAt,
        verified: true,
      },
      status: review.status,
      message: duplicate
        ? 'Vous avez déjà laissé un avis sur cette formation.'
        : 'Merci ! Votre avis sera publié après validation.',
    });
  } catch (error) {
    if (error instanceof SebpayError) {
      console.error('SebPay review error:', error.code, error.message);
      return res.status(error.status === 404 ? 404 : 502).json({
        error: error.code || 'sebpay_error',
        message: error.message,
      });
    }

    console.error('Review error:', error?.message || error);
    return res.status(500).json({
      error: 'review_failed',
      message: "Impossible d'enregistrer l'avis pour le moment.",
    });
  }
}
