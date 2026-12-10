/**
 * Vercel Edge Middleware: inject per-route SEO metadata into the static HTML
 * shell before it reaches the client.
 *
 * The app is a client-rendered SPA, so the raw HTML only contains `<div id="root">`.
 * Search engines render JavaScript, but most LLM crawlers and social preview bots
 * do not. This middleware gives every public URL a correct <title>, description,
 * canonical, hreflang, Open Graph tags and JSON-LD without any SSR framework.
 *
 * If anything fails, the request falls through to the normal static SPA shell,
 * which already contains a safe default head (see `npm run seo`).
 */
import { buildMeta, injectMeta, resolvePage } from './src/seo/meta.js';

const PRODUCT_TIMEOUT_MS = 2500;

async function loadProducts(request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PRODUCT_TIMEOUT_MS);

  try {
    const response = await fetch(new URL('/api/shop/products', request.url), {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    });
    if (!response.ok) return { products: [], ready: false };
    const data = await response.json();
    return {
      products: Array.isArray(data.products) ? data.products : [],
      ready: true,
    };
  } catch {
    return { products: [], ready: false };
  } finally {
    clearTimeout(timer);
  }
}

export default async function middleware(request) {
  if (request.method !== 'GET') return undefined;

  try {
    const url = new URL(request.url);
    const pathname = decodeURIComponent(url.pathname);
    const page = resolvePage(pathname);

    // Product pages need the live catalogue to build title, description and
    // Course/Offer structured data. Other routes never touch the database.
    const catalogue =
      page.kind === 'product' ? await loadProducts(request) : { products: [], ready: true };

    const shell = await fetch(new URL('/index.html', url.origin), {
      headers: { 'x-seo-middleware': '1' },
    });
    if (!shell.ok) return undefined;

    const html = await shell.text();
    const meta = buildMeta(pathname, {
      products: catalogue.products,
      productsReady: catalogue.ready,
    });
    const body = injectMeta(html, meta);

    return new Response(body, {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400',
      },
    });
  } catch {
    // Never break the site because of metadata generation.
    return undefined;
  }
}

export const config = {
  matcher: ['/', '/fr/:path*', '/en/:path*'],
};
