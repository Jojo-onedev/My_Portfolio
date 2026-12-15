import { enforceRateLimit } from '../_rateLimit.js';
import { sendMail, getMailerooConfig } from '../_email.js';
import { upsertSubscriber, buildNewsletterUrls, isValidEmail } from '../_newsletter.js';
import { buildNewsletterConfirmEmail } from '../_newsletterEmails.js';

function readBody(body) {
  if (typeof body === 'string') {
    try { return JSON.parse(body || '{}'); } catch { return {}; }
  }
  return body || {};
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!(await enforceRateLimit(req, res, { namespace: 'newsletter:subscribe', limit: 8, windowSeconds: 600 }))) {
    return undefined;
  }

  const body = readBody(req.body);
  const email = String(body.email || '').trim().toLowerCase();
  const lang = body.lang === 'en' ? 'en' : 'fr';
  const source = String(body.source || 'footer').trim().slice(0, 60) || 'footer';

  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'invalid_email', message: lang === 'en' ? 'Please enter a valid email.' : 'Veuillez entrer un e-mail valide.' });
  }

  const mail = getMailerooConfig();
  if (!mail.configured) {
    return res.status(503).json({ error: 'newsletter_unavailable' });
  }

  try {
    const result = await upsertSubscriber({ email, lang, source });
    if (result.alreadyActive) {
      return res.status(200).json({ ok: true, status: 'active' });
    }

    const confirmUrl = buildNewsletterUrls({ token: result.subscriber.confirmToken, action: 'confirm' });
    if (!confirmUrl) {
      return res.status(503).json({ error: 'newsletter_unavailable' });
    }

    const tpl = buildNewsletterConfirmEmail({ lang: result.subscriber.lang, confirmUrl });
    await sendMail({
      to: result.subscriber.email,
      subject: tpl.subject,
      html: tpl.html,
      plain: tpl.plain,
      tags: { type: 'newsletter_confirm', source },
    });

    return res.status(200).json({ ok: true, status: 'pending' });
  } catch (error) {
    console.error('Newsletter subscribe error:', error?.message || error);
    return res.status(500).json({ error: 'newsletter_subscribe_failed' });
  }
}
