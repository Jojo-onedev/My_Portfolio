import { resolveSessionCatalogItem } from '../_catalog.js';
import { getSebpayConfig, retrieveCheckoutSession, SebpayError } from '../_sebpay.js';
import { buildAccessUrl, isAccessRevoked } from '../_accessLinks.js';
import { findOrder, markCouponUsed } from '../_shopOrders.js';
import { readReviews } from '../_reviews.js';
import { enforceRateLimit } from '../_rateLimit.js';

/**
 * Only expose per-buyer signed access URLs once SebPay confirms the payment.
 * The raw access links are never returned by the public shop endpoint.
 */
async function getApprovedAccess(session) {
  const empty = {
    accessLink: null,
    accessLinks: [],
    productTitle: null,
    productSlug: null,
    productType: 'product',
    reviewProducts: [],
  };

  if (session.transaction_status !== 'approved') return empty;

  const productId = session.metadata?.product_id;
  if (!productId) return empty;

  try {
    const catalogItem = await resolveSessionCatalogItem(session.metadata || {}, {
      sellableOnly: false,
    });
    if (!catalogItem) return empty;

    if (String(session?.metadata?.product_id || '') !== String(catalogItem.item.id)) {
      return { ...empty, productTitle: catalogItem.title };
    }

    if (await isAccessRevoked(session.id)) {
      return { ...empty, productTitle: catalogItem.title };
    }

    const accessLinks = catalogItem.includedProducts
      .filter((product) => product.accessLink)
      .map((product) => ({
        productId: product.id,
        title: product.title,
        url: buildAccessUrl({ sessionId: session.id, productId: product.id }) || null,
      }))
      .filter((link) => link.url);

    return {
      // Never fall back to a raw link here: it must stay private.
      accessLink: accessLinks[0]?.url || null,
      accessLinks,
      productTitle: catalogItem.title,
      productSlug: catalogItem.item.slug || null,
      productType: catalogItem.type,
      reviewProducts: catalogItem.includedProducts.map((product) => ({
        id: product.id,
        title: product.title,
        slug: product.slug || null,
      })),
    };
  } catch (error) {
    console.error('Access link lookup error:', error?.message || error);
    return empty;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Buyer email, payment metadata and signed access links are per-buyer data.
  res.setHeader('Cache-Control', 'no-store');

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'checkout:verify',
      limit: 30,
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

  const sessionId = String(req.query?.session_id || '').trim();
  if (!sessionId) {
    return res.status(400).json({ error: 'missing_session_id' });
  }

  try {
    const session = await retrieveCheckoutSession(sessionId);
    const access = await getApprovedAccess(session);
    const approved = session.transaction_status === 'approved';

    let reviewedProductIds = [];
    if (approved) {
      try {
        const reviews = await readReviews();
        reviewedProductIds = reviews
          .filter(
            (review) =>
              String(review.sessionId) === String(sessionId) &&
              review.status !== 'rejected'
          )
          .map((review) => review.productId);
      } catch (error) {
        console.error('Review lookup error:', error?.message || error);
      }
    }

    if (approved) {
      try {
        const order = await findOrder(sessionId);
        await markCouponUsed({
          ...(order || {}),
          sessionId,
          couponCode: session.metadata?.coupon_code || order?.couponCode || '',
        });
      } catch (error) {
        console.error('Coupon usage increment error:', error?.message || error);
      }
    }

    return res.status(200).json({
      id: session.id,
      status: session.status,
      transactionStatus: session.transaction_status,
      amount: session.amount,
      subtotalAmount: Number(session.metadata?.subtotal_amount) || null,
      discountAmount: Number(session.metadata?.discount_amount) || 0,
      couponCode: session.metadata?.coupon_code || null,
      currency: session.currency,
      description: session.description,
      externalReference: session.external_reference,
      metadata: session.metadata,
      buyerEmail: session.metadata?.buyer_email || null,
      buyerName: session.metadata?.buyer_name || null,
      productTitle: access.productTitle,
      productSlug: access.productSlug,
      productType: access.productType,
      expiresAt: session.expires_at,
      accessLink: access.accessLink,
      accessLinks: access.accessLinks,
      reviewProducts: access.reviewProducts,
      reviewedProductIds,
      invoiceAvailable: approved,
      invoiceUrl: approved
        ? `/api/checkout/invoice?session_id=${encodeURIComponent(session.id)}`
        : null,
    });
  } catch (error) {
    if (error instanceof SebpayError) {
      console.error('SebPay verify error:', error.code, error.message);
      return res.status(error.status === 404 ? 404 : 502).json({
        error: error.code || 'sebpay_error',
        message: error.message,
      });
    }

    console.error('Verify error:', error?.message || error);
    return res.status(500).json({ error: 'verify_failed', message: 'Impossible de vérifier le paiement.' });
  }
}
