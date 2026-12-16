import { enforceRateLimit } from '../../_rateLimit.js';
import { logSecurityEvent } from '../../_securityLog.js';
import { logAction } from '../../_auditLog.js';
import {
  PrivacyError,
  createPrivacyRequest,
  publicPrivacyRequest,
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
 * POST /api/privacy/request
 * Public form used by buyers to request an export or deletion of their data.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'privacy:request',
      limit: 5,
      windowSeconds: 600,
    }))
  ) {
    return undefined;
  }

  const body = readBody(req.body);

  try {
    const { request, duplicate } = await createPrivacyRequest({
      email: body.email,
      type: body.type,
      orderRef: body.orderRef,
      message: body.message,
      lang: body.lang === 'en' ? 'en' : 'fr',
    });

    const english = request.lang === 'en';

    if (!duplicate) {
      await logSecurityEvent({
        type: 'privacy_request_received',
        outcome: 'success',
        req,
        email: request.email,
        reason: request.type,
        status: 201,
        details: `request=${request.id}`,
      });

      await logAction({
        actor: 'visiteur',
        action: 'privacy.request',
        target: request.id,
        details: `Demande ${request.type === 'deletion' ? 'de suppression' : 'd’export'} reçue`,
      });
    }

    return res.status(duplicate ? 200 : 201).json({
      ok: true,
      duplicate,
      request: {
        id: request.id,
        type: request.type,
        status: publicPrivacyRequest(request).status,
        createdAt: request.createdAt,
      },
      message: duplicate
        ? english
          ? 'A request is already pending for this email address. We will process it shortly.'
          : 'Une demande est déjà en attente pour cette adresse e-mail. Elle sera traitée prochainement.'
        : english
          ? 'Your request has been recorded. A reply will be sent to your email address.'
          : 'Votre demande a bien été enregistrée. Une réponse vous sera adressée par e-mail.',
    });
  } catch (error) {
    if (error instanceof PrivacyError) {
      const messages = {
        invalid_email: {
          fr: 'Adresse e-mail invalide.',
          en: 'Invalid email address.',
        },
        invalid_type: {
          fr: 'Type de demande invalide.',
          en: 'Invalid request type.',
        },
        message_too_long: {
          fr: 'Votre message est trop long (1000 caractères maximum).',
          en: 'Your message is too long (1000 characters maximum).',
        },
        order_ref_too_long: {
          fr: 'La référence de commande est trop longue.',
          en: 'Order reference is too long.',
        },
      };
      const entry = messages[error.code];
      const lang = body.lang === 'en' ? 'en' : 'fr';
      return res.status(error.status || 400).json({
        error: error.code,
        message: entry ? entry[lang] : 'Demande invalide.',
      });
    }

    console.error('Privacy request error:', error?.message || error);
    return res.status(500).json({
      error: 'privacy_request_failed',
      message: 'Impossible d’enregistrer la demande pour le moment.',
    });
  }
}
