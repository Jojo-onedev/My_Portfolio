import { requireAdmin } from '../../_adminAuth.js';
import { enforceRateLimit } from '../../_rateLimit.js';
import { logSecurityEvent } from '../../_securityLog.js';
import { logAction } from '../../_auditLog.js';
import {
  PrivacyError,
  processPrivacyDeletion,
  processPrivacyExport,
  processPrivacyReject,
  publicPrivacyRequest,
  readPrivacyRequests,
} from '../../_privacyRequests.js';

function readBody(body) {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body || '{}');
    } catch {
      return {};
    }
  }
  return body || {};
}

/**
 * GET  /api/admin/privacy          -> list buyer data requests
 * POST /api/admin/privacy          -> { action: 'export' | 'delete' | 'reject', id }
 */
export default async function handler(req, res) {
  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'admin:privacy',
      limit: 60,
      windowSeconds: 60,
    }))
  ) {
    return undefined;
  }

  if (req.method === 'GET') {
    try {
      const requests = await readPrivacyRequests();
      return res.status(200).json({
        requests: requests.map(publicPrivacyRequest),
        counts: {
          pending: requests.filter((request) => request.status === 'pending').length,
          completed: requests.filter((request) => request.status === 'completed').length,
          rejected: requests.filter((request) => request.status === 'rejected').length,
        },
        generatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Admin privacy read error:', error?.message || error);
      return res.status(500).json({ error: 'privacy_read_failed' });
    }
  }

  const body = readBody(req.body);
  const action = String(body.action || '').trim();
  const id = String(body.id || '').trim();
  const actor = admin.email || admin.id || 'admin';

  if (!id) {
    return res.status(400).json({ error: 'missing_request_id' });
  }

  try {
    if (action === 'export') {
      const result = await processPrivacyExport({ id, actor });

      await logSecurityEvent({
        type: 'admin_privacy_exported',
        outcome: 'success',
        req,
        email: admin.email || '',
        userId: admin.id,
        reason: 'export',
        status: 200,
        details: `request=${id}`,
      });

      await logAction({
        actor,
        action: 'privacy.export',
        target: id,
        details: 'Export des données acheteur généré',
      });

      return res.status(200).json({ ok: true, ...result });
    }

    if (action === 'delete') {
      const result = await processPrivacyDeletion({ id, actor });

      await logSecurityEvent({
        type: 'admin_privacy_deleted',
        outcome: 'success',
        req,
        email: admin.email || '',
        userId: admin.id,
        reason: 'deletion',
        status: 200,
        details: `request=${id}; orders=${result.summary.ordersAnonymized}; subscribers=${result.summary.subscribersRemoved}; reviews=${result.summary.reviewsRemoved}`,
      });

      await logAction({
        actor,
        action: 'privacy.delete',
        target: id,
        details: `Données supprimées/anonymisées : ${result.summary.ordersAnonymized} commande(s), ${result.summary.subscribersRemoved} abonné(s), ${result.summary.reviewsRemoved} avis`,
      });

      return res.status(200).json({ ok: true, ...result });
    }

    if (action === 'reject') {
      const result = await processPrivacyReject({ id, actor, note: body.note });

      await logSecurityEvent({
        type: 'admin_privacy_rejected',
        outcome: 'success',
        req,
        email: admin.email || '',
        userId: admin.id,
        reason: 'rejected',
        status: 200,
        details: `request=${id}`,
      });

      await logAction({
        actor,
        action: 'privacy.reject',
        target: id,
        details: String(body.note || '').slice(0, 200) || 'Demande refusée',
      });

      return res.status(200).json({ ok: true, ...result });
    }

    return res.status(400).json({ error: 'unknown_action' });
  } catch (error) {
    if (error instanceof PrivacyError) {
      const messages = {
        request_not_found: 'Demande introuvable.',
        request_already_processed: 'Cette demande a déjà été traitée.',
        missing_request_id: 'Identifiant de demande manquant.',
      };
      return res.status(error.status || 400).json({
        error: error.code,
        message: messages[error.code] || 'Demande invalide.',
      });
    }

    console.error('Admin privacy action error:', error?.message || error);
    return res.status(500).json({ error: 'privacy_action_failed' });
  }
}
