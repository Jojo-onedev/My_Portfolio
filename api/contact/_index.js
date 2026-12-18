import { clientIp, enforceRateLimit } from '../_rateLimit.js';
import { logSecurityEvent, sendTelegramMessage } from '../_securityLog.js';
import { buildContactNotificationEmail, getMailerooConfig, sendMail } from '../_email.js';
import {
  buildContactTelegramText,
  normalizeContactPayload,
  validateContactPayload,
  verifyTurnstileToken,
} from '../_contact.js';
import { SITE } from '../../src/seo/siteConfig.js';

const CONTACT_ERROR_MESSAGES = {
  name: {
    fr: 'Merci d’indiquer votre nom.',
    en: 'Please enter your name.',
  },
  email: {
    fr: 'Adresse e-mail invalide.',
    en: 'Invalid email address.',
  },
  projectType: {
    fr: 'Merci de choisir un type de projet valide.',
    en: 'Please choose a valid project type.',
  },
  budget: {
    fr: 'Le budget est trop long.',
    en: 'The budget is too long.',
  },
  message: {
    fr: 'Votre message doit contenir entre 10 et 5000 caractères.',
    en: 'Your message must be between 10 and 5000 characters.',
  },
};

function readBody(body) {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body || '{}');
    } catch {
      return {};
    }
  }
  return body && typeof body === 'object' ? body : {};
}

function firstErrorMessage(errors, english) {
  const key = Object.keys(errors)[0];
  const entry = CONTACT_ERROR_MESSAGES[key];
  if (!entry) {
    return english
      ? 'Please check the form fields.'
      : 'Merci de vérifier les champs du formulaire.';
  }
  return entry[english ? 'en' : 'fr'];
}

function adminRecipient() {
  return String(
    process.env.ADMIN_ALERT_EMAIL ||
      process.env.MAILEROO_REPLY_TO ||
      process.env.CONTACT_EMAIL ||
      SITE.email ||
      ''
  ).trim();
}

/**
 * Public contact endpoint.
 * GET returns the optional Turnstile site key (never the secret).
 * POST validates, rate limits, verifies Turnstile when configured, then
 * notifies the admin by e-mail and/or Telegram. Messages are not stored.
 */
export default async function handler(req, res) {
  if (req.method === 'GET') {
    return res.status(200).json({
      ok: true,
      turnstileSiteKey: String(process.env.TURNSTILE_SITE_KEY || '').trim(),
    });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'contact:submit',
      limit: 5,
      windowSeconds: 600,
    }))
  ) {
    return undefined;
  }

  const data = normalizeContactPayload(readBody(req.body));
  const english = data.lang === 'en';

  // Silently accept honeypot submissions so bots cannot tell they were caught.
  if (data.website) {
    return res.status(200).json({ ok: true });
  }

  const errors = validateContactPayload(data);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      error: 'validation_failed',
      fields: errors,
      message: firstErrorMessage(errors, english),
    });
  }

  const turnstileSecret = String(process.env.TURNSTILE_SECRET_KEY || '').trim();
  if (turnstileSecret) {
    const captchaOk = await verifyTurnstileToken({
      token: data.turnstileToken,
      secret: turnstileSecret,
      ip: clientIp(req),
    });
    if (!captchaOk) {
      await logSecurityEvent({
        type: 'contact_captcha_failed',
        outcome: 'fail',
        req,
        reason: 'turnstile_invalid',
        status: 400,
        throttleSeconds: 120,
      });
      return res.status(400).json({
        error: 'captcha_failed',
        message: english
          ? 'The anti-spam check failed. Please try again.'
          : 'La vérification anti-spam a échoué. Merci de réessayer.',
      });
    }
  }

  const recipient = adminRecipient();
  const mailConfig = getMailerooConfig();
  let emailDelivered = false;
  let telegramDelivered = false;

  const tasks = [];

  if (recipient && mailConfig.configured) {
    const country = String(req.headers?.['x-vercel-ip-country'] || '').toUpperCase();
    const mail = buildContactNotificationEmail({
      ...data,
      country,
      at: new Date().toISOString(),
    });
    tasks.push(
      sendMail({
        to: recipient,
        subject: mail.subject,
        html: mail.html,
        plain: mail.plain,
        replyTo: data.email,
        tags: ['contact-form'],
      })
        .then(() => {
          emailDelivered = true;
        })
        .catch((error) => {
          console.error('Contact notification email failed:', error?.message || error);
        })
    );
  }

  tasks.push(
    sendTelegramMessage(buildContactTelegramText(data)).then((sent) => {
      telegramDelivered = Boolean(sent);
    })
  );

  await Promise.allSettled(tasks);

  if (!emailDelivered && !telegramDelivered) {
    console.error('Contact form: no notification channel available or all failed');
    return res.status(503).json({
      error: 'delivery_unavailable',
      message: english
        ? 'The message could not be sent right now. Please try again or contact me on WhatsApp.'
        : 'Le message n’a pas pu être envoyé pour le moment. Réessayez ou contactez-moi sur WhatsApp.',
    });
  }

  await logSecurityEvent({
    type: 'contact_message_received',
    outcome: 'success',
    req,
    email: data.email,
    reason: data.projectType,
    status: 200,
    details: `email=${emailDelivered ? 'yes' : 'no'} telegram=${telegramDelivered ? 'yes' : 'no'}`,
  });

  return res.status(200).json({
    ok: true,
    message: english
      ? 'Thank you! Your message has been sent. I will get back to you shortly.'
      : 'Merci ! Votre message a bien été envoyé. Je vous réponds rapidement.',
  });
}
