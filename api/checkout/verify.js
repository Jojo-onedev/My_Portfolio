import { getSebpayConfig, retrieveCheckoutSession, SebpayError } from '../_sebpay.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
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

    return res.status(200).json({
      id: session.id,
      status: session.status,
      transactionStatus: session.transaction_status,
      amount: session.amount,
      currency: session.currency,
      description: session.description,
      externalReference: session.external_reference,
      metadata: session.metadata,
      expiresAt: session.expires_at,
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
