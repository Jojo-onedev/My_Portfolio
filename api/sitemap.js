import { readProducts } from './_shopData.js';
import { buildSitemapXml } from '../src/seo/meta.js';

/**
 * Dynamic sitemap served at /sitemap.xml (rewritten to /api/sitemap).
 * Includes both language versions of every public page and every published
 * shop product. If the database is unavailable, the static pages are still
 * returned so the sitemap never breaks.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', ['GET', 'HEAD']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let products = [];
  try {
    const all = await readProducts();
    products = all.filter((product) => product && product.status === 'published');
  } catch (error) {
    console.error('Sitemap: unable to load shop products:', error?.message || error);
  }

  const xml = buildSitemapXml(products);

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(xml);
}
