import { readProducts } from '../_shopData.js';
import { verifyAccessToken, isAccessRevoked } from '../_accessLinks.js';
import { retrieveCheckoutSession } from '../_sebpay.js';
import { enforceRateLimit } from '../_rateLimit.js';
import { recordOrder } from '../_shopOrders.js';

function renderPage({ title, message, tone = 'error' }) {
  const accent = tone === 'error' ? '#871a1a' : '#15803d';
  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <title>${title}</title>
    <style>
      :root { color-scheme: light; }
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px;
        font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
        background: #f6f1ee; color: #19050a; }
      .card { width: 100%; max-width: 520px; background: #fff; border: 1px solid #e8e1dd;
        border-radius: 28px; padding: 40px; text-align: center;
        box-shadow: 0 24px 60px rgba(25, 5, 10, 0.08); }
      .dot { width: 56px; height: 56px; border-radius: 50%; margin: 0 auto 20px;
        display: grid; place-items: center; background: ${accent}1a; color: ${accent};
        font-size: 26px; font-weight: 800; }
      h1 { margin: 0 0 12px; font-size: 22px; letter-spacing: -0.02em; }
      p { margin: 0; color: #5c4a4f; line-height: 1.6; font-size: 15px; }
      a { display: inline-block; margin-top: 24px; padding: 14px 22px; border-radius: 999px;
        background: #871a1a; color: #fff; text-decoration: none; font-size: 12px;
        font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; }
    </style>
  </head>
  <body>
    <main class="card">
      <div class="dot">!</div>
      <h1>${title}</h1>
      <p>${message}</p>
      <a href="/fr/boutique">Retour à la boutique</a>
    </main>
  </body>
</html>`;
}

function send(res, status, payload) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  return res.status(status).send(payload);
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'access:redirect',
      limit: 30,
      windowSeconds: 600,
    }))
  ) {
    return undefined;
  }

  const token = String(req.query?.token || '').trim();
  if (!token) {
    return send(
      res,
      400,
      renderPage({
        title: 'Lien manquant',
        message: "Ce lien d'accès est incomplet. Utilisez le lien reçu par e-mail.",
      })
    );
  }

  const check = verifyAccessToken(token);

  if (!check.ok) {
    const expired = check.reason === 'expired';
    return send(
      res,
      expired ? 410 : 403,
      renderPage({
        title: expired ? "Lien expiré" : 'Lien invalide',
        message: expired
          ? "Ce lien d'accès a expiré. Contactez-moi pour en obtenir un nouveau."
          : "Ce lien d'accès n'est pas valide. Vérifiez que vous avez copié l'adresse complète.",
      })
    );
  }

  const { sid, pid } = check.payload;

  try {
    if (await isAccessRevoked(sid)) {
      return send(
        res,
        410,
        renderPage({
          title: 'Accès révoqué',
          message:
            "Cet accès a été révoqué. Si vous pensez qu'il s'agit d'une erreur, contactez-moi.",
        })
      );
    }
  } catch (error) {
    console.error('Access revocation check error:', error?.message || error);
  }

  // Defense in depth: even with a valid signature, only redirect when the
  // original SebPay session is approved and matches the product in the token.
  let session;
  try {
    session = await retrieveCheckoutSession(sid);
  } catch (error) {
    console.error('Access link session lookup error:', error?.message || error);
    return send(
      res,
      503,
      renderPage({
        title: 'Vérification impossible',
        message:
          "Impossible de vérifier cet accès pour le moment. Réessayez dans quelques instants.",
      })
    );
  }

  if (String(session?.transaction_status || '').toLowerCase() !== 'approved') {
    return send(
      res,
      403,
      renderPage({
        title: 'Paiement non confirmé',
        message: "Ce paiement n'est pas confirmé. L'accès n'est pas disponible.",
      })
    );
  }

  const metadataProductId = String(session?.metadata?.product_id || '');
  const isBundle = session?.metadata?.product_type === 'bundle';
  const bundleProductIds = String(session?.metadata?.product_ids || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  const matchesProduct =
    metadataProductId === String(pid) || (isBundle && bundleProductIds.includes(String(pid)));

  if (!matchesProduct) {
    return send(
      res,
      403,
      renderPage({
        title: 'Lien invalide',
        message: "Ce lien d'accès ne correspond pas à cet achat.",
      })
    );
  }

  let product = null;
  try {
    const products = await readProducts();
    product = products.find((item) => String(item.id) === String(pid)) || null;
  } catch (error) {
    console.error('Access link product lookup error:', error?.message || error);
  }

  if (!product?.accessLink) {
    return send(
      res,
      404,
      renderPage({
        title: 'Accès indisponible',
        message:
          "L'accès à cette formation n'est pas disponible pour le moment. Contactez-moi pour être aidé.",
      })
    );
  }

  // The destination is always the server-side stored link, never user input.
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.status(302);
  res.setHeader('Location', product.accessLink);

  // Track the first open so the maintenance job can send a J+2 reminder only
  // to buyers who never clicked their access link.
  try {
    await recordOrder({
      sessionId: sid,
      accessOpenedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Access open tracking error:', error?.message || error);
  }

  return res.end();
}
