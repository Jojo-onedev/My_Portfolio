import { requireAdmin } from '../../../_adminAuth.js';
import { readRevocations, setAccessRevoked } from '../../../_accessLinks.js';

function readBody(body) {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return body || {};
}

export default async function handler(req, res) {
  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    if (req.method === 'GET') {
      const revocations = await readRevocations();
      return res.status(200).json({ revocations });
    }

    const body = readBody(req.body);
    const sessionId = String(body.sessionId || '').trim();
    const revoke = body.revoke !== false;

    if (!sessionId) {
      return res.status(400).json({ error: 'missing_session_id' });
    }

    const entry = await setAccessRevoked(sessionId, revoke, {
      reason: String(body.reason || '').trim(),
    });

    return res.status(200).json({
      success: true,
      sessionId,
      revoked: revoke,
      entry,
    });
  } catch (error) {
    console.error('Admin access revocation error:', error?.message || error);
    return res.status(500).json({
      error: 'access_revocation_failed',
      message: "Impossible de mettre à jour l'accès.",
    });
  }
}
