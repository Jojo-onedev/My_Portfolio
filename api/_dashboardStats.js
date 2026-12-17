/**
 * Pure helpers for the admin dashboard statistics.
 *
 * Analytics are aggregated over the selected period and compared with the
 * previous period of the same length. The dashboard also exposes a small
 * business summary (orders, revenue, moderation/privacy/security actions).
 */
export const PERIOD_OPTIONS = [7, 30, 90];
export const DEFAULT_PERIOD_DAYS = 30;

const IGNORED_GEO = new Set(['local', 'localhost', 'inconnu', 'unknown', 'n/a']);
const IGNORED_REFERRERS = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  '[::1]',
]);

const toText = (value) => (value == null ? '' : String(value).trim());
const toNumber = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const safeList = (value) => (Array.isArray(value) ? value : []);
const round = (value) => Math.round(toNumber(value) * 100) / 100;

function cleanPathname(value) {
  const raw = toText(value).split(/[?#]/)[0];
  if (!raw) return '/';
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    // Keep the raw path when percent-encoding is malformed.
  }
  let path = decoded.replace(/\/+/g, '/');
  if (!path.startsWith('/')) path = `/${path}`;
  if (path.length > 1) path = path.replace(/\/+$/, '');
  return path || '/';
}

/** Admin routes must not pollute the public audience statistics. */
export function isAdminAnalyticsPath(value) {
  const path = cleanPathname(value);
  return path === '/admin' || path.startsWith('/admin/');
}

/**
 * Readable, language-neutral page label: `/fr` and `/en` are the home page,
 * `/fr/boutique/x` and `/en/boutique/x` are grouped under `boutique/x`.
 */
export function normalizePageLabel(value) {
  const path = cleanPathname(value);
  if (path === '/fr' || path === '/en') return 'Accueil';
  const withoutLang = path.replace(/^\/(fr|en)(?=\/|$)/, '') || '/';
  if (withoutLang === '/') return 'Accueil';
  return withoutLang.replace(/^\/+/, '');
}

const BOT_RE =
  /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|headlesschrome|lighthouse|pagespeed|pingdom|uptime|monitoring|curl\/|wget\/|python-requests|node-fetch|axios\//i;
const TABLET_RE = /ipad|tablet|playbook|silk|kindle|android(?!.*mobile)/i;
const MOBILE_RE =
  /mobi|iphone|ipod|android.*mobile|windows phone|blackberry|opera mini|iemobile/i;
const DESKTOP_RE = /windows nt|macintosh|linux|x11|cros/i;

function detectDevice(userAgent) {
  if (BOT_RE.test(userAgent)) return 'Robot';
  if (TABLET_RE.test(userAgent)) return 'Tablette';
  if (MOBILE_RE.test(userAgent)) return 'Mobile';
  if (DESKTOP_RE.test(userAgent)) return 'Ordinateur';
  return 'Inconnu';
}

function detectBrowser(userAgent) {
  if (/Edg(?:e|A|iOS)?\//i.test(userAgent)) return 'Edge';
  if (/OPR\/|Opera\//i.test(userAgent)) return 'Opera';
  if (/SamsungBrowser\//i.test(userAgent)) return 'Samsung Internet';
  if (/Electron\//i.test(userAgent)) return 'Electron';
  if (/Firefox\/|FxiOS\//i.test(userAgent)) return 'Firefox';
  if (/Chrome\/|CriOS\/|Chromium\//i.test(userAgent)) return 'Chrome';
  if (/MSIE |Trident\//i.test(userAgent)) return 'Internet Explorer';
  if (/Safari\//i.test(userAgent)) return 'Safari';
  return 'Inconnu';
}

function detectOs(userAgent) {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'iOS';
  if (/Windows/i.test(userAgent)) return 'Windows';
  if (/Android/i.test(userAgent)) return 'Android';
  if (/CrOS/i.test(userAgent)) return 'ChromeOS';
  if (/Macintosh|Mac OS X/i.test(userAgent)) return 'macOS';
  if (/Linux|X11/i.test(userAgent)) return 'Linux';
  return 'Inconnu';
}

/** Aggregate-only device/browser/OS classification from the stored user agent. */
export function parseUserAgent(value) {
  const userAgent = toText(value);
  if (!userAgent) return { device: 'Inconnu', browser: 'Inconnu', os: 'Inconnu' };
  return {
    device: detectDevice(userAgent),
    browser: detectBrowser(userAgent),
    os: detectOs(userAgent),
  };
}

export function normalizePeriodDays(value) {
  const days = Number(value);
  return PERIOD_OPTIONS.includes(days) ? days : DEFAULT_PERIOD_DAYS;
}

/** Current period starts at UTC midnight `days - 1` days ago (today included). */
export function periodBounds(days, now = new Date()) {
  const end = new Date(now);
  const start = new Date(end);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  const previousStart = new Date(start);
  previousStart.setUTCDate(previousStart.getUTCDate() - days);
  return { start, previousStart, end };
}

export function formatNumber(value) {
  return toNumber(value).toLocaleString('fr-FR');
}

export function percentChange(current, previous) {
  const currentValue = toNumber(current);
  const previousValue = toNumber(previous);
  if (previousValue <= 0) return currentValue > 0 ? 100 : 0;
  return Math.round(((currentValue - previousValue) / previousValue) * 100);
}

function cleanGeo(value) {
  const text = toText(value);
  if (!text) return '';
  return IGNORED_GEO.has(text.toLowerCase()) ? '' : text;
}

function formatDateLabel(dateKey) {
  const parts = String(dateKey || '').split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : String(dateKey || '');
}

function topEntries(map, limit) {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))
    .slice(0, limit)
    .map(([name, value]) => ({ name: String(name), value: toNumber(value) }));
}

function cleanReferrerHost(value) {
  const host = toText(value)
    .toLowerCase()
    .replace(/^www\./, '')
    .replace(/:\d+$/, '');
  if (!host || IGNORED_REFERRERS.has(host)) return '';
  return host;
}

function referrerHost(value) {
  const raw = toText(value);
  if (!raw) return '';
  try {
    return cleanReferrerHost(new URL(raw).hostname);
  } catch {
    return cleanReferrerHost(raw.replace(/^https?:\/\//i, '').split('/')[0]);
  }
}

function normalizeList(value, limit, { filterHost = '', cleanName = null } = {}) {
  const excluded = toText(filterHost).toLowerCase().replace(/^www\./, '');
  const map = new Map();
  for (const item of safeList(value)) {
    const rawName = toText(item?.name);
    const name = cleanName ? cleanName(rawName) : rawName;
    if (!name) continue;
    if (excluded && name.toLowerCase().replace(/^www\./, '') === excluded) continue;
    map.set(name, (map.get(name) || 0) + toNumber(item?.value));
  }
  return topEntries(map, limit);
}

/** Fill missing days so charts always show the complete selected period. */
export function normalizeAnalyticsSnapshot(
  raw = {},
  { start = new Date(), days = DEFAULT_PERIOD_DAYS, siteHost = '' } = {}
) {
  const dailyMap = new Map();
  for (const entry of safeList(raw.daily)) {
    const date = toText(entry?.date);
    if (!date) continue;
    dailyMap.set(date, entry);
  }

  const daily = [];
  for (let index = 0; index < days; index += 1) {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    const entry = dailyMap.get(key);
    daily.push({
      date: key,
      name: formatDateLabel(key),
      visits: toNumber(entry?.visits),
      uniqueVisitors: toNumber(entry?.uniqueVisitors),
    });
  }

  return {
    totalVisits: toNumber(raw.totalVisits),
    totalUniqueVisitors: toNumber(raw.totalUniqueVisitors),
    periodVisits: toNumber(raw.periodVisits),
    periodUniqueVisitors: toNumber(raw.periodUniqueVisitors),
    previousVisits: toNumber(raw.previousVisits),
    previousUniqueVisitors: toNumber(raw.previousUniqueVisitors),
    daily,
    pageViews: normalizeList(raw.pageViews, 10),
    topCountries: normalizeList(raw.topCountries, 8, { cleanName: cleanGeo }),
    topCities: normalizeList(raw.topCities, 8, { cleanName: cleanGeo }),
    referrers: normalizeList(raw.referrers, 8, {
      filterHost: siteHost,
      cleanName: cleanReferrerHost,
    }),
    devices: normalizeList(raw.devices, 8),
    browsers: normalizeList(raw.browsers, 8),
    operatingSystems: normalizeList(raw.operatingSystems, 8),
    truncated: Boolean(raw.truncated),
  };
}

/** Fallback aggregation when the optional SQL RPC is not installed yet. */
export function aggregateAnalyticsRows(
  rows = [],
  {
    start = new Date(),
    previousStart = new Date(),
    end = new Date(),
    days = DEFAULT_PERIOD_DAYS,
    siteHost = '',
  } = {}
) {
  const startMs = start.getTime();
  const previousStartMs = previousStart.getTime();
  const endMs = end.getTime();
  const excludedHost = toText(siteHost).toLowerCase().replace(/^www\./, '');

  const totalUnique = new Set();
  const currentRows = [];
  const currentUnique = new Set();
  const previousUnique = new Set();
  let totalVisits = 0;
  let previousVisits = 0;

  for (const row of safeList(rows)) {
    const timestamp = Date.parse(row?.timestamp || '');
    if (!Number.isFinite(timestamp) || timestamp > endMs) continue;
    if (isAdminAnalyticsPath(row?.page_path)) continue;
    totalVisits += 1;

    const visitor = toText(row?.visitor_id);
    if (visitor) totalUnique.add(visitor);

    if (timestamp >= startMs) {
      currentRows.push(row);
      if (visitor) currentUnique.add(visitor);
    } else if (timestamp >= previousStartMs && timestamp < startMs) {
      previousVisits += 1;
      if (visitor) previousUnique.add(visitor);
    }
  }

  const dailyMap = new Map();
  const pageMap = new Map();
  const countryMap = new Map();
  const cityMap = new Map();
  const referrerMap = new Map();
  const deviceMap = new Map();
  const browserMap = new Map();
  const osMap = new Map();

  for (const row of currentRows) {
    const dateKey = new Date(Date.parse(row.timestamp)).toISOString().slice(0, 10);
    let bucket = dailyMap.get(dateKey);
    if (!bucket) {
      bucket = { visits: 0, visitors: new Set() };
      dailyMap.set(dateKey, bucket);
    }
    bucket.visits += 1;
    const visitor = toText(row.visitor_id);
    if (visitor) bucket.visitors.add(visitor);

    const rawPagePath = toText(row.page_path);
    if (rawPagePath) {
      const label = normalizePageLabel(rawPagePath);
      pageMap.set(label, (pageMap.get(label) || 0) + 1);
    }

    const country = cleanGeo(row.country);
    if (country) countryMap.set(country, (countryMap.get(country) || 0) + 1);

    const city = cleanGeo(row.city);
    if (city) {
      const label = country ? `${city} (${country})` : city;
      cityMap.set(label, (cityMap.get(label) || 0) + 1);
    }

    const host = referrerHost(row.referrer);
    if (host && host !== excludedHost) {
      referrerMap.set(host, (referrerMap.get(host) || 0) + 1);
    }

    const client = parseUserAgent(row.user_agent);
    deviceMap.set(client.device, (deviceMap.get(client.device) || 0) + 1);
    browserMap.set(client.browser, (browserMap.get(client.browser) || 0) + 1);
    osMap.set(client.os, (osMap.get(client.os) || 0) + 1);
  }

  const daily = [];
  for (let index = 0; index < days; index += 1) {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    const bucket = dailyMap.get(key);
    daily.push({
      date: key,
      name: formatDateLabel(key),
      visits: bucket?.visits || 0,
      uniqueVisitors: bucket?.visitors.size || 0,
    });
  }

  return {
    totalVisits,
    totalUniqueVisitors: totalUnique.size,
    periodVisits: currentRows.length,
    periodUniqueVisitors: currentUnique.size,
    previousVisits,
    previousUniqueVisitors: previousUnique.size,
    daily,
    pageViews: topEntries(pageMap, 10),
    topCountries: topEntries(countryMap, 8),
    topCities: topEntries(cityMap, 8),
    referrers: topEntries(referrerMap, 8),
    devices: topEntries(deviceMap, 8),
    browsers: topEntries(browserMap, 8),
    operatingSystems: topEntries(osMap, 8),
  };
}

export function buildStatsCards(snapshot = {}, { periodDays = DEFAULT_PERIOD_DAYS, projectsCount = 0 } = {}) {
  const visitsChange = percentChange(snapshot.periodVisits, snapshot.previousVisits);
  const uniqueChange = percentChange(
    snapshot.periodUniqueVisitors,
    snapshot.previousUniqueVisitors
  );

  const changeLabel = (value) =>
    `${value > 0 ? '+' : ''}${value}% vs ${periodDays} j préc.`;
  const tone = (value) => (value > 0 ? 'good' : value < 0 ? 'bad' : 'neutral');

  return [
    {
      key: 'totalVisits',
      label: 'Visites totales',
      value: formatNumber(snapshot.totalVisits),
      change: '',
      hint: `${formatNumber(snapshot.periodVisits)} sur ${periodDays} j`,
      tone: 'neutral',
    },
    {
      key: 'uniqueVisitors',
      label: 'Visiteurs uniques',
      value: formatNumber(snapshot.totalUniqueVisitors),
      change: '',
      hint: `${formatNumber(snapshot.periodUniqueVisitors)} sur ${periodDays} j`,
      tone: 'neutral',
    },
    {
      key: 'projects',
      label: 'Projets actifs',
      value: formatNumber(projectsCount),
      change: '',
      hint: 'En ligne',
      tone: 'neutral',
    },
    {
      key: 'periodVisits',
      label: `Visites (${periodDays} j)`,
      value: formatNumber(snapshot.periodVisits),
      change: changeLabel(visitsChange),
      hint: `${formatNumber(snapshot.periodUniqueVisitors)} visiteurs (${uniqueChange > 0 ? '+' : ''}${uniqueChange}%)`,
      tone: tone(visitsChange),
    },
  ];
}

export function buildBusinessSummary({
  orders = [],
  privacyRequests = [],
  reviews = [],
  securityEvents = [],
  waitlist = [],
  subscribers = [],
  start = new Date(),
  end = new Date(),
  periodVisits = 0,
} = {}) {
  const startMs = start.getTime();
  const endMs = end.getTime();
  const approvedOrders = safeList(orders).filter((order) => order?.paymentStatus === 'approved');
  const paidOrdersPeriod = approvedOrders.filter((order) => {
    const timestamp = Date.parse(order?.paymentApprovedAt || order?.createdAt || '');
    return Number.isFinite(timestamp) && timestamp >= startMs && timestamp <= endMs;
  });
  const pendingDelivery = approvedOrders.filter((order) => order?.deliveryStatus !== 'sent');
  const failedDelivery = pendingDelivery.filter((order) => order?.deliveryStatus === 'failed');
  const pendingReviews = safeList(reviews).filter((review) => review?.status === 'pending').length;
  const pendingPrivacyRequests = safeList(privacyRequests).filter(
    (request) => request?.status === 'pending'
  ).length;

  const since24h = endMs - 24 * 60 * 60 * 1000;
  const securityFailures24h = safeList(securityEvents).filter((event) => {
    const timestamp = Date.parse(event?.at || '');
    return (
      Number.isFinite(timestamp) &&
      timestamp >= since24h &&
      (event?.outcome === 'fail' || event?.outcome === 'blocked')
    );
  }).length;

  const revenueMap = new Map();
  const orderCountByCurrency = new Map();
  for (const order of paidOrdersPeriod) {
    const currency = toText(order?.currency) || 'XOF';
    revenueMap.set(currency, (revenueMap.get(currency) || 0) + toNumber(order?.amount));
    orderCountByCurrency.set(currency, (orderCountByCurrency.get(currency) || 0) + 1);
  }
  const revenuePeriodByCurrency = [...revenueMap.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([currency, amount]) => ({ currency, amount: Math.round(amount) }));
  const averageOrderByCurrency = revenuePeriodByCurrency.map(({ currency, amount }) => ({
    currency,
    amount: Math.round(amount / Math.max(orderCountByCurrency.get(currency) || 1, 1)),
  }));
  const conversionRate =
    periodVisits > 0 ? round((paidOrdersPeriod.length / periodVisits) * 100) : 0;

  const actions = [];
  if (pendingDelivery.length > 0) {
    actions.push({
      key: 'deliveries',
      label: 'Commandes à livrer',
      hint:
        failedDelivery.length > 0
          ? `${failedDelivery.length} en échec d’envoi`
          : 'Paiement confirmé, e-mail d’accès à envoyer',
      count: pendingDelivery.length,
      href: '/admin/shop?tab=orders',
      tone: 'warn',
    });
  }
  if (pendingReviews > 0) {
    actions.push({
      key: 'reviews',
      label: 'Avis à modérer',
      hint: 'Avis clients en attente de validation',
      count: pendingReviews,
      href: '/admin/shop?tab=reviews',
      tone: 'warn',
    });
  }
  if (pendingPrivacyRequests > 0) {
    actions.push({
      key: 'privacy',
      label: 'Demandes RGPD en attente',
      hint: 'Export ou suppression de données acheteur',
      count: pendingPrivacyRequests,
      href: '/admin/security',
      tone: 'warn',
    });
  }
  if (securityFailures24h > 0) {
    actions.push({
      key: 'security',
      label: 'Événements de sécurité (24 h)',
      hint: 'Tentatives refusées ou bloquées',
      count: securityFailures24h,
      href: '/admin/security',
      tone: 'bad',
    });
  }

  return {
    business: {
      paidOrdersPeriod: paidOrdersPeriod.length,
      paidOrdersTotal: approvedOrders.length,
      pendingDelivery: pendingDelivery.length,
      failedDelivery: failedDelivery.length,
      revenuePeriodByCurrency,
      averageOrderByCurrency,
      conversionRate,
      pendingReviews,
      pendingPrivacyRequests,
      securityFailures24h,
      waitlistCount: safeList(waitlist).length,
      newsletterConfirmed: safeList(subscribers).filter(
        (subscriber) => subscriber?.status === 'active'
      ).length,
    },
    actions,
    badges: {
      shop: pendingDelivery.length + pendingReviews,
      security: pendingPrivacyRequests + securityFailures24h,
    },
  };
}
