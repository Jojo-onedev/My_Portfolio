import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

const ALIASES = {
  SUPABASE_URL: 'VITE_SUPABASE_URL',
  SUPABASE_ANON_KEY: 'VITE_SUPABASE_PUBLISHABLE_KEY',
};

function loadEnv(root) {
  const envPath = path.join(root, '.env');
  if (!fs.existsSync(envPath)) return;

  const parsed = dotenv.parse(fs.readFileSync(envPath));

  for (const [key, value] of Object.entries(parsed)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }

  for (const [target, source] of Object.entries(ALIASES)) {
    if (!process.env[target] && process.env[source]) {
      process.env[target] = process.env[source];
    }
  }
}

function resolveHandler(apiDir, pathname) {
  const rel = decodeURIComponent(pathname.replace(/^\/api\/?/, '')).replace(/\/+$/, '');
  if (!rel) return null;

  const candidates = [
    path.join(apiDir, `${rel}.js`),
    path.join(apiDir, rel, 'index.js'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function decorateResponse(res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (payload) => {
    if (!res.getHeader('Content-Type')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    res.end(JSON.stringify(payload));
    return res;
  };
  res.send = (payload) => {
    res.end(typeof payload === 'string' ? payload : JSON.stringify(payload));
    return res;
  };
  return res;
}

export function devApiRoutes() {
  let root = process.cwd();
  let apiDir = path.join(root, 'api');

  return {
    name: 'dev-api-routes',
    apply: 'serve',
    configResolved(config) {
      root = config.root;
      apiDir = path.join(config.root, 'api');
    },
    configureServer(server) {
      loadEnv(root);

      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url, 'http://localhost');
        // Production rewrites /sitemap.xml to the dynamic sitemap function
        // (see vercel.json). Mirror it in local dev.
        if (url.pathname === '/sitemap.xml') url.pathname = '/api/sitemap';
        if (!url.pathname.startsWith('/api/')) return next();

        const handlerFile = resolveHandler(apiDir, url.pathname);
        if (!handlerFile) return next();

        try {
          req.query = Object.fromEntries(url.searchParams);

          if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
            const raw = await readBody(req);
            const contentType = req.headers['content-type'] || '';
            const rawText = raw.toString('utf8');
            // Keep the untouched body for webhook signature verification.
            req.rawBody = rawText;

            if (!raw.length) {
              req.body = {};
            } else if (contentType.includes('application/json')) {
              try {
                req.body = JSON.parse(rawText);
              } catch {
                req.body = {};
              }
            } else {
              req.body = rawText;
            }
          } else {
            req.body = {};
          }

          decorateResponse(res);

          // Use Vite's SSR module loader instead of a native `import()` so the
          // whole API module graph is invalidated when a dependency changes.
          // A native import with a per-request query string only busts the
          // handler itself, leaving stale `api/_*.js` modules in Node's cache.
          const mod = await server.ssrLoadModule(handlerFile, { fixStacktrace: true });
          const handler = mod.default;

          if (typeof handler !== 'function') {
            res.status(500).json({ error: 'API handler export missing' });
            return;
          }

          await handler(req, res);
        } catch (error) {
          console.error(`[dev-api] ${req.method} ${url.pathname} failed:`, error);
          if (!res.headersSent && typeof res.status === 'function') {
            res.status(500).json({ error: 'Dev API error', message: error.message });
          } else if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: 'Dev API error', message: error.message }));
          }
        }
      });
    },
  };
}
