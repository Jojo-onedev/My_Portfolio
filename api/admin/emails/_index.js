import { missingConfig, configError, hasServiceKey, writeKeyError, fail } from '../../_supabase.js';
import { requireAdmin } from '../../_adminAuth.js';
import {
  readEmailTemplates,
  writeEmailTemplates,
  normalizeEmailTemplates,
} from '../../_emailTemplates.js';
import { EMAIL_TEMPLATE_DEFS, getTemplateDef, interpolateTemplate } from '../../../src/data/emailTemplates.js';
import { sendMail, getMailerooConfig } from '../../_email.js';
import { enforceRateLimit } from '../../_rateLimit.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const SAMPLE_VARIABLES = {
  productTitle: 'Formation SEO pour PME',
  buyerName: 'Awa',
  amount: '25 000 FCFA',
  reference: 'SEB-2026-0001',
};

function buildPreviewHtml({ label, subject, intro, lang }) {
  const safeSubject = String(subject || '').replace(/[<>&]/g, '');
  const introHtml = String(intro || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r?\n/g, '<br />');

  return `<!doctype html>
<html lang="${lang}">
  <body style="margin:0;padding:24px;background:#f6f3f1;font-family:Arial,Helvetica,sans-serif;color:#19050a;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e8e1dd;border-radius:20px;padding:28px 32px;">
      <p style="margin:0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#871a1a;font-weight:bold;">Jonathan Bationo</p>
      <p style="margin:16px 0 0;font-size:12px;color:#8b7a7f;">Aperçu — ${label}</p>
      <h1 style="margin:8px 0 0;font-size:22px;line-height:1.25;">${safeSubject}</h1>
      ${introHtml ? `<p style="margin:14px 0 0;font-size:14px;line-height:1.7;color:#5c4a4f;">${introHtml}</p>` : ''}
      <p style="margin:20px 0 0;font-size:12px;color:#8b7a7f;">Le reste de l'e-mail (boutons, liens d'accès, reçu) reste généré automatiquement par l'application.</p>
    </div>
  </body>
</html>`;
}

export default async function handler(req, res) {
  if (missingConfig) return res.status(500).json(configError());
  if (!hasServiceKey) return res.status(500).json(writeKeyError());

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    if (req.method === 'GET') {
      const templates = await readEmailTemplates();
      const maileroo = getMailerooConfig();
      return res.status(200).json({
        definitions: EMAIL_TEMPLATE_DEFS,
        templates,
        sampleVariables: SAMPLE_VARIABLES,
        mailerooConfigured: maileroo.configured,
      });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};

    if (req.method === 'POST') {
      if (body.action === 'preview') {
        const def = getTemplateDef(body.id);
        if (!def) return res.status(400).json({ error: 'invalid_template' });
        const lang = body.lang === 'en' ? 'en' : 'fr';
        const entry = body.templates?.[body.id]?.[lang] || {};
        const fallback = def.defaults[lang];
        const subject = interpolateTemplate(entry.subject || fallback.subject, SAMPLE_VARIABLES);
        const intro = interpolateTemplate(entry.intro || fallback.intro, SAMPLE_VARIABLES);
        const html = buildPreviewHtml({ label: def.label, subject, intro, lang });
        return res.status(200).json({ subject, intro, html });
      }

      if (body.action === 'test') {
        const def = getTemplateDef(body.id);
        if (!def) return res.status(400).json({ error: 'invalid_template' });

        if (
          !(await enforceRateLimit(req, res, {
            namespace: 'admin:emails:test',
            key: admin.id || admin.email || 'admin',
            limit: 10,
            windowSeconds: 600,
          }))
        ) {
          return;
        }

        const to = String(body.to || '').trim();
        if (!EMAIL_RE.test(to)) {
          return res.status(400).json({ error: 'invalid_recipient' });
        }

        const lang = body.lang === 'en' ? 'en' : 'fr';
        const templates = await readEmailTemplates();
        const entry = body.templates?.[body.id]?.[lang] || templates?.[body.id]?.[lang] || {};
        const fallback = def.defaults[lang];
        const subjectRaw = entry.subject || fallback.subject;
        const introRaw = entry.intro || fallback.intro;
        const subject = `[TEST] ${interpolateTemplate(subjectRaw, SAMPLE_VARIABLES)}`;
        const intro = interpolateTemplate(introRaw, SAMPLE_VARIABLES);
        const html = buildPreviewHtml({ label: def.label, subject, intro, lang });
        const plain = [subject, '', intro, '', '(E-mail de test envoyé depuis l’admin.)'].join('\n');

        try {
          await sendMail({ to, subject, html, plain, tags: { type: 'admin_email_test', template: def.id } });
        } catch (error) {
          return res.status(502).json({ error: 'send_failed', message: error?.message || 'Envoi impossible' });
        }
        return res.status(200).json({ success: true, to, subject });
      }

      const saved = await writeEmailTemplates(body.templates || {});
      return res.status(200).json({ success: true, templates: saved });
    }

    if (req.method === 'PUT') {
      const normalized = normalizeEmailTemplates(body.templates || {});
      const saved = await writeEmailTemplates(normalized);
      return res.status(200).json({ success: true, templates: saved });
    }

    res.setHeader('Allow', ['GET', 'POST', 'PUT']);
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    fail(res, error, 'Admin emails error');
  }
}
