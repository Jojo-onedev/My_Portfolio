import { requireAdmin } from '../../_adminAuth.js';
import { readAuditLog } from '../../_auditLog.js';

export default async function handler(req, res) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const entries = await readAuditLog();
    return res.status(200).json({ entries });
  } catch (error) {
    return res.status(500).json({ error: 'audit_failed', message: error?.message });
  }
}
