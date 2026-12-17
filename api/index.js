import { normalizeApiPath, resolveRoute } from './_routes.js';
import { readRawBody } from './_rawBody.js';

export const config = {
  maxDuration: 60,
};

function validRoutingHint(hint) {
  return hint === '/api' || hint.startsWith('/api/');
}

function decorateResponse(res) {
  if (typeof res.status !== 'function') {
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
  }
  if (typeof res.json !== 'function') {
    res.json = (payload) => {
      if (!res.getHeader?.('Content-Type')) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      res.end(JSON.stringify(payload));
      return res;
    };
  }
  if (typeof res.send !== 'function') {
    res.send = (payload) => {
      if (payload === undefined || payload === null) {
        res.end();
        return res;
      }
      if (typeof payload === 'string' || Buffer.isBuffer(payload)) {
        res.end(payload);
        return res;
      }
      return res.json(payload);
    };
  }
  return res;
}

export default async function handler(req, res) {
  decorateResponse(res);

  try {
    const host = req.headers?.host || process.env.VERCEL_URL || 'localhost';
    const url = new URL(req.url || '/', `http://${host}`);

    // The rewrite adds exactly one `__path` hint. No endpoint uses this param,
    // so duplicates or values outside /api are rejected rather than letting an
    // injected query param decide which handler runs.
    const hints = url.searchParams.getAll('__path');
    if (hints.length > 1) {
      return res.status(400).json({ error: 'invalid_request' });
    }
    const hint = hints[0];
    if (hint && !validRoutingHint(hint)) {
      return res.status(400).json({ error: 'invalid_request' });
    }

    const routedPath = hint || url.pathname;
    const { key, loader } = resolveRoute(routedPath);

    if (!loader) {
      return res.status(404).json({ error: 'not_found', path: normalizeApiPath(key) });
    }

    // A blocked IP must not be able to reach the admin surface, even if the
    // block was triggered on the login endpoint. /admin/login keeps its own
    // detailed check and logging below.
    const method = String(req.method || 'GET').toUpperCase();
    const isAdminSurface = key === '/analytics/stats' || (key.startsWith('/admin') && key !== '/admin/login');
    if (isAdminSurface && method !== 'OPTIONS') {
      const [{ clientIp }, { isIpBlocked, logSecurityEvent }] = await Promise.all([
        import('./_rateLimit.js'),
        import('./_securityLog.js'),
      ]);
      const block = await isIpBlocked(clientIp(req));
      if (block) {
        const retryAfter = Math.max(
          1,
          Math.ceil((Date.parse(block.until) - Date.now()) / 1000) || 60
        );
        await logSecurityEvent({
          type: 'admin_api_blocked',
          outcome: 'blocked',
          req,
          reason: 'ip_blocked',
          status: 403,
          throttleSeconds: 120,
        });
        res.setHeader('Retry-After', String(retryAfter));
        return res.status(403).json({
          error: 'ip_blocked',
          message: 'Accès temporairement bloqué. Réessayez plus tard.',
          retryAfter,
        });
      }
    }

    // Admin/analytics payloads must never be cached by a browser or proxy,
    // even when an individual handler forgets to set the header.
    if (
      (key === '/analytics/stats' || key.startsWith('/admin')) &&
      typeof res.setHeader === 'function'
    ) {
      res.setHeader('Cache-Control', 'no-store');
    }

    // Expose a clean query object: merge the URL query (works even if the
    // runtime helper is unavailable) with the runtime-provided one, then remove
    // the rewrite routing hint so handlers see exactly the browser's query.
    const urlQuery = Object.fromEntries(url.searchParams);
    const runtimeQuery = req.query && typeof req.query === 'object' ? req.query : {};
    req.query = { ...urlQuery, ...runtimeQuery };
    delete req.query.__path;

    // The SebPay webhook signs raw bytes. Read them before Vercel's lazy
    // `req.body` getter consumes the stream. Other handlers keep using the
    // runtime-provided parsed body.
    if (key === '/checkout/webhook') {
      if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
        const rawBody = await readRawBody(req);
        if (rawBody === null) {
          return res.status(400).json({ error: 'raw_body_unavailable' });
        }
        req.rawBody = rawBody;
      }
    }

    const mod = await loader();
    const routeHandler = mod.default;
    if (typeof routeHandler !== 'function') {
      return res.status(500).json({ error: 'invalid_handler', path: key });
    }

    return await routeHandler(req, res);
  } catch (error) {
    console.error('[api] router error:', error?.message || error);
    if (!res.headersSent) {
      return res.status(500).json({ error: 'internal_error' });
    }
    return undefined;
  }
}
