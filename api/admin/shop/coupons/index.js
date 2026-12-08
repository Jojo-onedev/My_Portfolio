import { requireAdmin } from '../../../_adminAuth.js';
import { readCoupons, writeCoupons } from '../../../_coupons.js';
import { logAction } from '../../../_auditLog.js';

export default async function handler(req, res) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    if (req.method === 'GET') {
      return res.status(200).json({ coupons: await readCoupons() });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
      const items = Array.isArray(body.items) ? body.items : null;
      if (!items) return res.status(400).json({ error: 'Invalid items payload' });
      const saved = await writeCoupons(items);
      await logAction({ actor: admin.email || admin.id || 'admin', action: 'coupons.update', target: 'shop_coupons', details: `${saved.length} coupons` });
      return res.status(200).json({ success: true, coupons: saved });
    }
    if (req.method === 'DELETE') {
      const code = String(req.query?.code || '').trim().toUpperCase();
      if (!code) return res.status(400).json({ error: 'Missing code' });
      const coupons = (await readCoupons()).filter((c) => c.code !== code);
      await writeCoupons(coupons);
      return res.status(200).json({ success: true });
    }
    res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    return res.status(500).json({ error: 'coupons_failed', message: error?.message });
  }
}
