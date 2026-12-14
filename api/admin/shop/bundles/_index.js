import { requireAdmin } from '../../../_adminAuth.js';
import { readBundles, writeBundles, computeBundlePricing } from '../../../_bundles.js';
import { readProducts } from '../../../_shopData.js';
import { logAction } from '../../../_auditLog.js';

/** Admin CRUD for packs: GET all, POST replaces the whole list, DELETE one. */
export default async function handler(req, res) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    if (req.method === 'GET') {
      const [bundles, products] = await Promise.all([readBundles(), readProducts()]);
      return res.status(200).json({
        bundles: bundles.map((bundle) => ({
          ...bundle,
          pricing: computeBundlePricing(bundle, products),
        })),
      });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
      const items = Array.isArray(body.items) ? body.items : null;
      if (!items) return res.status(400).json({ error: 'Invalid items payload' });

      const saved = await writeBundles(items);
      const products = await readProducts();
      await logAction({
        actor: admin.email || admin.id || 'admin',
        action: 'bundles.update',
        target: 'shop_bundles',
        details: `${saved.length} packs`,
      });

      return res.status(200).json({
        success: true,
        bundles: saved.map((bundle) => ({
          ...bundle,
          pricing: computeBundlePricing(bundle, products),
        })),
      });
    }

    if (req.method === 'DELETE') {
      const id = String(req.query?.id || '').trim();
      if (!id) return res.status(400).json({ error: 'Missing ID' });

      const next = (await readBundles()).filter((bundle) => String(bundle.id) !== id);
      const saved = await writeBundles(next);
      const products = await readProducts();
      await logAction({
        actor: admin.email || admin.id || 'admin',
        action: 'bundles.delete',
        target: 'shop_bundles',
        details: id,
      });

      return res.status(200).json({
        success: true,
        bundles: saved.map((bundle) => ({
          ...bundle,
          pricing: computeBundlePricing(bundle, products),
        })),
      });
    }

    res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('Admin bundles error:', error?.message || error);
    return res.status(500).json({ error: error?.message || 'Server error' });
  }
}
