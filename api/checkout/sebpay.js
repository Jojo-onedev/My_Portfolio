import { randomUUID } from 'node:crypto';
import { readProducts } from '../_shopData.js';
import { createCheckoutSession, getSebpayConfig, SebpayError } from '../_sebpay.js';

function getOrigin(req) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');

  const protocol = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return `${protocol}://${host}`;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { configured } = getSebpayConfig();
  if (!configured) {
    return res.status(503).json({
      error: 'sebpay_not_configured',
      message: "Le paiement SebPay n'est pas encore configuré.",
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const productId = String(body.productId || '').trim();
    const lang = body.lang === 'en' ? 'en' : 'fr';

    if (!productId) {
      return res.status(400).json({ error: 'Missing productId' });
    }

    const products = await readProducts();
    const product = products.find(
      (item) => String(item.id) === productId || item.slug === productId
    );

    if (!product || product.status !== 'published') {
      return res.status(404).json({ error: 'Product not found' });
    }

    if (!Number.isFinite(product.price) || product.price <= 0) {
      return res.status(400).json({ error: 'Product has no price' });
    }

    const origin = getOrigin(req);
    const session = await createCheckoutSession({
      amount: Math.round(product.price),
      currency: product.currency || 'XOF',
      redirect_url: `${origin}/${lang}/boutique/succes`,
      cancel_url: `${origin}/${lang}/boutique`,
      description: product.title.slice(0, 255),
      external_reference: `course-${product.id}-${randomUUID()}`,
      metadata: {
        product_id: product.id,
        product_slug: product.slug,
      },
    });

    return res.status(200).json({
      checkoutUrl: session.checkout_url,
      sessionId: session.id,
      expiresAt: session.expires_at,
    });
  } catch (error) {
    if (error instanceof SebpayError) {
      console.error('SebPay checkout error:', error.code, error.message);
      return res.status(error.status >= 500 ? 502 : 400).json({
        error: error.code || 'sebpay_error',
        message: error.message,
      });
    }

    console.error('Checkout error:', error?.message || error);
    return res.status(500).json({ error: 'checkout_failed', message: 'Impossible de démarrer le paiement.' });
  }
}
