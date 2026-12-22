import { PAGE_COPY, SITE } from '../src/seo/siteConfig.js';
import { SERVICES } from '../src/data/services.js';
import { localizePath, truncate } from '../src/seo/meta.js';
import { slugify } from '../src/utils/slug.js';

export const SEARCH_LIMITS = {
  query: 80,
  results: 30,
  description: 160,
};

const STOP_WORDS = new Set([
  'le', 'la', 'les', 'un', 'une', 'des', 'de', 'du', 'et', 'ou', 'pour', 'avec', 'dans',
  'the', 'a', 'an', 'and', 'or', 'for', 'with', 'to', 'of', 'in', 'on', 'my', 'mon', 'ma',
]);

export function normalizeSearchQuery(value) {
  return String(value == null ? '' : value)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SEARCH_LIMITS.query);
}

export function normalizeText(value) {
  return String(value == null ? '' : value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function queryTokens(query) {
  const tokens = normalizeText(query)
    .split(' ')
    .filter(Boolean)
    .filter((token) => !STOP_WORDS.has(token));
  return Array.from(new Set(tokens)).slice(0, 8);
}

function scoreEntry(tokens, { title = '', description = '', keywords = '' }) {
  if (tokens.length === 0) return 0;
  const titleText = normalizeText(title);
  const bodyText = normalizeText(`${description} ${keywords}`);
  const fullText = `${titleText} ${bodyText}`;

  for (const token of tokens) {
    if (!fullText.includes(token)) return 0;
  }

  let score = 0;
  for (const token of tokens) {
    if (titleText.includes(token)) score += 6;
    if (bodyText.includes(token)) score += 2;
  }
  return score;
}

function pageEntries(lang) {
  const english = lang === 'en';
  const copy = (kind) => PAGE_COPY[kind]?.[lang] || PAGE_COPY[kind]?.fr || {};

  const entries = [
    {
      type: 'page',
      title: english ? 'Home' : 'Accueil',
      description: SITE.description[lang] || SITE.description.fr,
      url: localizePath('/', lang),
      keywords: `${SITE.jobTitle[lang]} ${SITE.services[lang].map((item) => item.name).join(' ')}`,
    },
    {
      type: 'page',
      title: copy('about').title || (english ? 'About' : 'À propos'),
      description: copy('about').description || '',
      url: localizePath('/about', lang),
      keywords: 'parcours compétences expérience biographie',
    },
    {
      type: 'page',
      title: copy('services').title || 'Services',
      description: copy('services').description || '',
      url: localizePath('/services', lang),
    },
    {
      type: 'page',
      title: copy('pricing').title || (english ? 'Pricing' : 'Tarifs'),
      description: copy('pricing').description || '',
      url: localizePath('/tarifs', lang),
      keywords: 'prix budget devis tarif',
    },
    {
      type: 'page',
      title: copy('projects').title || (english ? 'Projects' : 'Projets'),
      description: copy('projects').description || '',
      url: localizePath('/projects', lang),
      keywords: 'portfolio réalisations travaux',
    },
    {
      type: 'page',
      title: copy('news').title || (english ? 'News' : 'Actualités'),
      description: copy('news').description || '',
      url: localizePath('/news', lang),
      keywords: 'blog articles veille tech',
    },
    {
      type: 'page',
      title: copy('shop').title || (english ? 'Shop' : 'Boutique'),
      description: copy('shop').description || '',
      url: localizePath('/boutique', lang),
      keywords: 'formations cours ressources produits packs',
    },
    {
      type: 'page',
      title: english ? 'Contact' : 'Contact',
      description: english
        ? 'Describe your project and get a free, detailed quote.'
        : 'Décrivez votre projet et recevez un devis gratuit et détaillé.',
      url: localizePath('/#contact', lang),
      keywords: 'devis email whatsapp message',
    },
  ];

  return entries.map((entry) => ({
    ...entry,
    description: truncate(entry.description, SEARCH_LIMITS.description),
  }));
}

function serviceEntries(lang) {
  return SERVICES.map((service) => {
    const copy = service[lang] || service.fr;
    return {
      type: 'service',
      title: copy.title,
      description: truncate(copy.tagline || copy.description || '', SEARCH_LIMITS.description),
      url: localizePath(`/services/${service.slug}`, lang),
      keywords: `${copy.shortTitle || ''} ${copy.tagline || ''} ${copy.description || ''}`,
    };
  });
}

export function searchStaticContent(query, lang = 'fr') {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return [];

  const candidates = [...serviceEntries(lang), ...pageEntries(lang)];

  return candidates
    .map((entry) => ({ entry, score: scoreEntry(tokens, entry) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title))
    .map(({ entry }) => ({
      type: entry.type,
      title: entry.title,
      description: entry.description,
      url: entry.url,
    }));
}

export function searchCatalogItems(items = [], query, lang = 'fr') {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return [];
  const seen = new Set();
  const results = [];

  for (const item of items) {
    if (!item || !item.slug) continue;
    const status = String(item.status || '');
    if (status && status !== 'published' && status !== 'coming_soon') continue;
    const key = `${item.type || 'product'}:${item.slug}`;
    if (seen.has(key)) continue;

    const score = scoreEntry(tokens, {
      title: item.title || '',
      description: item.subtitle || item.description || '',
      keywords: `${item.type === 'bundle' ? 'pack bundle lot formation' : 'formation cours produit'} ${(item.highlights || []).join(' ')} ${item.category || ''}`,
    });
    if (score <= 0) continue;

    seen.add(key);
    results.push({
      score,
      result: {
        type: item.type === 'bundle' ? 'bundle' : 'product',
        title: item.title,
        description: truncate(item.subtitle || item.description || '', SEARCH_LIMITS.description),
        url: localizePath(`/boutique/${item.slug}`, lang),
        price: Number(item.price) || 0,
        currency: item.currency || 'XOF',
        comingSoon: Boolean(item.comingSoon),
      },
    });
  }

  return results
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.result);
}

export function searchProjectItems(projects = [], query, lang = 'fr') {
  const tokens = queryTokens(query);
  if (tokens.length === 0) return [];
  const results = [];

  for (const project of projects) {
    if (!project || !project.title) continue;
    const score = scoreEntry(tokens, {
      title: project.title,
      description: project.description || '',
      keywords: project.category || '',
    });
    if (score <= 0) continue;
    results.push({
      score,
      result: {
        type: 'project',
        title: project.title,
        description: truncate(project.description || '', SEARCH_LIMITS.description),
        url: localizePath(`/projects/${slugify(project.slug || project.title || '')}`, lang),
        category: project.category || '',
      },
    });
  }

  return results
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.result);
}

/** Merge and rank results from every source, keeping a readable type mix. */
export function mergeSearchResults(groups = [], limit = SEARCH_LIMITS.results) {
  const seen = new Set();
  const merged = [];

  for (const group of groups) {
    for (const item of group || []) {
      if (!item?.url || !item?.title) continue;
      const key = `${item.type}:${item.url}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
      if (merged.length >= limit) return merged;
    }
  }

  return merged;
}
