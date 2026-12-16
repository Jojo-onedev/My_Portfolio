import { bearerToken, requireAdmin } from '../../../_adminAuth.js';
import { enforceRateLimit } from '../../../_rateLimit.js';
import {
  listActiveSessions,
  revokeSessionById,
  sessionIdFromToken,
} from '../../../_adminSessions.js';
import { logSecurityEvent } from '../../../_securityLog.js';
import { logAction } from '../../../_auditLog.js';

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

function publicSessions(sessions, currentSessionId) {
  return sessions.map((session) => {
    const entry = {
      ...session,
      current: Boolean(session.sessionId) && session.sessionId === currentSessionId,
    };
    delete entry.userId;
    delete entry.sessionId;
    return entry;
  });
}

export default async function handler(req, res) {
  if (!['GET', 'DELETE'].includes(req.method)) {
    res.setHeader('Allow', ['GET', 'DELETE']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'admin:security:sessions',
      limit: 60,
      windowSeconds: 60,
    }))
  ) {
    return undefined;
  }

  const currentSessionId = sessionIdFromToken(bearerToken(req));

  if (req.method === 'GET') {
    try {
      const sessions = await listActiveSessions({ userId: admin.id });
      return res.status(200).json({
        sessions: publicSessions(sessions, currentSessionId),
        generatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Admin sessions read error:', error?.message || error);
      return res.status(500).json({ error: 'sessions_read_failed' });
    }
  }

  const body = readBody(req.body);
  const id = String(req.query?.id || body.id || '').trim();

  if (!id) {
    return res.status(400).json({ error: 'missing_session_id' });
  }

  try {
    const result = await revokeSessionById(id, { userId: admin.id });
    if (!result.ok) {
      if (result.reason === 'not_found') {
        return res.status(404).json({ error: 'session_not_found' });
      }
      if (result.reason === 'invalid_id') {
        return res.status(400).json({ error: 'invalid_session_id' });
      }
      return res.status(500).json({ error: 'session_revoke_failed' });
    }

    await logSecurityEvent({
      type: 'admin_session_revoked',
      outcome: 'success',
      req,
      email: admin.email || '',
      userId: admin.id,
      reason: 'manual',
      status: 200,
      details: `session=${id.slice(0, 8)}`,
    });

    await logAction({
      actor: admin.email || admin.id,
      action: 'security.session_revoke',
      target: id.slice(0, 8),
      details: 'Révocation manuelle d’une session administrateur',
    });

    const sessions = await listActiveSessions({ userId: admin.id });
    return res.status(200).json({
      ok: true,
      sessions: publicSessions(sessions, currentSessionId),
    });
  } catch (error) {
    console.error('Admin session revoke error:', error?.message || error);
    return res.status(500).json({ error: 'session_revoke_failed' });
  }
}
