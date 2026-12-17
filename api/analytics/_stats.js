import { supabase, missingConfig, configError, hasServiceKey, fail } from '../_supabase.js';
import { requireAdmin } from '../_adminAuth.js';
import { SITE } from '../../src/seo/siteConfig.js';
import { readOrders } from '../_shopOrders.js';
import { readPrivacyRequests } from '../_privacyRequests.js';
import { readReviews } from '../_reviews.js';
import { readSecurityEvents } from '../_securityLog.js';
import { readWaitlist } from '../_waitlist.js';
import { readSubscribers } from '../_newsletter.js';
import {
  DEFAULT_PERIOD_DAYS,
  aggregateAnalyticsRows,
  buildBusinessSummary,
  buildStatsCards,
  normalizeAnalyticsSnapshot,
  normalizePeriodDays,
  periodBounds,
} from '../_dashboardStats.js';

const PAGE_SIZE = 1000;
const MAX_FALLBACK_ROWS = 50000;
const FALLBACK_CONCURRENCY = 4;

const hostnameOf = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    return new URL(raw).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return raw
      .replace(/^https?:\/\//i, '')
      .split('/')[0]
      .toLowerCase()
      .replace(/^www\./, '');
  }
};

function isMissingRpcError(error) {
  const code = String(error?.code || '');
  const message = String(error?.message || '');
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    /could not find the function|function .* does not exist/i.test(message)
  );
}

function parseRpcResult(data) {
  if (!data) return null;
  if (typeof data === 'string') {
    try {
      return JSON.parse(data);
    } catch {
      return null;
    }
  }
  if (Array.isArray(data)) return data[0] && typeof data[0] === 'object' ? data[0] : null;
  return typeof data === 'object' ? data : null;
}

/**
 * Preferred path: one aggregate query in PostgreSQL (supabase/dashboard_analytics.sql).
 * Returns null when the optional SQL function has not been installed yet.
 */
async function readAnalyticsFromRpc({ start, previousStart, end, days, siteHost }) {
  try {
    const { data, error } = await supabase.rpc('dashboard_analytics_summary', {
      p_start: start.toISOString(),
      p_end: end.toISOString(),
      p_previous_start: previousStart.toISOString(),
      p_site_host: siteHost,
    });

    if (error) {
      if (!isMissingRpcError(error)) {
        console.warn('Dashboard analytics RPC error, using fallback:', error.message || error);
      }
      return null;
    }

    const parsed = parseRpcResult(data);
    if (!parsed) return null;
    return normalizeAnalyticsSnapshot(parsed, { start, days, siteHost });
  } catch (error) {
    console.warn('Dashboard analytics RPC unavailable, using fallback:', error?.message || error);
    return null;
  }
}

/** Paginated fallback used until the optional SQL aggregation function is installed. */
async function readAnalyticsFromRows({ start, previousStart, end, days, siteHost }) {
  const { count, error: countError } = await supabase
    .from('analytics')
    .select('id', { count: 'exact', head: true })
    .lte('timestamp', end.toISOString())
    .not('page_path', 'like', '/admin%');

  if (countError) throw countError;

  const totalRows = Number(count) || 0;
  const rowsToFetch = Math.min(totalRows, MAX_FALLBACK_ROWS);
  const ranges = [];
  for (let from = 0; from < rowsToFetch; from += PAGE_SIZE) {
    ranges.push([from, Math.min(from + PAGE_SIZE - 1, rowsToFetch - 1)]);
  }

  const rows = [];
  for (let index = 0; index < ranges.length; index += FALLBACK_CONCURRENCY) {
    const wave = ranges.slice(index, index + FALLBACK_CONCURRENCY);
    const results = await Promise.all(
      wave.map(([from, to]) =>
        supabase
          .from('analytics')
          .select('visitor_id, page_path, country, city, referrer, user_agent, timestamp')
          .lte('timestamp', end.toISOString())
          .not('page_path', 'like', '/admin%')
          .order('timestamp', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to)
      )
    );

    for (const result of results) {
      if (result.error) throw result.error;
      rows.push(...(result.data || []));
    }
  }

  const snapshot = aggregateAnalyticsRows(rows, {
    start,
    previousStart,
    end,
    days,
    siteHost,
  });

  if (totalRows > rows.length) {
    snapshot.totalVisits = totalRows;
    snapshot.truncated = true;
  }

  return snapshot;
}

async function readAnalyticsSnapshot({ start, previousStart, end, days, siteHost }) {
  const rpcSnapshot = await readAnalyticsFromRpc({ start, previousStart, end, days, siteHost });
  if (rpcSnapshot) return rpcSnapshot;
  return readAnalyticsFromRows({ start, previousStart, end, days, siteHost });
}

const safeArray = async (label, promise) => {
  try {
    const value = await promise;
    return Array.isArray(value) ? value : [];
  } catch (error) {
    console.error(`Dashboard ${label} read error:`, error?.message || error);
    return [];
  }
};

async function loadBusinessSources(end) {
  const since24h = new Date(end.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const [
    projectsResult,
    orders,
    privacyRequests,
    reviews,
    waitlist,
    subscribers,
    securityEvents,
  ] = await Promise.all([
    supabase.from('projects').select('id', { count: 'exact', head: true }),
    safeArray('orders', readOrders()),
    safeArray('privacy requests', readPrivacyRequests()),
    safeArray('reviews', readReviews()),
    safeArray('waitlist', readWaitlist()),
    safeArray('newsletter', readSubscribers()),
    safeArray('security events', readSecurityEvents({ since: since24h, limit: 1000 })),
  ]);

  const projectsCount = projectsResult?.error ? 0 : Number(projectsResult?.count) || 0;

  return {
    projectsCount,
    orders,
    privacyRequests,
    reviews,
    waitlist,
    subscribers,
    securityEvents,
  };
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
    const now = new Date();
    const badgesOnly = String(req.query?.badges || '') === '1';
    const days = normalizePeriodDays(req.query?.days || DEFAULT_PERIOD_DAYS);
    const { start, previousStart, end } = periodBounds(days, now);
    const siteHost = hostnameOf(process.env.SITE_URL || SITE.url) || hostnameOf(req.headers?.host);

    const sources = await loadBusinessSources(end);

    if (badgesOnly) {
      const summary = buildBusinessSummary({
        ...sources,
        start,
        end,
        periodVisits: 0,
      });

      return res.status(200).json({
        generatedAt: end.toISOString(),
        badges: summary.badges,
      });
    }

    const snapshot = await readAnalyticsSnapshot({
      start,
      previousStart,
      end,
      days,
      siteHost,
    });

    const summary = buildBusinessSummary({
      ...sources,
      start,
      end,
      periodVisits: snapshot.periodVisits,
    });

    const stats = buildStatsCards(snapshot, {
      periodDays: days,
      projectsCount: sources.projectsCount,
    });

    return res.status(200).json({
      generatedAt: end.toISOString(),
      periodDays: days,
      period: {
        days,
        start: start.toISOString(),
        end: end.toISOString(),
        previousStart: previousStart.toISOString(),
      },
      snapshot,
      stats,
      business: summary.business,
      actions: summary.actions,
      badges: summary.badges,
      projectsCount: sources.projectsCount,
      analyticsTruncated: Boolean(snapshot.truncated),
      // Legacy fields kept for older admin views (e.g. ShopManager).
      visitData: snapshot.daily.map((day) => ({
        name: day.name,
        visits: day.visits,
        uniqueVisitors: day.uniqueVisitors,
      })),
      pageViews: snapshot.pageViews,
      topCountries: snapshot.topCountries,
      topCities: snapshot.topCities,
      referrers: snapshot.referrers,
      devices: snapshot.devices,
      browsers: snapshot.browsers,
      operatingSystems: snapshot.operatingSystems,
    });
  } catch (error) {
    return fail(res, error, 'Stats error');
  }
}
