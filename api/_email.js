import { formatPrice } from '../src/utils/currency.js';

const MAILEROO_API_URL = 'https://smtp.maileroo.com/api/v2/emails';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function getMailerooConfig() {
  const apiKey = String(process.env.MAILEROO_API_KEY || '').trim();
  const fromEmail = String(process.env.MAILEROO_FROM_EMAIL || '').trim();
  const fromName = String(process.env.MAILEROO_FROM_NAME || 'Jonathan Bationo').trim();
  const replyToRaw = String(process.env.MAILEROO_REPLY_TO || process.env.CONTACT_EMAIL || 'bationojonathan5@gmail.com').trim();
  const replyTo = EMAIL_RE.test(replyToRaw) ? replyToRaw : '';

  return {
    apiKey,
    fromEmail,
    fromName,
    replyTo,
    configured: Boolean(apiKey && EMAIL_RE.test(fromEmail)),
  };
}

export class MailerooError extends Error {
  constructor(message, status, code, payload) {
    super(message);
    this.name = 'MailerooError';
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

/** Escape user-provided values before injecting them in the HTML email. */
function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildAccessEmail({
  productTitle,
  accessLink,
  accessLinks = [],
  buyerName,
  amount,
  currency,
  reference,
  lang = 'fr',
}) {
  const isEnglish = lang === 'en';
  const title = String(productTitle || '').trim();
  const safeTitle = escapeHtml(title);
  const safeName = escapeHtml(String(buyerName || '').trim());
  const links = (Array.isArray(accessLinks) && accessLinks.length
    ? accessLinks
    : accessLink
      ? [{ url: accessLink, title: '' }]
      : []
  )
    .filter((link) => link && link.url)
    .map((link) => ({
      url: String(link.url),
      title: String(link.title || '').trim(),
      safeUrl: escapeHtml(link.url),
      safeTitle: escapeHtml(String(link.title || '').trim()),
    }));
  const price = amount ? formatPrice(amount, currency || 'XOF', lang) : '';
  const safePrice = escapeHtml(price);
  const safeReference = escapeHtml(reference || '');
  const hasMultipleLinks = links.length > 1;

  const subject = isEnglish ? `Your access to "${title}"` : `Vos accès à « ${title} »`;
  const hello = safeName
    ? (isEnglish ? `Hi ${safeName},` : `Bonjour ${safeName},`)
    : (isEnglish ? 'Hello,' : 'Bonjour,');
  const intro = isEnglish
    ? `Your payment${safePrice ? ` of ${safePrice}` : ''} has been confirmed. Here ${hasMultipleLinks ? 'are your accesses to the courses' : 'is your access to the course'}:`
    : `Votre paiement${safePrice ? ` de ${safePrice}` : ''} a bien été confirmé. Voici ${hasMultipleLinks ? 'vos accès aux formations' : 'votre accès à la formation'} :`;
  const buttonLabel = isEnglish ? 'Access the course' : 'Accéder à la formation';
  const fallback = isEnglish
    ? 'If a button does not work, copy and paste its link into your browser:'
    : 'Si un bouton ne fonctionne pas, copiez-collez son lien dans votre navigateur :';
  const keep = isEnglish
    ? 'Keep this email: it contains your personal access links.'
    : 'Conservez cet e-mail : il contient vos liens d’accès personnels.';
  const refLabel = isEnglish ? 'Reference' : 'Référence';
  const amountLabel = isEnglish ? 'Amount paid' : 'Montant réglé';

  const buttonsHtml = links
    .map(
      (link) => `
                <a href="${link.safeUrl}" style="display:${hasMultipleLinks ? 'block' : 'inline-block'};${hasMultipleLinks ? 'margin:0 0 10px;' : ''}background:#871a1a;color:#ffffff;text-decoration:none;font-size:12px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;padding:16px 24px;border-radius:999px;text-align:center;">${hasMultipleLinks && link.title ? escapeHtml(link.title) : buttonLabel}</a>`
    )
    .join('');

  const linksHtml = links
    .map(
      (link, index) => `
                <p style="margin:${index === 0 ? '0' : '12px'} 0 0;font-size:12px;line-height:1.7;color:#8b7a7f;">
                  ${hasMultipleLinks && link.title ? `<strong style="color:#19050a;">${link.safeTitle}</strong><br />` : ''}<a href="${link.safeUrl}" style="color:#871a1a;word-break:break-all;">${link.safeUrl}</a>
                </p>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="${isEnglish ? 'en' : 'fr'}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f6f3f1;font-family:Arial,Helvetica,sans-serif;color:#19050a;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f3f1;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e8e1dd;border-radius:20px;overflow:hidden;">
            <tr>
              <td style="padding:28px 32px 0;">
                <p style="margin:0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#871a1a;font-weight:bold;">Jonathan Bationo</p>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 32px 0;">
                <h1 style="margin:0;font-size:24px;line-height:1.2;color:#19050a;">${hello}</h1>
                <p style="margin:14px 0 0;font-size:14px;line-height:1.7;color:#5c4a4f;">${intro}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px 0;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#faf7f5;border:1px solid #e8e1dd;border-radius:14px;">
                  <tr>
                    <td style="padding:16px 18px;">
                      <p style="margin:0;font-size:15px;font-weight:bold;color:#19050a;">${safeTitle}</p>
                      ${safePrice ? `<p style="margin:6px 0 0;font-size:13px;color:#5c4a4f;">${escapeHtml(amountLabel)} : <strong>${safePrice}</strong></p>` : ''}
                      ${safeReference ? `<p style="margin:4px 0 0;font-size:12px;color:#8b7a7f;">${escapeHtml(refLabel)} : ${safeReference}</p>` : ''}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 32px 0;">
                ${buttonsHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:24px 32px 0;">
                <p style="margin:0;font-size:12px;line-height:1.7;color:#8b7a7f;">${fallback}</p>
                ${linksHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:24px 32px 32px;">
                <p style="margin:0;font-size:12px;line-height:1.7;color:#8b7a7f;">${keep}</p>
                <p style="margin:16px 0 0;font-size:12px;line-height:1.7;color:#8b7a7f;">Jonathan Bationo<br />
                  <a href="https://bationojonathan.me" style="color:#871a1a;text-decoration:none;">bationojonathan.me</a>
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const plain = [
    hello,
    '',
    isEnglish
      ? `Your payment${safePrice ? ` of ${safePrice}` : ''} has been confirmed.`
      : `Votre paiement${safePrice ? ` de ${safePrice}` : ''} a bien été confirmé.`,
    '',
    isEnglish ? `Course: ${title}` : `Formation : ${title}`,
    safePrice ? `${escapeHtml(amountLabel)}: ${safePrice}` : '',
    safeReference ? `${escapeHtml(refLabel)}: ${reference}` : '',
    '',
    ...links.flatMap((link) =>
      hasMultipleLinks && link.title ? [`${link.title}: ${link.url}`] : [link.url]
    ),
    '',
    keep,
    '',
    'Jonathan Bationo',
    'https://bationojonathan.me',
  ]
    .filter((line, index, lines) => line !== '' || lines[index - 1] !== '')
    .join('\n');

  return { subject, html, plain };
}

/** Build a simple payment receipt email. */
export function buildReceiptEmail({ productTitle, amount, currency, reference, buyerName, lang = 'fr' }) {
  const isEnglish = lang === 'en';
  const title = String(productTitle || '').trim();
  const price = amount ? formatPrice(amount, currency || 'XOF', lang) : '';
  const subject = isEnglish ? `Payment receipt — ${title}` : `Reçu de paiement — ${title}`;
  const hello = buyerName ? (isEnglish ? `Hi ${escapeHtml(buyerName)},` : `Bonjour ${escapeHtml(buyerName)},`) : (isEnglish ? 'Hello,' : 'Bonjour,');
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#19050a;padding:24px;">
    <h1 style="font-size:20px;">${hello}</h1>
    <p>Votre paiement${price ? ` de <strong>${escapeHtml(price)}</strong>` : ''} pour <strong>${escapeHtml(title)}</strong> a bien été reçu.</p>
    ${reference ? `<p>Référence : ${escapeHtml(reference)}</p>` : ''}
    <p>Merci pour votre confiance.<br/>Jonathan Bationo</p>
  </body></html>`;
  const plain = `${hello}\n\nPaiement reçu${price ? ` de ${price}` : ''} pour ${title}.\n${reference ? `Référence : ${reference}\n` : ''}\nJonathan Bationo`;
  return { subject, html, plain };
}

/** Build the confirmation email sent to a pre-sale / waitlist signup. */
export function buildWaitlistEmail({ productTitle, buyerName, lang = 'fr' }) {
  const isEnglish = lang === 'en';
  const title = String(productTitle || '').trim();
  const safeTitle = escapeHtml(title);
  const safeName = escapeHtml(String(buyerName || '').trim());
  const hello = safeName
    ? isEnglish
      ? `Hi ${safeName},`
      : `Bonjour ${safeName},`
    : isEnglish
      ? 'Hello,'
      : 'Bonjour,';

  const subject = isEnglish
    ? `You are on the waitlist — ${title}`
    : `Vous êtes sur la liste d'attente — ${title}`;

  const html = `<!doctype html><html><body style="margin:0;background:#f6f3f1;font-family:Arial,sans-serif;color:#19050a;padding:24px;">
    <div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e8e1dd;border-radius:20px;padding:32px;">
      <p style="margin:0;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#871a1a;font-weight:bold;">Jonathan Bationo</p>
      <h1 style="margin:16px 0 0;font-size:22px;">${hello}</h1>
      <p style="margin:14px 0 0;font-size:14px;line-height:1.7;color:#5c4a4f;">
        ${
          isEnglish
            ? `Thank you for your interest in <strong>${safeTitle}</strong>. You are on the waitlist: you will be the first to know when it opens.`
            : `Merci pour votre intérêt pour <strong>${safeTitle}</strong>. Vous êtes sur la liste d'attente : vous serez prévenu en priorité dès l'ouverture.`
        }
      </p>
      <p style="margin:16px 0 0;font-size:12px;line-height:1.7;color:#8b7a7f;">
        ${isEnglish ? 'No payment has been taken.' : 'Aucun paiement n’a été effectué.'}
      </p>
      <p style="margin:20px 0 0;font-size:12px;line-height:1.7;color:#8b7a7f;">Jonathan Bationo<br />
        <a href="https://bationojonathan.me" style="color:#871a1a;text-decoration:none;">bationojonathan.me</a>
      </p>
    </div>
  </body></html>`;

  const plain = [
    hello,
    '',
    isEnglish
      ? `Thank you for your interest in ${title}. You are on the waitlist.`
      : `Merci pour votre intérêt pour ${title}. Vous êtes sur la liste d'attente.`,
    isEnglish ? 'No payment has been taken.' : 'Aucun paiement n’a été effectué.',
    '',
    'Jonathan Bationo',
    'https://bationojonathan.me',
  ].join('\n');

  return { subject, html, plain };
}

/** Build an abandoned cart reminder email. */
export function buildAbandonedCartEmail({ productTitle, amount, currency, checkoutUrl, buyerName, lang = 'fr' }) {
  const isEnglish = lang === 'en';
  const title = String(productTitle || '').trim();
  const price = amount ? formatPrice(amount, currency || 'XOF', lang) : '';
  const subject = isEnglish ? `You left something behind — ${title}` : `Tu as laissé une formation en attente — ${title}`;
  const hello = buyerName ? (isEnglish ? `Hi ${escapeHtml(buyerName)},` : `Bonjour ${escapeHtml(buyerName)},`) : (isEnglish ? 'Hello,' : 'Bonjour,');
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#19050a;padding:24px;">
    <h1 style="font-size:20px;">${hello}</h1>
    <p>Tu as commencé l'inscription à <strong>${escapeHtml(title)}</strong>${price ? ` (${escapeHtml(price)})` : ''} mais le paiement n'a pas été finalisé.</p>
    ${checkoutUrl ? `<p><a href="${escapeHtml(checkoutUrl)}" style="display:inline-block;background:#871a1a;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold;">Finaliser mon inscription</a></p>` : ''}
    <p>Si tu as une question, réponds à cet e-mail.<br/>Jonathan Bationo</p>
  </body></html>`;
  const plain = `${hello}\n\nTu as laissé ${title} en attente.\n${checkoutUrl ? checkoutUrl + '\n' : ''}\nJonathan Bationo`;
  return { subject, html, plain };
}

/** Build a J+2 reminder for a buyer who never opened their access link. */
export function buildAccessReminderEmail({ productTitle, accessUrl, buyerName, lang = 'fr' }) {
  const isEnglish = lang === 'en';
  const title = String(productTitle || '').trim();
  const subject = isEnglish
    ? `Your access is waiting — ${title}`
    : `Votre accès vous attend — ${title}`;
  const hello = buyerName
    ? isEnglish
      ? `Hi ${escapeHtml(buyerName)},`
      : `Bonjour ${escapeHtml(buyerName)},`
    : isEnglish
      ? 'Hello,'
      : 'Bonjour,';
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#19050a;padding:24px;">
    <h1 style="font-size:20px;">${hello}</h1>
    <p>${isEnglish ? `You bought <strong>${escapeHtml(title)}</strong>, but you have not opened your access yet.` : `Vous avez acheté <strong>${escapeHtml(title)}</strong>, mais vous n'avez pas encore ouvert votre accès.`}</p>
    ${accessUrl ? `<p><a href="${escapeHtml(accessUrl)}" style="display:inline-block;background:#871a1a;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold;">${isEnglish ? 'Open my access' : 'Ouvrir mon accès'}</a></p>` : ''}
    <p>${isEnglish ? 'If you need help, just reply to this email.' : 'Si vous avez besoin d’aide, répondez simplement à cet e-mail.'}<br/>Jonathan Bationo</p>
  </body></html>`;
  const plain = `${hello}\n\n${isEnglish ? `You bought ${title} but have not opened your access yet.` : `Vous avez acheté ${title} mais n'avez pas encore ouvert votre accès.`}\n${accessUrl ? accessUrl + '\n' : ''}\nJonathan Bationo`;
  return { subject, html, plain };
}

/** Build the one-time code email used by the admin second factor. */
export function buildAdminOtpEmail({ code, minutes = 10, email = '', ip = '', at = '' }) {
  const safeCode = escapeHtml(String(code || ''));
  const safeEmail = escapeHtml(email);
  const safeIp = escapeHtml(ip);
  const safeAt = escapeHtml(at);

  const subject = `Code de connexion admin : ${String(code || '')}`;

  const html = `<!doctype html><html><body style="margin:0;background:#f4efec;font-family:Arial,sans-serif;color:#19050a;">
    <div style="max-width:480px;margin:0 auto;padding:32px 16px;">
      <div style="background:#ffffff;border:1px solid #e8e1dd;border-radius:18px;padding:32px;">
        <h1 style="margin:0 0 12px;font-size:20px;">Connexion à l'administration</h1>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#5c4a4f;">
          Voici votre code de validation. Il expire dans ${escapeHtml(String(minutes))} minutes et ne peut être utilisé qu'une fois.
        </p>
        <p style="margin:0 0 24px;font-size:34px;font-weight:bold;letter-spacing:10px;text-align:center;color:#871a1a;">${safeCode}</p>
        <p style="margin:0;font-size:12px;line-height:1.7;color:#8b7a7f;">
          Si vous n'êtes pas à l'origine de cette connexion, ignorez cet e-mail et changez votre mot de passe.
          ${safeEmail ? `<br />Compte : ${safeEmail}` : ''}
          ${safeIp ? `<br />IP : ${safeIp}` : ''}
          ${safeAt ? `<br />Date : ${safeAt}` : ''}
        </p>
        <p style="margin:20px 0 0;font-size:12px;color:#8b7a7f;">Jonathan Bationo<br />
          <a href="https://bationojonathan.me" style="color:#871a1a;text-decoration:none;">bationojonathan.me</a>
        </p>
      </div>
    </div>
  </body></html>`;

  const plain = [
    'Connexion à l’administration',
    '',
    `Votre code : ${code}`,
    `Il expire dans ${minutes} minutes.`,
    '',
    'Si vous n’êtes pas à l’origine de cette connexion, ignorez cet e-mail et changez votre mot de passe.',
    email ? `Compte : ${email}` : '',
    ip ? `IP : ${ip}` : '',
    at ? `Date : ${at}` : '',
    '',
    'Jonathan Bationo',
    'https://bationojonathan.me',
  ]
    .filter((line) => line !== '')
    .join('\n');

  return { subject, html, plain };
}

/** Build an alert email sent when the admin security monitor detects abuse. */
export function buildSecurityAlertEmail(entry = {}) {
  const type = escapeHtml(entry.type || 'security_event');
  const outcome = escapeHtml(entry.outcome || 'fail');
  const reason = escapeHtml(entry.reason || '');
  const ip = escapeHtml(entry.ip || '');
  const country = escapeHtml(entry.country || '');
  const city = escapeHtml(entry.city || '');
  const email = escapeHtml(entry.email || '');
  const path = escapeHtml(entry.path || '');
  const at = escapeHtml(entry.at || new Date().toISOString());
  const userAgent = escapeHtml(String(entry.userAgent || '').slice(0, 200));

  const subjectType = String(entry.type || 'événement')
    .replace(/[\r\n<>]/g, ' ')
    .slice(0, 80);
  const subjectIp = String(entry.ip || 'IP inconnue')
    .replace(/[\r\n<>]/g, '')
    .slice(0, 64);

  const subject = `Alerte sécurité : ${subjectType} (${subjectIp})`;

  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#19050a;padding:24px;">
    <h1 style="font-size:20px;margin:0 0 16px;">Alerte sécurité</h1>
    <p style="margin:0 0 16px;font-size:14px;">Un événement sensible a été détecté sur l'administration.</p>
    <table cellpadding="6" cellspacing="0" style="font-size:13px;border-collapse:collapse;">
      <tr><td style="color:#8b7a7f;">Type</td><td><strong>${type}</strong></td></tr>
      <tr><td style="color:#8b7a7f;">Résultat</td><td>${outcome}</td></tr>
      <tr><td style="color:#8b7a7f;">Raison</td><td>${reason || '—'}</td></tr>
      <tr><td style="color:#8b7a7f;">IP</td><td>${ip || '—'}</td></tr>
      <tr><td style="color:#8b7a7f;">Localisation</td><td>${[city, country].filter(Boolean).join(', ') || '—'}</td></tr>
      <tr><td style="color:#8b7a7f;">E-mail</td><td>${email || '—'}</td></tr>
      <tr><td style="color:#8b7a7f;">Route</td><td>${path || '—'}</td></tr>
      <tr><td style="color:#8b7a7f;">Date</td><td>${at}</td></tr>
      <tr><td style="color:#8b7a7f;">Navigateur</td><td>${userAgent || '—'}</td></tr>
    </table>
    <p style="margin:20px 0 0;font-size:12px;color:#8b7a7f;">Ouvrez Admin → Sécurité pour bloquer l'adresse IP ou consulter le journal.</p>
  </body></html>`;

  const plain = [
    'Alerte sécurité',
    `Type : ${entry.type || ''}`,
    `Résultat : ${entry.outcome || ''}`,
    `Raison : ${entry.reason || ''}`,
    `IP : ${entry.ip || ''}`,
    `Localisation : ${[entry.city, entry.country].filter(Boolean).join(', ')}`,
    `E-mail : ${entry.email || ''}`,
    `Route : ${entry.path || ''}`,
    `Date : ${entry.at || ''}`,
    '',
    'Ouvrez Admin → Sécurité pour agir.',
  ].join('\n');

  return { subject, html, plain };
}

export function buildContactNotificationEmail({
  name,
  email,
  projectType = '',
  budget = '',
  message,
  lang = 'fr',
  at = new Date().toISOString(),
  country = '',
}) {
  const isEnglish = lang === 'en';
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeType = escapeHtml(projectType || (isEnglish ? 'Not specified' : 'Non précisé'));
  const safeBudget = escapeHtml(budget || (isEnglish ? 'Not specified' : 'Non précisé'));
  const safeMessage = escapeHtml(message).replace(/\n/g, '<br />');
  const safeAt = escapeHtml(at);
  const safeCountry = escapeHtml(country || '');

  const subject = isEnglish
    ? `New project inquiry — ${name}`
    : `Nouvelle demande de projet — ${name}`;
  const plain = [
    isEnglish ? 'New contact form submission' : 'Nouvelle demande via le formulaire de contact',
    '',
    `${isEnglish ? 'Name' : 'Nom'} : ${name}`,
    `${isEnglish ? 'Email' : 'E-mail'} : ${email}`,
    `${isEnglish ? 'Project type' : 'Type de projet'} : ${projectType || (isEnglish ? 'Not specified' : 'Non précisé')}`,
    `${isEnglish ? 'Budget' : 'Budget'} : ${budget || (isEnglish ? 'Not specified' : 'Non précisé')}`,
    country ? `${isEnglish ? 'Country' : 'Pays'} : ${country}` : '',
    `${isEnglish ? 'Received at' : 'Reçu le'} : ${at}`,
    '',
    `${isEnglish ? 'Message' : 'Message'} :`,
    message,
  ]
    .filter((line) => line !== '')
    .join('\n');

  const row = (label, value) => `
                <tr>
                  <td style="padding:6px 0;font-size:12px;color:#8b7a7f;white-space:nowrap;vertical-align:top;">${escapeHtml(label)}</td>
                  <td style="padding:6px 0 6px 16px;font-size:13px;color:#19050a;">${value}</td>
                </tr>`;

  const html = `<!doctype html>
<html lang="${isEnglish ? 'en' : 'fr'}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f6f3f1;font-family:Arial,Helvetica,sans-serif;color:#19050a;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f3f1;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e8e1dd;border-radius:20px;overflow:hidden;">
            <tr>
              <td style="padding:28px 32px 0;">
                <p style="margin:0;font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:#871a1a;">${isEnglish ? 'Contact form' : 'Formulaire de contact'}</p>
                <h1 style="margin:10px 0 0;font-size:22px;line-height:1.3;color:#19050a;">${isEnglish ? 'New project inquiry' : 'Nouvelle demande de projet'}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px 0;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  ${row(isEnglish ? 'Name' : 'Nom', `<strong>${safeName}</strong>`)}
                  ${row(isEnglish ? 'Email' : 'E-mail', `<a href="mailto:${safeEmail}" style="color:#871a1a;">${safeEmail}</a>`)}
                  ${row(isEnglish ? 'Project type' : 'Type de projet', safeType)}
                  ${row(isEnglish ? 'Budget' : 'Budget', safeBudget)}
                  ${country ? row(isEnglish ? 'Country' : 'Pays', safeCountry) : ''}
                  ${row(isEnglish ? 'Received at' : 'Reçu le', safeAt)}
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px 32px;">
                <p style="margin:0 0 8px;font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:#8b7a7f;">${isEnglish ? 'Message' : 'Message'}</p>
                <div style="margin:0;padding:16px 18px;background:#f6f3f1;border-radius:14px;font-size:14px;line-height:1.6;color:#19050a;">${safeMessage}</div>
                <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#8b7a7f;">${isEnglish ? 'Reply directly to this email to answer the visitor.' : 'Répondez directement à cet e-mail pour répondre au visiteur.'}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, plain };
}

/** Send a transactional email through the Maileroo API. */
export async function sendMail({ to, toName, subject, html, plain, tags, replyTo: replyToOverride }) {
  const { apiKey, fromEmail, fromName, replyTo, configured } = getMailerooConfig();
  const overrideReplyTo = EMAIL_RE.test(String(replyToOverride || '').trim())
    ? String(replyToOverride).trim()
    : '';
  const effectiveReplyTo = overrideReplyTo || replyTo;

  if (!configured) {
    const reason = !apiKey
      ? "MAILEROO_API_KEY est manquant."
      : "MAILEROO_FROM_EMAIL doit être une adresse e-mail valide (ex. no-reply@ton-domaine.com).";
    throw new MailerooError(
      `Configuration Maileroo invalide : ${reason}`,
      503,
      'MAILEROO_NOT_CONFIGURED'
    );
  }

  const response = await fetch(MAILEROO_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from: { address: fromEmail, display_name: fromName },
      to: [{ address: to, ...(toName ? { display_name: toName } : {}) }],
      ...(effectiveReplyTo ? { reply_to: { address: effectiveReplyTo } } : {}),
      subject,
      html,
      plain,
      ...(tags ? { tags } : {}),
    }),
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // Non-JSON response: keep payload null
  }

  if (!response.ok || payload?.success === false) {
    const message =
      payload?.message || `Maileroo request failed (${response.status})`;
    throw new MailerooError(message, response.status, 'MAILEROO_ERROR', payload);
  }

  return payload?.data ?? payload;
}
