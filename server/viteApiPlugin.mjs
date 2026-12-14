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
  let routerFile = path.join(root, 'api', 'index.js');

  return {
    name: 'dev-api-routes',
    apply: 'serve',
    configResolved(config) {
      root = config.root;
      routerFile = path.join(config.root, 'api', 'index.js');
    },
    configureServer(server) {
      loadEnv(root);

      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url, 'http://localhost');
        // Production rewrites /sitemap.xml to the dynamic sitemap function
        // (see vercel.json). Mirror it in local dev.
        const originalPathname = url.pathname;
        if (url.pathname === '/sitemap.xml') url.pathname = '/api/sitemap';
        if (!url.pathname.startsWith('/api/')) return next();

        if (!fs.existsSync(routerFile)) return next();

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
            } else if (contentType.includes('application/x-www-form-urlencoded')) {
              req.body = Object.fromEntries(new URLSearchParams(rawText));
            } else {
              req.body = rawText;
            }
          } else {
            req.body = {};
            req.rawBody = '';
          }

          // Preserve the original request URL shape while exposing the routed path.
          req.url = `${url.pathname}${url.search}`;

          decorateResponse(res);

          // Use Vite's SSR module loader instead of a native `import()` so the
          // whole API module graph is invalidated when a dependency changes.
          const mod = await server.ssrLoadModule(routerFile, { fixStacktrace: true });
          const handler = mod.default;

          if (typeof handler !== 'function') {
            res.status(500).json({ error: 'API handler export missing' });
            return;
          }

          await handler(req, res);

          // Restore for Vite's own logging/middleware expectations.
          if (originalPathname === '/sitemap.xml') req.url = `${originalPathname}${url.search}`;
        } catch (error) {
          console.error(`[dev-api] ${req.method} ${url.pathname} failed:`, error);
          if (!res.headersSent) {
            res.status(500).json({
              error: 'Dev API error',
              message: error?.message || 'Unknown error',
            });
          }
        }
      });
    },
  };
}
