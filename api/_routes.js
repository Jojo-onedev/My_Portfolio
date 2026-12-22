/**
 * Route table for the single Vercel serverless function entry point.
 *
 * Vercel Hobby allows only 12 functions per deployment. Keeping one entry point
 * (`api/index.js`) and routing to these modules keeps us at 1 function while the
 * public /api/* URLs stay unchanged.
 *
 * Paths are matched without the `/api` prefix.
 */
export const ROUTES = {
  '/about': () => import('./about/_index.js'),
  '/about/academic': () => import('./about/academic/_index.js'),
  '/about/certificates': () => import('./about/certificates/_index.js'),
  '/about/professional': () => import('./about/professional/_index.js'),
  '/about/skills': () => import('./about/skills/_index.js'),
  '/access': () => import('./access/_index.js'),
  '/admin/about/academic': () => import('./admin/about/academic/_index.js'),
  '/admin/about/certificates': () => import('./admin/about/certificates/_index.js'),
  '/admin/about/professional': () => import('./admin/about/professional/_index.js'),
  '/admin/about/skills': () => import('./admin/about/skills/_index.js'),
  '/admin/audit': () => import('./admin/audit/_index.js'),
  '/admin/emails': () => import('./admin/emails/_index.js'),
  '/admin/login': () => import('./admin/_login.js'),
  '/admin/login/passkey': () => import('./admin/login/_passkey.js'),
  '/admin/login/resend': () => import('./admin/login/_resend.js'),
  '/admin/login/verify': () => import('./admin/login/_verify.js'),
  '/admin/newsletter': () => import('./admin/newsletter/_index.js'),
  '/admin/privacy': () => import('./admin/privacy/_index.js'),
  '/admin/projects': () => import('./admin/projects/_index.js'),
  '/admin/security': () => import('./admin/security/_index.js'),
  '/admin/security/passkeys': () => import('./admin/security/passkeys/_index.js'),
  '/admin/security/sessions': () => import('./admin/security/sessions/_index.js'),
  '/admin/security/two-factor': () => import('./admin/security/two-factor/_index.js'),
  '/admin/session': () => import('./admin/_session.js'),
  '/admin/settings': () => import('./admin/settings/_index.js'),
  '/admin/shop/access': () => import('./admin/shop/access/_index.js'),
  '/admin/shop/bundles': () => import('./admin/shop/bundles/_index.js'),
  '/admin/shop/coupons': () => import('./admin/shop/coupons/_index.js'),
  '/admin/shop/deliver': () => import('./admin/shop/deliver/_index.js'),
  '/admin/shop/orders': () => import('./admin/shop/orders/_index.js'),
  '/admin/shop/products': () => import('./admin/shop/products/_index.js'),
  '/admin/shop/retry-deliveries': () => import('./admin/shop/retry-deliveries/_index.js'),
  '/admin/shop/reviews': () => import('./admin/shop/reviews/_index.js'),
  '/admin/shop/waitlist': () => import('./admin/shop/waitlist/_index.js'),
  '/admin/skills': () => import('./admin/skills/_index.js'),
  '/admin/testimonials': () => import('./admin/testimonials/_index.js'),
  '/admin/uploads/image': () => import('./admin/uploads/image/_index.js'),
  '/analytics/stats': () => import('./analytics/_stats.js'),
  '/analytics/visit': () => import('./analytics/_visit.js'),
  '/checkout/cart': () => import('./checkout/_cart.js'),
  '/checkout/coupon': () => import('./checkout/_coupon.js'),
  '/checkout/deliver': () => import('./checkout/_deliver.js'),
  '/checkout/invoice': () => import('./checkout/_invoice.js'),
  '/checkout/sebpay': () => import('./checkout/_sebpay.js'),
  '/checkout/verify': () => import('./checkout/_verify.js'),
  '/checkout/webhook': () => import('./checkout/_webhook.js'),
  '/contact': () => import('./contact/_index.js'),
  '/cron/retry-deliveries': () => import('./cron/_retry-deliveries.js'),
  '/hero': () => import('./hero/_index.js'),
  '/privacy/request': () => import('./privacy/request/_index.js'),
  '/projects': () => import('./projects/_index.js'),
  '/search': () => import('./search/_index.js'),
  '/settings': () => import('./settings/_index.js'),
  '/shop/products': () => import('./shop/products/_index.js'),
  '/shop/reviews': () => import('./shop/reviews/_index.js'),
  '/shop/waitlist': () => import('./shop/waitlist/_index.js'),
  '/newsletter': () => import('./newsletter/_index.js'),
  '/newsletter/confirm': () => import('./newsletter/confirm/_index.js'),
  '/newsletter/unsubscribe': () => import('./newsletter/unsubscribe/_index.js'),
  '/rss': () => import('./_rss.js'),
  '/sitemap': () => import('./_sitemap.js'),
  '/skills': () => import('./skills/_index.js'),
  '/testimonials': () => import('./testimonials/_index.js'),
  '/og': () => import('./og/_index.js'),
};

export function normalizeApiPath(input = '/') {
  const raw = String(input || '/').split('?')[0];
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    // Malformed percent-encoding must not turn a 404 into a 500.
  }
  let path = decoded.replace(/\/+/g, '/');
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1) path = path.replace(/\/+$/, '');
  return path || '/';
}

export function resolveRoute(pathname) {
  const normalized = normalizeApiPath(pathname);
  const key = normalized === '/api' ? '/' : normalized.replace(/^\/api(?=\/|$)/, '') || '/';
  const loader = Object.prototype.hasOwnProperty.call(ROUTES, key) ? ROUTES[key] : null;
  return { key, loader };
}
