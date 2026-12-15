import { confirmSubscriber, buildNewsletterUrls, markWelcomeSent } from '../../_newsletter.js';
import { sendMail, getMailerooConfig } from '../../_email.js';
import { buildNewsletterWelcomeEmail } from '../../_newsletterEmails.js';

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function htmlPage({ title, message, ctaHref, ctaLabel, lang = 'fr' }) {
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
  <meta name="robots" content="noindex,nofollow" />
  <title>${escapeHtml(title)}</title></head>
  <body style="margin:0;background:#f6f3f1;font-family:Arial,sans-serif;color:#19050a;padding:24px;">
    <div style="max-width:560px;margin:40px auto;background:#fff;border:1px solid #e8e1dd;border-radius:20px;padding:32px;">
      <p style="margin:0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#871a1a;font-weight:bold;">Jonathan Bationo</p>
      <h1 style="margin:16px 0 0;font-size:24px;line-height:1.2;">${escapeHtml(title)}</h1>
      <p style="margin:14px 0 0;font-size:14px;line-height:1.7;color:#5c4a4f;">${escapeHtml(message)}</p>
      <p style="margin:24px 0 0;"><a href="${escapeHtml(ctaHref)}" style="display:inline-block;background:#871a1a;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold;">${escapeHtml(ctaLabel)}</a></p>
    </div>
  </body></html>`;
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const token = String(req.query?.token || req.body?.token || '').trim();
  if (!token) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(400).send(htmlPage({ title: 'Lien invalide', message: "Ce lien de confirmation est invalide.", ctaHref: 'https://bationojonathan.me/fr', ctaLabel: 'Retour au site' }));
  }

  const result = await confirmSubscriber(token);
  if (!result.ok) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(404).send(htmlPage({ title: 'Lien expiré ou invalide', message: "Ce lien de confirmation n'est plus valide. Vous pouvez vous réinscrire depuis le site.", ctaHref: 'https://bationojonathan.me/fr', ctaLabel: 'Retour au site' }));
  }

  const sub = result.subscriber;
  const lang = sub.lang === 'en' ? 'en' : 'fr';
  const home = `https://bationojonathan.me/${lang}`;

  // Send welcome + lead magnet once (best-effort).
  if (!sub.welcomeSentAt && getMailerooConfig().configured) {
    try {
      const unsubscribeUrl = buildNewsletterUrls({ token: sub.unsubscribeToken, action: 'unsubscribe' });
      const tpl = buildNewsletterWelcomeEmail({ lang, unsubscribeUrl });
      await sendMail({
        to: sub.email,
        subject: tpl.subject,
        html: tpl.html,
        plain: tpl.plain,
        tags: { type: 'newsletter_welcome' },
      });
      await markWelcomeSent(sub.email);
    } catch (error) {
      console.error('Newsletter welcome email failed:', error?.message || error);
    }
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).send(htmlPage({
    lang,
    title: lang === 'en' ? 'Subscription confirmed' : 'Inscription confirmée',
    message: lang === 'en'
      ? 'Thank you. You are subscribed to the monthly newsletter. Your SEO checklist was sent to your inbox.'
      : 'Merci. Votre inscription à la newsletter mensuelle est confirmée. La checklist SEO vous a été envoyée par e-mail.',
    ctaHref: home,
    ctaLabel: lang === 'en' ? 'Back to website' : 'Retour au site',
  }));
}
