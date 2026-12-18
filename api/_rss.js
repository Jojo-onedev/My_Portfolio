/**
 * RSS 2.0 feed for the news page.
 *
 * The public news page aggregates articles from dev.to by tag; the feed reuses
 * the same source so `/rss.xml` always mirrors the visible news without adding
 * a database table or personal data collection.
 */
const DEVTO_TAGS = ['javascript', 'react', 'webdev'];
const PER_TAG = 10;
const MAX_ITEMS = 30;
const FETCH_TIMEOUT_MS = 5000;

function escapeXml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function stripHtml(value) {
  return String(value == null ? '' : value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toDate(value, fallback = new Date()) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date;
}

function normalizeArticle(article = {}) {
  const url = String(article.url || article.canonical_url || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) return null;
  const title = stripHtml(article.title || '').slice(0, 200) || 'Sans titre';
  const description = stripHtml(
    article.description || article.excerpt || article.title || ''
  ).slice(0, 320);
  const tags = Array.isArray(article.tag_list)
    ? article.tag_list
    : String(article.tag_list || '')
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean);

  return {
    id: String(article.id || url),
    title,
    description,
    url,
    publishedAt: toDate(article.published_at || article.published_timestamp || Date.now()).toISOString(),
    author: stripHtml(article.user?.name || article.user?.username || 'Jonathan Bationo'),
    tags,
  };
}

export function sortFeedArticles(articles = [], limit = MAX_ITEMS) {
  const seen = new Set();
  return articles
    .map(normalizeArticle)
    .filter(Boolean)
    .filter((article) => {
      const key = article.url;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, limit);
}

export function buildRssXml(articles = [], { siteUrl = 'https://bationojonathan.me' } = {}) {
  const items = sortFeedArticles(articles);
  const lastBuildDate = items.length > 0
    ? new Date(items[0].publishedAt).toUTCString()
    : new Date().toUTCString();
  const feedUrl = `${siteUrl}/rss.xml`;

  const itemXml = items.map((item) => {
    const categories = item.tags
      .slice(0, 5)
      .map((tag) => `      <category>${escapeXml(tag)}</category>`)
      .join('\n');
    return [
      '    <item>',
      `      <title>${escapeXml(item.title)}</title>`,
      `      <link>${escapeXml(item.url)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(item.url)}</guid>`,
      `      <description>${escapeXml(item.description)}</description>`,
      `      <pubDate>${escapeXml(new Date(item.publishedAt).toUTCString())}</pubDate>`,
      `      <dc:creator>${escapeXml(item.author)}</dc:creator>`,
      categories,
      '    </item>',
    ]
      .filter(Boolean)
      .join('\n');
  }).join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '  <channel>',
    '    <title>Jonathan Bationo — Actualités &amp; veille tech</title>',
    `    <link>${escapeXml(`${siteUrl}/fr/news`)}</link>`,
    `    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
    '    <description>Articles, veille et retours d’expérience sur le développement web, React, le design et les outils numériques.</description>',
    '    <language>fr</language>',
    `    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>`,
    `    <generator>${escapeXml(`${siteUrl}/`)}</generator>`,
    itemXml,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

async function fetchTag(tag) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(
      `https://dev.to/api/articles?tag=${encodeURIComponent(tag)}&per_page=${PER_TAG}`,
      { headers: { accept: 'application/json' }, signal: controller.signal }
    );
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function collectFeedArticles(tags = DEVTO_TAGS) {
  const groups = await Promise.all(tags.map((tag) => fetchTag(tag)));
  return sortFeedArticles(groups.flat());
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', ['GET', 'HEAD']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let articles = [];
  try {
    articles = await collectFeedArticles();
  } catch (error) {
    console.error('RSS feed: unable to load articles:', error?.message || error);
  }

  const siteUrl = String(process.env.SITE_URL || 'https://bationojonathan.me').replace(/\/+$/, '');
  const xml = buildRssXml(articles, { siteUrl });

  res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=1800, stale-while-revalidate=86400');
  return res.status(200).send(xml);
}
