import { SITE } from '../src/seo/siteConfig.js';

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildNewsletterConfirmEmail({ lang = 'fr', confirmUrl = '' }) {
  const isEn = lang === 'en';
  const subject = isEn
    ? 'Confirm your subscription — Jonathan Bationo'
    : 'Confirmez votre inscription — Jonathan Bationo';
  const hello = isEn ? 'Hello,' : 'Bonjour,';
  const intro = isEn
    ? 'Please confirm that you want to receive my monthly newsletter (project behind-the-scenes, practical SEO and web tips for SMEs).'
    : 'Merci de confirmer votre inscription à ma newsletter mensuelle (coulisses de projets, conseils SEO et web concrets pour PME).';
  const cta = isEn ? 'Confirm my subscription' : 'Confirmer mon inscription';
  const ignore = isEn
    ? "If you didn't request this, you can ignore this email."
    : "Si vous n'êtes pas à l'origine de cette demande, ignorez simplement cet e-mail.";
  const safeUrl = escapeHtml(confirmUrl);
  const html = `<!doctype html><html><body style="margin:0;background:#f6f3f1;font-family:Arial,sans-serif;color:#19050a;padding:24px;">
    <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e8e1dd;border-radius:20px;padding:32px;">
      <p style="margin:0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#871a1a;font-weight:bold;">Jonathan Bationo</p>
      <h1 style="margin:16px 0 0;font-size:22px;">${hello}</h1>
      <p style="margin:14px 0 0;font-size:14px;line-height:1.7;color:#5c4a4f;">${intro}</p>
      <p style="margin:24px 0;"><a href="${safeUrl}" style="display:inline-block;background:#871a1a;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold;">${cta}</a></p>
      <p style="margin:0;font-size:12px;line-height:1.7;color:#8b7a7f;">${ignore}</p>
      <p style="margin:16px 0 0;font-size:12px;line-height:1.7;color:#8b7a7f;"><a href="https://bationojonathan.me" style="color:#871a1a;text-decoration:none;">bationojonathan.me</a></p>
    </div>
  </body></html>`;
  const plain = [hello, '', intro, '', confirmUrl, '', ignore, '', 'Jonathan Bationo', 'https://bationojonathan.me'].join('\n');
  return { subject, html, plain };
}

export function buildNewsletterWelcomeEmail({ lang = 'fr', unsubscribeUrl = '' }) {
  const isEn = lang === 'en';
  const subject = isEn
    ? 'Welcome - your SEO checklist for SMEs'
    : 'Bienvenue - votre checklist SEO pour PME';
  const hello = isEn ? 'Welcome,' : 'Bienvenue,';
  const intro = isEn
    ? "You're confirmed. Once a month, I'll share project behind-the-scenes and practical web/SEO tips for SMEs. No spam, unsubscribe anytime."
    : "Votre inscription est confirmée. Une fois par mois, je partage les coulisses de mes projets et des conseils web/SEO concrets pour PME. Pas de spam, désinscription en un clic.";
  const giftTitle = isEn ? 'Your lead magnet: 10-point SEO checklist' : 'Votre bonus : checklist SEO en 10 points';
  const items = isEn
    ? [
        'One clear offer per page (who, what, for whom).',
        'A unique title tag and meta description per page.',
        'One H1, clear H2 sections, readable content.',
        'Fast mobile loading (compressed images, no heavy scripts).',
        'Visible call-to-action (WhatsApp, form, quote).',
        'Real proof: projects, results, testimonials.',
        'Local/contact info easy to find.',
        'Indexable pages (no accidental noindex), clean sitemap.',
        'Internal links between services, projects, and contact.',
        'Track visits and conversions (analytics/events).',
      ]
    : [
        "Une offre claire par page (qui, quoi, pour qui).",
        'Un title et une meta description uniques par page.',
        'Un seul H1, des H2 clairs, un contenu lisible.',
        'Chargement mobile rapide (images compressées, scripts légers).',
        "Un appel à l'action visible (WhatsApp, formulaire, devis).",
        'Des preuves réelles : projets, résultats, témoignages.',
        'Infos locales/contact faciles à trouver.',
        'Pages indexables (pas de noindex accidentel), sitemap propre.',
        'Liens internes entre services, projets et contact.',
        'Mesure des visites et conversions (analytics/événements).',
      ];
  const contactEmail = SITE.email || 'bationojonathan5@gmail.com';
  const siteUrl = String(SITE.url || 'https://bationojonathan.me').replace(/\/+$/, '');
  const contactUrl = `${siteUrl}/${isEn ? 'en' : 'fr'}/#contact`;
  const outroHtml = isEn
    ? `Need help applying this to your website? <a href="mailto:${escapeHtml(contactEmail)}" style="color:#871a1a;">Email me</a> or <a href="${escapeHtml(contactUrl)}" style="color:#871a1a;">request a quote</a>.`
    : `Besoin d'aide pour appliquer ça à votre site ? <a href="mailto:${escapeHtml(contactEmail)}" style="color:#871a1a;">Écrivez-moi</a> ou <a href="${escapeHtml(contactUrl)}" style="color:#871a1a;">demandez un devis</a>.`;
  const outroPlain = isEn
    ? `Need help applying this to your website? Email me: ${contactEmail} or request a quote: ${contactUrl}`
    : `Besoin d'aide pour appliquer ça à votre site ? Écrivez-moi : ${contactEmail} ou demandez un devis : ${contactUrl}`;
  const unsub = isEn ? 'Unsubscribe' : 'Se désinscrire';
  const safeUnsub = escapeHtml(unsubscribeUrl);
  const list = items.map((it) => `<li style="margin:0 0 8px;">${escapeHtml(it)}</li>`).join('');
  const html = `<!doctype html><html><body style="margin:0;background:#f6f3f1;font-family:Arial,sans-serif;color:#19050a;padding:24px;">
    <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e8e1dd;border-radius:20px;padding:32px;">
      <p style="margin:0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#871a1a;font-weight:bold;">Jonathan Bationo</p>
      <h1 style="margin:16px 0 0;font-size:22px;">${hello}</h1>
      <p style="margin:14px 0 0;font-size:14px;line-height:1.7;color:#5c4a4f;">${intro}</p>
      <div style="margin:20px 0;padding:18px;background:#faf7f5;border:1px solid #e8e1dd;border-radius:14px;">
        <p style="margin:0 0 12px;font-size:15px;font-weight:bold;color:#19050a;">${giftTitle}</p>
        <ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.7;color:#5c4a4f;">${list}</ul>
      </div>
      <p style="margin:0;font-size:14px;line-height:1.7;color:#5c4a4f;">${outroHtml}</p>
      <p style="margin:20px 0 0;font-size:12px;line-height:1.7;color:#8b7a7f;">
        <a href="https://bationojonathan.me" style="color:#871a1a;text-decoration:none;">bationojonathan.me</a>
        ${safeUnsub ? ` · <a href="${safeUnsub}" style="color:#8b7a7f;">${unsub}</a>` : ''}
      </p>
    </div>
  </body></html>`;
  const plain = [hello, '', intro, '', giftTitle, ...items.map((it, i) => `${i + 1}. ${it}`), '', outroPlain, '', unsubscribeUrl ? `${unsub}: ${unsubscribeUrl}` : '', 'Jonathan Bationo'].filter(Boolean).join('\n');
  return { subject, html, plain };
}
