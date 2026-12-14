import { normalizeApiPath, resolveRoute } from './_routes.js';

export const config = {
  maxDuration: 60,
};

function toBuffer(body) {
  if (body === undefined || body === null) return Buffer.alloc(0);
  if (Buffer.isBuffer(body)) return body;
  if (typeof body === 'string') return Buffer.from(body);
  if (body instanceof Uint8Array) return Buffer.from(body);
  if (typeof body === 'object') return Buffer.from(JSON.stringify(body));
  return Buffer.from(String(body));
}

async function readRawBody(req) {
  // Vercel may pre-parse the body in some runtimes; prefer an explicit raw payload.
  if (typeof req.rawBody === 'string' || Buffer.isBuffer(req.rawBody)) {
    return toBuffer(req.rawBody);
  }

  // Web Request (Edge/Fetch-style) fallback.
  if (typeof req.arrayBuffer === 'function' && typeof req.method === 'string' && !('socket' in req)) {
    try {
      return Buffer.from(await req.arrayBuffer());
    } catch {
      // fall through
    }
  }

  // Node IncomingMessage stream. Read before `req.body` because Vercel exposes
  // `body` as a lazy getter that consumes the stream and loses raw bytes.
  if (typeof req.on === 'function') {
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(Buffer.from(chunk));
      if (chunks.length) return Buffer.concat(chunks);
    } catch {
      // fall through to already-parsed body
    }
  }

  if (req.body !== undefined && req.body !== null && req.body !== '') {
    return toBuffer(req.body);
  }

  return Buffer.alloc(0);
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
    const routedPath = url.searchParams.get('__path') || url.pathname;
    const { key, loader } = resolveRoute(routedPath);

    if (!loader) {
      return res.status(404).json({ error: 'not_found', path: normalizeApiPath(key) });
    }

    // Expose a clean query object: remove the rewrite routing hint so handlers
    // see exactly the query string the browser sent.
    if (!req.query) req.query = Object.fromEntries(url.searchParams);
    if (req.query && typeof req.query === 'object') delete req.query.__path;

    // The SebPay webhook signs raw bytes. Read them before Vercel's lazy
    // `req.body` getter consumes the stream. Other handlers keep using the
    // runtime-provided parsed body.
    if (key === '/checkout/webhook') {
      const method = String(req.method || 'GET').toUpperCase();
      if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
        req.rawBody = (await readRawBody(req)).toString('utf8');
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
