import { requireAdmin } from '../../../_adminAuth.js';
import { readWaitlist, removeWaitlistEntry } from '../../../_waitlist.js';

function toCsv(entries) {
  const escape = (value) => `"${String(value == null ? '' : value).replace(/"/g, '""')}"`;
  const header = ['email', 'productTitle', 'productId', 'productSlug', 'lang', 'source', 'createdAt'];
  const rows = entries.map((entry) => header.map((key) => escape(entry[key])).join(','));
  return [header.join(','), ...rows].join('\r\n');
}

/** Admin waitlist: GET list (or CSV), DELETE one/all entries. */
export default async function handler(req, res) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    if (req.method === 'GET') {
      const entries = await readWaitlist();
      if (String(req.query?.format || '').toLowerCase() === 'csv') {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="liste-attente-${new Date().toISOString().slice(0, 10)}.csv"`
        );
        return res.status(200).send(`\ufeff${toCsv(entries)}`);
      }
      return res.status(200).json({ entries });
    }

    if (req.method === 'DELETE') {
      const email = String(req.query?.email || '').trim();
      const productId = String(req.query?.productId || '').trim();
      if (!email && !productId) {
        return res.status(400).json({ error: 'Missing email or productId' });
      }
      const entries = await removeWaitlistEntry({ email, productId });
      return res.status(200).json({ success: true, entries });
    }

    res.setHeader('Allow', ['GET', 'DELETE']);
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('Admin waitlist error:', error?.message || error);
    return res.status(500).json({ error: error?.message || 'Server error' });
  }
}
