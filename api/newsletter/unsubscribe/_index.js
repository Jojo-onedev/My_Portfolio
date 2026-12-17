import { unsubscribeSubscriber } from '../../_newsletter.js';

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
  const lang = String(req.query?.lang || '').toLowerCase() === 'en' ? 'en' : 'fr';
  const home = `https://bationojonathan.me/${lang}`;

  if (!token) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(400).send(htmlPage({ lang, title: lang === 'en' ? 'Invalid link' : 'Lien invalide', message: lang === 'en' ? 'This unsubscribe link is invalid.' : "Ce lien de désinscription est invalide.", ctaHref: home, ctaLabel: lang === 'en' ? 'Back to website' : 'Retour au site' }));
  }

  const result = await unsubscribeSubscriber(token);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (!result.ok) {
    const expired = result.reason === 'expired_token';
    return res.status(404).send(htmlPage({
      lang,
      title: expired
        ? lang === 'en' ? 'Link expired' : 'Lien expiré'
        : lang === 'en' ? 'Link not found' : 'Lien introuvable',
      message: expired
        ? lang === 'en'
          ? 'This unsubscribe link has expired. Contact us through the website to unsubscribe.'
          : 'Ce lien de désinscription a expiré. Contactez-moi depuis le site pour être désinscrit.'
        : lang === 'en'
          ? 'This unsubscribe link is invalid or has already been used.'
          : "Ce lien est invalide ou a déjà été utilisé.",
      ctaHref: home,
      ctaLabel: lang === 'en' ? 'Back to website' : 'Retour au site',
    }));
  }

  const finalLang = result.subscriber?.lang === 'en' ? 'en' : lang;
  const finalHome = `https://bationojonathan.me/${finalLang}`;
  return res.status(200).send(htmlPage({
    lang: finalLang,
    title: finalLang === 'en' ? 'Unsubscribed' : 'Désinscription confirmée',
    message: finalLang === 'en'
      ? 'You have been unsubscribed. You will no longer receive the newsletter.'
      : "Vous êtes désinscrit. Vous ne recevrez plus la newsletter.",
    ctaHref: finalHome,
    ctaLabel: finalLang === 'en' ? 'Back to website' : 'Retour au site',
  }));
}
