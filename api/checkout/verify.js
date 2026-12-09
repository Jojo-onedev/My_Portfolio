import { readProducts } from '../_shopData.js';
import { getSebpayConfig, retrieveCheckoutSession, SebpayError } from '../_sebpay.js';
import { buildAccessUrl, isAccessRevoked } from '../_accessLinks.js';
import { enforceRateLimit } from '../_rateLimit.js';

/**
 * Only expose a per-buyer signed access URL once SebPay confirms the payment.
 * The raw access link is never returned by the public shop endpoint.
 */
async function getApprovedAccess(session) {
  if (session.transaction_status !== 'approved') return { accessLink: null, productTitle: null };

  const productId = session.metadata?.product_id;
  if (!productId) return { accessLink: null, productTitle: null };

  try {
    const products = await readProducts();
    const product = products.find((item) => String(item.id) === String(productId));
    if (!product?.accessLink) {
      return { accessLink: null, productTitle: product?.title || null };
    }

    if (String(session?.metadata?.product_id || '') !== String(product.id)) {
      return { accessLink: null, productTitle: product.title || null };
    }

    if (await isAccessRevoked(session.id)) {
      return { accessLink: null, productTitle: product.title || null };
    }

    const signed = buildAccessUrl({
      sessionId: session.id,
      productId: product.id,
    });

    return {
      // Never fall back to the raw link here: it must stay private.
      accessLink: signed || null,
      productTitle: product.title || null,
    };
  } catch (error) {
    console.error('Access link lookup error:', error?.message || error);
    return { accessLink: null, productTitle: null };
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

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

    return res.status(200).json({
      id: session.id,
      status: session.status,
      transactionStatus: session.transaction_status,
      amount: session.amount,
      currency: session.currency,
      description: session.description,
      externalReference: session.external_reference,
      metadata: session.metadata,
      buyerEmail: session.metadata?.buyer_email || null,
      buyerName: session.metadata?.buyer_name || null,
      expiresAt: session.expires_at,
      accessLink: access.accessLink,
      productTitle: access.productTitle,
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
