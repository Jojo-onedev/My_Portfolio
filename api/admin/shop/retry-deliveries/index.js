import { requireAdmin } from '../../../_adminAuth.js';
import { runDeliveryMaintenance } from '../../../_deliveryMaintenance.js';

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    const result = await runDeliveryMaintenance();
    return res.status(200).json({ ok: true, ...result });
  } catch (error) {
    console.error('Admin retry-deliveries error:', error?.message || error);
    return res.status(500).json({
      error: 'retry_failed',
      message: error?.message || 'Impossible de relancer les livraisons.',
    });
  }
}
