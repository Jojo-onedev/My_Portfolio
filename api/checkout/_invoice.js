import { getSebpayConfig, retrieveCheckoutSession, SebpayError } from '../_sebpay.js';
import { findOrder, recordOrder } from '../_shopOrders.js';
import { buildInvoiceData, buildInvoicePdf, formatInvoiceNumber } from '../_invoice.js';
import { enforceRateLimit } from '../_rateLimit.js';

function safeFilename(value) {
  return String(value || 'facture')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

/**
 * Download a PDF invoice/receipt for an approved SebPay checkout session.
 *
 * Access is gated by the checkout session id, which is only known to the buyer
 * (returned by SebPay after payment and kept in the success page URL). The
 * invoice number is generated once and persisted on the order so repeated
 * downloads always return the same document.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', ['GET', 'HEAD']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'checkout:invoice',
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

  const sessionId = String(req.query?.session_id || req.query?.sessionId || '').trim();
  if (!sessionId) {
    return res.status(400).json({ error: 'missing_session_id' });
  }

  try {
    const session = await retrieveCheckoutSession(sessionId);

    if (String(session?.transaction_status || '').toLowerCase() !== 'approved') {
      return res.status(403).json({
        error: 'payment_not_approved',
        message: "La facture est disponible uniquement après confirmation du paiement.",
      });
    }

    let order = null;
    try {
      order = await findOrder(sessionId);
    } catch (error) {
      console.error('Invoice order lookup error:', error?.message || error);
    }

    const issuedAt = order?.invoiceIssuedAt ? new Date(order.invoiceIssuedAt) : new Date();
    const invoiceNumber =
      order?.invoiceNumber || formatInvoiceNumber(session?.id || sessionId, issuedAt);

    // Persist the number and issue date on first download so the same invoice is
    // served every time (and so the admin can reference it).
    if (!order?.invoiceNumber || !order?.invoiceIssuedAt) {
      try {
        await recordOrder({
          sessionId,
          invoiceNumber,
          invoiceIssuedAt: issuedAt.toISOString(),
        });
        order = {
          ...(order || {}),
          invoiceNumber,
          invoiceIssuedAt: issuedAt.toISOString(),
        };
      } catch (error) {
        console.error('Invoice number persist error:', error?.message || error);
      }
    }

    const data = buildInvoiceData({ session, order, now: issuedAt });
    const pdf = buildInvoicePdf(data);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeFilename(`facture-${data.number}`)}.pdf"`
    );
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Content-Length', String(pdf.length));

    if (req.method === 'HEAD') {
      return res.status(200).end();
    }

    return res.status(200).send(pdf);
  } catch (error) {
    if (error instanceof SebpayError) {
      console.error('SebPay invoice error:', error.code, error.message);
      return res.status(error.status === 404 ? 404 : 502).json({
        error: error.code || 'sebpay_error',
        message: error.message,
      });
    }

    console.error('Invoice error:', error?.message || error);
    return res.status(500).json({
      error: 'invoice_failed',
      message: 'Impossible de générer la facture pour le moment.',
    });
  }
}
