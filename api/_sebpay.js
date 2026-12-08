import { createHmac, timingSafeEqual } from 'node:crypto';

const SEBPAY_API_BASE = 'https://newapi.sebpay.bj/api/v1';

export function getSebpayConfig() {
  const publicKey = process.env.SEBPAY_PUBLIC_KEY || '';
  const secretKey = process.env.SEBPAY_SECRET_KEY || '';
  return { publicKey, secretKey, configured: Boolean(publicKey && secretKey) };
}

export function getWebhookSecret() {
  return String(process.env.SEBPAY_WEBHOOK_SECRET || '').trim();
}

/**
 * Verify the `X-SebPay-Webhook-Signature` header.
 * Format: `t=<unix>,v1=<hex hmac>` (multiple v1 allowed for secret rotation).
 * The HMAC is SHA-256 of `${t}.${rawBody}` with the `whsec_…` secret.
 */
export function verifyWebhookSignature(rawBody, signatureHeader, secret = getWebhookSecret()) {
  if (!secret) return { ok: false, reason: 'missing_secret' };

  const header = String(signatureHeader || '').trim();
  if (!header) return { ok: false, reason: 'missing_signature' };

  let timestamp = '';
  const signatures = [];

  for (const part of header.split(',')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (key === 't') timestamp = value;
    else if (key === 'v1' && value) signatures.push(value);
  }

  if (!timestamp || !signatures.length) {
    return { ok: false, reason: 'malformed_signature' };
  }

  const timestampSeconds = Number(timestamp);
  if (!Number.isFinite(timestampSeconds)) {
    return { ok: false, reason: 'invalid_timestamp' };
  }

  if (Math.abs(Math.floor(Date.now() / 1000) - timestampSeconds) > 300) {
    return { ok: false, reason: 'timestamp_out_of_range' };
  }

  const expected = createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest();

  for (const signature of signatures) {
    let received;
    try {
      received = Buffer.from(signature, 'hex');
    } catch {
      continue;
    }
    if (received.length === expected.length && timingSafeEqual(received, expected)) {
      return { ok: true };
    }
  }

  return { ok: false, reason: 'signature_mismatch' };
}

export class SebpayError extends Error {
  constructor(message, status, code, payload) {
    super(message);
    this.name = 'SebpayError';
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

async function sebpayRequest(path, options = {}) {
  const { publicKey, secretKey } = getSebpayConfig();

  if (!publicKey || !secretKey) {
    throw new SebpayError('SebPay is not configured', 503, 'SEBPAY_NOT_CONFIGURED');
  }

  const response = await fetch(`${SEBPAY_API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Public-Key': publicKey,
      'X-Secret-Key': secretKey,
      ...(options.headers || {}),
    },
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    // Non-JSON response: keep payload null
  }

  if (!response.ok || payload?.success === false) {
    const code = payload?.error?.code || payload?.code || 'SEBPAY_ERROR';
    const message = payload?.error?.message || payload?.message || `SebPay request failed (${response.status})`;
    throw new SebpayError(message, response.status, code, payload);
  }

  return payload?.data ?? payload;
}

export function createCheckoutSession(payload) {
  return sebpayRequest('/checkout/sessions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function retrieveCheckoutSession(idOrReference) {
  return sebpayRequest(`/checkout/sessions/${encodeURIComponent(idOrReference)}`);
}
