const SEBPAY_API_BASE = 'https://newapi.sebpay.bj/api/v1';

export function getSebpayConfig() {
  const publicKey = process.env.SEBPAY_PUBLIC_KEY || '';
  const secretKey = process.env.SEBPAY_SECRET_KEY || '';
  return { publicKey, secretKey, configured: Boolean(publicKey && secretKey) };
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
