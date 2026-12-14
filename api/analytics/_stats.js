import { supabase, missingConfig, configError, hasServiceKey, fail } from '../_supabase.js';
import { requireAdmin } from '../_adminAuth.js';

const DAY_NAMES = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

function countBy(rows, selector) {
  const counts = new Map();
  for (const row of rows) {
    const key = selector(row);
    if (key === undefined || key === null || key === '') continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return counts;
}

function toTopList(counts, limit) {
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, value]) => ({ name, value }));
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (missingConfig) return res.status(500).json(configError());
  if (!hasServiceKey) {
    return res.status(500).json({
      error: 'Supabase service role key missing',
      hint: 'Dashboard stats require SUPABASE_SERVICE_ROLE_KEY. Add it to .env and Vercel.',
    });
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    const since = new Date();
    since.setDate(since.getDate() - 7);
    since.setHours(0, 0, 0, 0);

    const [visitsCount, visitorsRes, recentRes, pagesRes, geoRes, refRes, projectsCount] =
      await Promise.all([
        supabase.from('analytics').select('*', { count: 'exact', head: true }),
        supabase.from('analytics').select('visitor_id').limit(10000),
        supabase.from('analytics').select('timestamp').gte('timestamp', since.toISOString()),
        supabase.from('analytics').select('page_path').limit(10000),
        supabase
          .from('analytics')
          .select('country')
          .neq('country', 'Local')
          .limit(10000),
        supabase.from('analytics').select('referrer').neq('referrer', '').limit(10000),
        supabase.from('projects').select('*', { count: 'exact', head: true }),
      ]);

    const firstError =
      visitsCount.error ||
      visitorsRes.error ||
      recentRes.error ||
      pagesRes.error ||
      geoRes.error ||
      refRes.error ||
      projectsCount.error;

    if (firstError) return fail(res, firstError, 'Stats error');

    const totalVisits = visitsCount.count || 0;
    const uniqueVisitors = new Set(
      (visitorsRes.data || []).map((row) => row.visitor_id).filter(Boolean)
    ).size;

    const weekdayCounts = new Map();
    for (const row of recentRes.data || []) {
      const day = new Date(row.timestamp).getDay();
      weekdayCounts.set(day, (weekdayCounts.get(day) || 0) + 1);
    }

    const visitData = WEEK_ORDER.map((dayIndex) => ({
      name: DAY_NAMES[dayIndex],
      visits: weekdayCounts.get(dayIndex) || 0,
    }));

    const pageViews = toTopList(
      countBy(pagesRes.data || [], (row) => row.page_path),
      4
    ).map((item) => ({
      name: item.name === '/' ? 'Accueil' : String(item.name).replace(/^\//, ''),
      value: item.value,
    }));

    const topCountries = toTopList(
      countBy(geoRes.data || [], (row) => row.country),
      5
    );

    const referrers = toTopList(
      countBy(refRes.data || [], (row) => {
        try {
          return new URL(row.referrer).hostname.replace('www.', '');
        } catch {
          return row.referrer || null;
        }
      }),
      5
    );

    const stats = [
      { label: 'Visites Totales', value: totalVisits.toLocaleString(), change: 'Live', color: 'text-blue-500' },
      { label: 'Visiteurs Uniques', value: uniqueVisitors.toLocaleString(), change: 'Live', color: 'text-green-500' },
      { label: 'Projets Actifs', value: String(projectsCount.count || 0), change: 'Live', color: 'text-primary' },
      { label: 'Rétention 7j', value: `${visitData.reduce((sum, d) => sum + d.visits, 0)}`, change: '7 jours', color: 'text-purple-500' },
    ];

    res.status(200).json({ stats, visitData, pageViews, topCountries, referrers });
  } catch (error) {
    fail(res, error, 'Stats error');
  }
}
