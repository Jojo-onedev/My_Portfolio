/**
 * Contact form helpers: payload normalisation, validation and Cloudflare
 * Turnstile verification. Kept separate from the HTTP handler so the rules are
 * unit-tested and shared with future channels (e.g. an admin inbox).
 */

export const CONTACT_PROJECT_TYPES = new Set([
  'site-vitrine',
  'e-commerce',
  'application-web',
  'refonte',
  'autre',
]);

export const CONTACT_LIMITS = {
  name: 120,
  email: 254,
  projectType: 120,
  budget: 120,
  message: 5000,
  website: 200,
  turnstileToken: 2048,
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const toText = (value) => (value == null ? '' : String(value).trim());

export function isValidContactEmail(value) {
  return EMAIL_RE.test(toText(value).toLowerCase());
}

export function normalizeContactPayload(raw = {}) {
  const source = raw && typeof raw === 'object' ? raw : {};
  return {
    name: toText(source.name).slice(0, CONTACT_LIMITS.name),
    email: toText(source.email).toLowerCase().slice(0, CONTACT_LIMITS.email),
    projectType: toText(source.projectType).slice(0, CONTACT_LIMITS.projectType),
    budget: toText(source.budget).slice(0, CONTACT_LIMITS.budget),
    message: toText(source.message).slice(0, CONTACT_LIMITS.message),
    lang: source.lang === 'en' ? 'en' : 'fr',
    // Honeypot: real visitors never fill this hidden field.
    website: toText(source.website).slice(0, CONTACT_LIMITS.website),
    turnstileToken: toText(source.turnstileToken).slice(0, CONTACT_LIMITS.turnstileToken),
  };
}

/** Returns a map of field -> error code. Empty object means valid. */
export function validateContactPayload(data = {}) {
  const errors = {};

  if (!data.name) errors.name = 'required';
  else if (data.name.length > CONTACT_LIMITS.name) errors.name = 'too_long';

  if (!data.email) errors.email = 'required';
  else if (!isValidContactEmail(data.email)) errors.email = 'invalid_email';

  if (!data.projectType) errors.projectType = 'required';
  else if (!CONTACT_PROJECT_TYPES.has(data.projectType)) errors.projectType = 'invalid_type';

  if (data.budget && data.budget.length > CONTACT_LIMITS.budget) errors.budget = 'too_long';

  if (!data.message) errors.message = 'required';
  else if (data.message.length < 10) errors.message = 'too_short';
  else if (data.message.length > CONTACT_LIMITS.message) errors.message = 'too_long';

  return errors;
}

export function buildContactTelegramText(data = {}) {
  const lines = [
    '📬 Nouvelle demande de projet — bationojonathan.me',
    '',
    `Nom : ${data.name || '—'}`,
    `E-mail : ${data.email || '—'}`,
    `Type de projet : ${data.projectType || '—'}`,
    `Budget : ${data.budget || 'Non précisé'}`,
    '',
    'Message :',
    data.message || '—',
  ];
  return lines.join('\n').slice(0, 3900);
}

/**
 * Verify a Cloudflare Turnstile token. Returns true when Turnstile is not
 * configured server-side, otherwise every submission must present a valid
 * token (fail closed on network errors to keep the form spam-free).
 */
export async function verifyTurnstileToken({ token, secret, ip = '' }) {
  const secretKey = toText(secret);
  if (!secretKey) return true;

  const responseToken = toText(token);
  if (!responseToken) return false;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const form = new URLSearchParams({
      secret: secretKey,
      response: responseToken,
      ...(ip && ip !== 'unknown' ? { remoteip: ip } : {}),
    });
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: controller.signal,
    });
    if (!response.ok) return false;
    const payload = await response.json().catch(() => null);
    return Boolean(payload?.success);
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
