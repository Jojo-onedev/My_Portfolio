import { requireAdmin } from '../../_adminAuth.js';
import { readSubscribers, writeSubscribers } from '../../_newsletter.js';

function toCsv(entries) {
  const escape = (value) => `"${String(value == null ? '' : value).replace(/"/g, '""')}"`;
  const header = ['email', 'lang', 'status', 'source', 'createdAt', 'confirmedAt', 'unsubscribedAt'];
  const rows = entries.map((entry) => header.map((key) => escape(entry[key])).join(','));
  return [header.join(','), ...rows].join('\r\n');
}

export default async function handler(req, res) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    if (req.method === 'GET') {
      const entries = await readSubscribers();
      if (String(req.query?.format || '').toLowerCase() === 'csv') {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="newsletter-${new Date().toISOString().slice(0, 10)}.csv"`);
        return res.status(200).send(`\ufeff${toCsv(entries)}`);
      }
      const summary = {
        total: entries.length,
        active: entries.filter((e) => e.status === 'active').length,
        pending: entries.filter((e) => e.status === 'pending').length,
        unsubscribed: entries.filter((e) => e.status === 'unsubscribed').length,
      };
      return res.status(200).json({ entries, summary });
    }

    if (req.method === 'DELETE') {
      const email = String(req.query?.email || req.body?.email || '').trim().toLowerCase();
      const entries = await readSubscribers();
      const next = email ? entries.filter((e) => e.email !== email) : entries;
      if (email) await writeSubscribers(next);
      return res.status(200).json({ ok: true, removed: entries.length - next.length });
    }

    res.setHeader('Allow', ['GET', 'DELETE']);
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('Admin newsletter error:', error?.message || error);
    return res.status(500).json({ error: 'newsletter_admin_failed' });
  }
}
