import { readCatalog } from './_catalog.js';
import { supabase, missingConfig, mapProject } from './_supabase.js';
import { buildSitemapXml } from '../src/seo/meta.js';

/**
 * Dynamic sitemap served at /sitemap.xml (rewritten to /api/sitemap).
 * Includes both language versions of every public page, every published shop
 * product and every published bundle. If the database is unavailable, the
 * static pages are still returned so the sitemap never breaks.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', ['GET', 'HEAD']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let items = [];
  try {
    const { publicProducts, publicBundles } = await readCatalog();
    items = [...publicProducts, ...publicBundles].filter(
      (item) =>
        item &&
        (item.status === 'published' || item.status === 'coming_soon') &&
        item.slug
    );
  } catch (error) {
    console.error('Sitemap: unable to load shop catalogue:', error?.message || error);
  }

  let projects = [];
  if (!missingConfig) {
    try {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);
      if (!error) projects = (data || []).map(mapProject);
    } catch (error) {
      console.error('Sitemap: unable to load projects:', error?.message || error);
    }
  }

  const xml = buildSitemapXml(items, { projects });

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(200).send(xml);
}
