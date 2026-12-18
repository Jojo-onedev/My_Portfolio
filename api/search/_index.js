import { enforceRateLimit } from '../_rateLimit.js';
import { readCatalog } from '../_catalog.js';
import { supabase, missingConfig, mapProject } from '../_supabase.js';
import {
  mergeSearchResults,
  normalizeSearchQuery,
  searchCatalogItems,
  searchProjectItems,
  searchStaticContent,
} from '../_search.js';

async function loadProjects() {
  if (missingConfig) return [];
  try {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) return [];
    return (data || []).map(mapProject);
  } catch {
    return [];
  }
}

async function loadCatalogItems() {
  try {
    const { publicProducts, publicBundles } = await readCatalog();
    return [...publicProducts, ...publicBundles];
  } catch {
    return [];
  }
}

/** GET /api/search?q=...&lang=fr|en — global site search. */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'search:query',
      limit: 60,
      windowSeconds: 60,
    }))
  ) {
    return undefined;
  }

  const query = normalizeSearchQuery(req.query?.q ?? req.query?.query);
  const lang = req.query?.lang === 'en' ? 'en' : 'fr';

  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=120, stale-while-revalidate=600');

  if (query.length < 2) {
    return res.status(200).json({
      query,
      lang,
      total: 0,
      results: [],
      message: lang === 'en' ? 'Type at least 2 characters.' : 'Saisissez au moins 2 caractères.',
    });
  }

  const [projects, catalogItems] = await Promise.all([loadProjects(), loadCatalogItems()]);

  const results = mergeSearchResults([
    searchStaticContent(query, lang),
    searchCatalogItems(catalogItems, query, lang),
    searchProjectItems(projects, query, lang),
  ]);

  return res.status(200).json({
    query,
    lang,
    total: results.length,
    results,
  });
}
