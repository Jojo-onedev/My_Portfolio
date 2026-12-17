import {
  supabase,
  missingConfig,
  configError,
  hasServiceKey,
  writeKeyError,
  fail,
} from '../_supabase.js';
import { enforceRateLimit } from '../_rateLimit.js';
import { isAdminAnalyticsPath } from '../_dashboardStats.js';

const MAX_PATH_LENGTH = 300;
const MAX_VISITOR_ID_LENGTH = 64;
const MAX_REFERRER_LENGTH = 500;
const MAX_USER_AGENT_LENGTH = 400;
const MAX_CITY_LENGTH = 120;
const VISITOR_ID_RE = /^[A-Za-z0-9._-]{1,64}$/;

const toText = (value) => (value == null ? '' : String(value).trim());

function decodeHeader(value) {
  if (!value) return '';
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function readBody(body) {
  if (typeof body === 'string') {
    try {
      const parsed = JSON.parse(body);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }
  return body && typeof body === 'object' ? body : {};
}

/** Convert a Vercel geo country code (`BF`) into a readable French name. */
export function countryNameFromCode(value) {
  const code = toText(value).toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return '';
  try {
    const display = new Intl.DisplayNames(['fr'], { type: 'region' });
    const name = display.of(code);
    return name && name !== code ? name : code;
  } catch {
    return code;
  }
}

function cleanPath(value) {
  const raw = toText(value);
  if (!raw || raw.length > MAX_PATH_LENGTH || !raw.startsWith('/')) return '';
  const withoutQuery = raw.split(/[?#]/)[0];
  const normalized = withoutQuery.replace(/\/+/g, '/') || '/';
  if (!normalized.startsWith('/') || normalized.startsWith('//')) return '';
  return normalized;
}

/**
 * Validate a visit payload and derive geolocation from trusted Vercel headers
 * instead of trusting client-supplied country/city.
 */
export function sanitizeVisitInput(body = {}, headers = {}) {
  const path = cleanPath(body?.path);
  if (!path) return { error: 'invalid_path' };
  if (isAdminAnalyticsPath(path)) return { ignored: true };

  const rawVisitorId = toText(body?.visitorId);
  const visitorId = VISITOR_ID_RE.test(rawVisitorId) ? rawVisitorId : '';
  const referrer = toText(body?.referrer).slice(0, MAX_REFERRER_LENGTH);
  const userAgent = toText(body?.userAgent).slice(0, MAX_USER_AGENT_LENGTH);

  const country = countryNameFromCode(headers['x-vercel-ip-country']);
  const city = decodeHeader(toText(headers['x-vercel-ip-city'])).slice(0, MAX_CITY_LENGTH);

  return {
    row: {
      page_path: path,
      visitor_id: visitorId || null,
      user_agent: userAgent || null,
      referrer: referrer || null,
      country: country || null,
      city: city || null,
    },
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (missingConfig) return res.status(500).json(configError());
  if (!hasServiceKey) return res.status(500).json(writeKeyError());

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'analytics:visit',
      limit: 60,
      windowSeconds: 60,
    }))
  ) {
    return;
  }

  const body = readBody(req.body);
  if (!body) return res.status(400).json({ error: 'invalid_request' });

  const input = sanitizeVisitInput(body, req.headers || {});
  if (input.ignored) return res.status(200).json({ success: true, ignored: true });
  if (input.error) return res.status(400).json({ error: input.error });

  try {
    const { error } = await supabase.from('analytics').insert([input.row]);
    if (error) return fail(res, error, 'Analytics error');

    return res.status(200).json({ success: true });
  } catch (error) {
    return fail(res, error, 'Analytics error');
  }
}
