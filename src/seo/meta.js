/**
 * Pure SEO helpers shared by the Edge middleware, the sitemap function and the
 * React <SEO> component. No DOM/Node APIs: this module runs in the browser, in
 * the Vercel Edge runtime and in Node scripts.
 */
import { LAST_UPDATED, PAGE_COPY, SITE } from './siteConfig.js';
import { SERVICES, getService } from '../data/services.js';
import { PRICING_FAQ, PRICING_PLANS } from '../data/pricing.js';
import { slugify } from '../utils/slug.js';

const LANGS = ['fr', 'en'];
const DEFAULT_LANG = 'fr';
const INDEXABLE_ROBOTS = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
const NOINDEX_ROBOTS = 'noindex, nofollow';

const SITEMAP_PAGES = [
  { rest: '/', changefreq: 'weekly', priority: '1.0' },
  { rest: '/about', changefreq: 'monthly', priority: '0.8' },
  { rest: '/services', changefreq: 'weekly', priority: '0.9' },
  { rest: '/tarifs', changefreq: 'monthly', priority: '0.8' },
  { rest: '/estimation', changefreq: 'monthly', priority: '0.8' },
  { rest: '/projects', changefreq: 'weekly', priority: '0.8' },
  { rest: '/news', changefreq: 'weekly', priority: '0.7' },
  { rest: '/boutique', changefreq: 'weekly', priority: '0.9' },
  { rest: '/cgv', changefreq: 'yearly', priority: '0.3' },
  { rest: '/mentions-legales', changefreq: 'yearly', priority: '0.3' },
  { rest: '/confidentialite', changefreq: 'yearly', priority: '0.3' },
];

export function isSupportedLang(lang) {
  return LANGS.includes(lang);
}

export function splitLang(pathname = '/') {
  const match = pathname.match(/^\/(fr|en)(?=\/|$)/);
  if (!match) return { lang: null, rest: pathname || '/' };
  return { lang: match[1], rest: pathname.slice(match[0].length) || '/' };
}

export function localizePath(rest = '/', lang = DEFAULT_LANG) {
  const target = isSupportedLang(lang) ? lang : DEFAULT_LANG;
  const clean = rest && rest !== '/' ? `/${String(rest).replace(/^\/+/, '')}` : '';
  return `/${target}${clean}`;
}

export function absoluteUrl(path = '/') {
  if (/^https?:\/\//i.test(path)) return path;
  return new URL(path.startsWith('/') ? path : `/${path}`, SITE.url).href;
}

/** Identify the logical page behind a URL. */
export function resolvePage(pathname = '/') {
  const { lang: pathLang, rest: rawRest } = splitLang(pathname);
  let rest = rawRest || '/';
  if (rest.length > 1) rest = rest.replace(/\/+$/, '') || '/';

  const segments = rest.split('/').filter(Boolean);
  const lang = pathLang || DEFAULT_LANG;

  if (segments.length === 0) return { lang, rest: '/', kind: 'home', slug: null };

  if (segments[0] === 'boutique') {
    if (!segments[1]) return { lang, rest, kind: 'shop', slug: null };
    if (segments[1] === 'succes') return { lang, rest, kind: 'success', slug: null };
    return { lang, rest, kind: 'product', slug: segments[1] };
  }

  if (segments[0] === 'services') {
    if (!segments[1]) return { lang, rest, kind: 'services', slug: null };
    return { lang, rest, kind: 'service', slug: segments[1] };
  }

  if (segments[0] === 'projects') {
    if (!segments[1]) return { lang, rest, kind: 'projects', slug: null };
    return { lang, rest, kind: 'project', slug: segments[1] };
  }

  const map = {
    about: 'about',
    news: 'news',
    recherche: 'search',
    tarifs: 'pricing',
    estimation: 'estimation',
    panier: 'cart',
    cgv: 'cgv',
    'mentions-legales': 'mentions',
    confidentialite: 'privacy',
  };

  const kind = map[segments[0]];
  return kind
    ? { lang, rest, kind, slug: null }
    : { lang, rest, kind: 'notfound', slug: null };
}

function copyFor(kind, lang) {
  const resolvedKind = kind === 'project' ? 'projects' : kind;
  const entry = PAGE_COPY[resolvedKind] || PAGE_COPY.notfound;
  return entry[lang] || entry.fr;
}

export function truncate(text, max = 160) {
  const value = String(text || '').replace(/\s+/g, ' ').trim();
  if (value.length <= max) return value;
  const cut = value.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

export function canonicalFor(page, product = null) {
  if (page.kind === 'product') {
    return absoluteUrl(localizePath(`/boutique/${product?.slug || page.slug || ''}`, page.lang));
  }
  if (page.kind === 'service') {
    return absoluteUrl(localizePath(`/services/${page.slug || ''}`, page.lang));
  }
  return absoluteUrl(localizePath(page.rest, page.lang));
}

export function buildMeta(
  pathname,
  { products = [], productsReady = true, lastmod = LAST_UPDATED } = {}
) {
  const page = resolvePage(pathname);
  const { lang, kind } = page;
  const product =
    kind === 'product'
      ? products.find((item) => String(item.slug) === String(page.slug)) || null
      : null;
  const service = kind === 'service' ? getService(page.slug) : null;

  // A product page is only noindexed when the catalogue was actually loaded
  // and the slug is missing. If the catalogue call failed, keep the page
  // indexable rather than deindexing a real product during an outage.
  const missingProduct = kind === 'product' && productsReady && !product;
  const missingService = kind === 'service' && !service;

  const copy = copyFor(kind, lang);
  let title;
  let description;

  if (kind === 'home') {
    title = SITE.title[lang];
    description = copy.description || SITE.description[lang];
  } else if (kind === 'service') {
    const serviceCopy = service ? service[lang] || service.fr : null;
    title = `${serviceCopy?.title || copy.title} | ${SITE.name}`;
    description = truncate(
      serviceCopy?.description || serviceCopy?.tagline || copy.description || SITE.description[lang],
      160
    );
  } else if (kind === 'product') {
    title = product ? `${product.title} | ${SITE.name}` : `${copy.title} | ${SITE.name}`;
    description = truncate(
      product?.subtitle || product?.description || copy.description || SITE.description[lang],
      160
    );
  } else {
    title = `${copy.title} | ${SITE.name}`;
    description = truncate(copy.description || SITE.description[lang], 160);
  }

  const canonical = canonicalFor(page, product);
  const pageTitle =
    kind === 'home'
      ? SITE.title[lang]
      : product?.title || (kind === 'service' ? service?.[lang]?.title || service?.fr?.title : null) || copy.title;
  const ogCardSubtitle =
    kind === 'product'
      ? product?.subtitle || product?.description || copy.description || SITE.description[lang]
      : kind === 'service'
        ? service?.[lang]?.tagline || service?.[lang]?.description || copy.description || SITE.description[lang]
        : copy.description || SITE.description[lang];
  const dynamicImageParams = new URLSearchParams({
    title: String(pageTitle || SITE.name),
    subtitle: String(ogCardSubtitle || SITE.description[lang]),
    lang,
    kind,
  });
  const dynamicImage = absoluteUrl(`/api/og?${dynamicImageParams.toString()}`);
  const image = product?.image ? absoluteUrl(product.image) : dynamicImage;
  const noindex = Boolean(
    copy.noindex ||
      kind === 'notfound' ||
      kind === 'success' ||
      kind === 'cart' ||
      missingProduct ||
      missingService
  );

  return {
    lang,
    kind,
    product,
    title,
    description,
    canonical,
    image,
    imageWidth: product?.image ? null : 1200,
    imageHeight: product?.image ? null : 630,
    imageAlt: product?.title || `${SITE.name} — ${SITE.jobTitle[lang]}`,
    ogType: kind === 'product' ? 'product' : kind === 'news' ? 'article' : 'website',
    robots: noindex ? NOINDEX_ROBOTS : INDEXABLE_ROBOTS,
    noindex,
    alternateFr: absoluteUrl(localizePath(page.rest, 'fr')),
    alternateEn: absoluteUrl(localizePath(page.rest, 'en')),
    alternateDefault: absoluteUrl(localizePath(page.rest, 'fr')),
    lastmod,
    jsonLd: buildJsonLdGraph(page, { product, description, title }),
  };
}

function postalAddress() {
  return {
    '@type': 'PostalAddress',
    streetAddress: SITE.address.street,
    addressLocality: SITE.address.locality,
    addressRegion: SITE.address.region,
    addressCountry: SITE.address.country,
  };
}

function personNode(lang) {
  return {
    '@type': 'Person',
    '@id': `${SITE.url}/#person`,
    name: SITE.name,
    alternateName: SITE.alternateName,
    url: absoluteUrl(localizePath('/', lang)),
    image: absoluteUrl(SITE.logo),
    jobTitle: SITE.jobTitle[lang],
    email: `mailto:${SITE.email}`,
    telephone: SITE.phone,
    address: postalAddress(),
    sameAs: SITE.socials.map((social) => social.url),
    knowsLanguage: ['fr', 'en'],
    worksFor: { '@id': `${SITE.url}/#business` },
  };
}

function websiteNode() {
  return {
    '@type': 'WebSite',
    '@id': `${SITE.url}/#website`,
    url: `${SITE.url}/`,
    name: SITE.name,
    inLanguage: ['fr', 'en'],
    publisher: { '@id': `${SITE.url}/#person` },
  };
}

function businessNode(lang) {
  return {
    '@type': 'ProfessionalService',
    '@id': `${SITE.url}/#business`,
    name: SITE.name,
    url: absoluteUrl(localizePath('/', lang)),
    image: absoluteUrl(SITE.logo),
    description: SITE.description[lang],
    priceRange: SITE.priceRange,
    email: SITE.email,
    telephone: SITE.phone,
    address: postalAddress(),
    areaServed: SITE.areaServed.map((name) => ({ '@type': 'Place', name })),
    availableLanguage: ['French', 'English'],
    founder: { '@id': `${SITE.url}/#person` },
    sameAs: SITE.socials.map((social) => social.url),
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: lang === 'en' ? 'Digital services' : 'Services numériques',
      itemListElement: SITE.services[lang].map((service) => ({
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          name: service.name,
          description: service.description,
        },
      })),
    },
  };
}

function breadcrumbNode(page, label) {
  const homeUrl = absoluteUrl(localizePath('/', page.lang));
  const items = [{ name: page.lang === 'en' ? 'Home' : 'Accueil', item: homeUrl }];

  if (page.kind === 'service') {
    items.push({
      name: page.lang === 'en' ? 'Services' : 'Services',
      item: absoluteUrl(localizePath('/services', page.lang)),
    });
  }

  items.push({ name: label, item: canonicalFor(page) });

  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((entry, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: entry.name,
      item: entry.item,
    })),
  };
}

export function buildJsonLdGraph(page, { product = null, description = '', title = '' } = {}) {
  const { lang, kind } = page;
  const canonical = canonicalFor(page, product);
  const copy = copyFor(kind, lang);
  const graph = [personNode(lang), websiteNode(), businessNode(lang)];

  const webPage = {
    '@type': kind === 'about' ? 'ProfilePage' : 'WebPage',
    '@id': `${canonical}#webpage`,
    url: canonical,
    name: title || (kind === 'home' ? SITE.title[lang] : `${copy.title} | ${SITE.name}`),
    description: description || copy.description || SITE.description[lang],
    inLanguage: lang,
    isPartOf: { '@id': `${SITE.url}/#website` },
    about: { '@id': `${SITE.url}/#person` },
    primaryImageOfPage: { '@type': 'ImageObject', url: absoluteUrl(SITE.logo) },
    dateModified: LAST_UPDATED,
  };
  graph.push(webPage);

  if (kind !== 'home') {
    const label =
      kind === 'product'
        ? product?.title || copy.title
        : kind === 'service'
          ? (getService(page.slug)?.[lang]?.title || getService(page.slug)?.fr?.title || copy.title)
          : copy.title;
    graph.push(breadcrumbNode(page, label));
  }

  if (kind === 'about') {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${canonical}#faq`,
      mainEntity: SITE.faq[lang].map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
      })),
    });
  }

  if (kind === 'service') {
    const service = getService(page.slug);
    const serviceCopy = service ? service[lang] || service.fr : null;
    if (serviceCopy) {
      graph.push({
        '@type': 'Service',
        '@id': `${canonical}#service`,
        name: serviceCopy.title,
        description: serviceCopy.description,
        serviceType: serviceCopy.title,
        url: canonical,
        inLanguage: lang,
        provider: { '@id': `${SITE.url}/#business` },
        areaServed: SITE.areaServed.map((name) => ({ '@type': 'Place', name })),
        availableLanguage: ['French', 'English'],
        offers: {
          '@type': 'Offer',
          url: canonical,
          priceCurrency: 'XOF',
          availability: 'https://schema.org/InStock',
          seller: { '@id': `${SITE.url}/#business` },
        },
      });

      graph.push({
        '@type': 'FAQPage',
        '@id': `${canonical}#faq`,
        mainEntity: serviceCopy.faq.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      });
    }
  }

  if (kind === 'pricing') {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${canonical}#faq`,
      mainEntity: (PRICING_FAQ[lang] || PRICING_FAQ.fr).map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
      })),
    });

    graph.push({
      '@type': 'ItemList',
      '@id': `${canonical}#offers`,
      name: lang === 'en' ? 'Pricing' : 'Tarifs',
      itemListElement: PRICING_PLANS.map((plan, index) => {
        const p = plan[lang] || plan.fr;
        return {
          '@type': 'ListItem',
          position: index + 1,
          item: {
            '@type': 'Service',
            name: p.name,
            description: p.forWho,
            provider: { '@id': `${SITE.url}/#business` },
          },
        };
      }),
    });
  }

  if (kind === 'product' && product) {
    const availability = product.comingSoon
      ? 'https://schema.org/PreOrder'
      : 'https://schema.org/InStock';
    const offer = {
      '@type': 'Offer',
      url: canonical,
      price: product.price,
      priceCurrency: product.currency || 'XOF',
      availability,
      seller: { '@id': `${SITE.url}/#business` },
    };

    const faq = Array.isArray(product.faq) ? product.faq.filter((item) => item?.question && item?.answer) : [];
    const productNode =
      product.type === 'bundle'
        ? {
            '@type': 'Product',
            '@id': `${canonical}#product`,
            name: product.title,
            description: product.description || product.subtitle || '',
            url: canonical,
            image: product.image ? absoluteUrl(product.image) : absoluteUrl(SITE.logo),
            brand: { '@id': `${SITE.url}/#business` },
            category: 'Bundle',
            offers: offer,
            isRelatedTo: (Array.isArray(product.includes) ? product.includes : []).map((item) => ({
              '@type': 'Course',
              name: item.title,
              url: absoluteUrl(localizePath(`/boutique/${item.slug}`, lang)),
            })),
          }
        : {
            '@type': 'Course',
            '@id': `${canonical}#course`,
            name: product.title,
            description: product.description || product.subtitle || '',
            url: canonical,
            image: product.image ? absoluteUrl(product.image) : absoluteUrl(SITE.logo),
            inLanguage: lang,
            provider: { '@id': `${SITE.url}/#business` },
            instructor: { '@id': `${SITE.url}/#person` },
            offers: offer,
            hasCourseInstance: {
              '@type': 'CourseInstance',
              courseMode: 'online',
              courseWorkload: product.duration || undefined,
            },
          };

    // Reviews are only included when they come from verified, approved buyers.
    // Google forbids self-serving or fabricated review markup.
    const rating = product.rating;
    if (rating && Number(rating.count) > 0 && Number(rating.average) > 0) {
      productNode.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: Number(rating.average),
        reviewCount: Number(rating.count),
        bestRating: 5,
        worstRating: 1,
      };

      const snippets = (Array.isArray(product.reviews) ? product.reviews : [])
        .filter((review) => review && Number(review.rating) >= 1)
        .slice(0, 5)
        .map((review) => ({
          '@type': 'Review',
          author: { '@type': 'Person', name: review.author || 'Acheteur vérifié' },
          reviewRating: {
            '@type': 'Rating',
            ratingValue: Number(review.rating),
            bestRating: 5,
            worstRating: 1,
          },
          ...(review.comment ? { reviewBody: review.comment } : {}),
          ...(review.createdAt ? { datePublished: review.createdAt } : {}),
        }));

      if (snippets.length > 0) productNode.review = snippets;
    }

    graph.push(productNode);

    if (faq.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        '@id': `${canonical}#faq`,
        mainEntity: faq.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      });
    }
  }

  if (kind === 'projects' || kind === 'news' || kind === 'shop') {
    graph.push({
      '@type': 'CollectionPage',
      '@id': `${canonical}#collection`,
      url: canonical,
      name: `${copy.title} | ${SITE.name}`,
      description: copy.description,
      inLanguage: lang,
      isPartOf: { '@id': `${SITE.url}/#website` },
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/"/g, '&quot;');
}

function renderMetaTags(meta) {
  const json = JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c');
  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeAttr(meta.description)}" />`,
    `<meta name="robots" content="${escapeAttr(meta.robots)}" />`,
    `<meta name="author" content="${escapeAttr(SITE.name)}" />`,
    `<link rel="canonical" href="${escapeAttr(meta.canonical)}" />`,
    `<link rel="alternate" hrefLang="fr" href="${escapeAttr(meta.alternateFr)}" />`,
    `<link rel="alternate" hrefLang="en" href="${escapeAttr(meta.alternateEn)}" />`,
    `<link rel="alternate" hrefLang="x-default" href="${escapeAttr(meta.alternateDefault)}" />`,
    `<link rel="alternate" type="application/rss+xml" title="${escapeAttr(`${SITE.name} — Actualités`)}" href="${escapeAttr(absoluteUrl('/rss.xml'))}" />`,
    `<meta property="og:type" content="${escapeAttr(meta.ogType)}" />`,
    `<meta property="og:site_name" content="${escapeAttr(SITE.name)}" />`,
    `<meta property="og:locale" content="${meta.lang === 'en' ? 'en_US' : 'fr_FR'}" />`,
    `<meta property="og:locale:alternate" content="${meta.lang === 'en' ? 'fr_FR' : 'en_US'}" />`,
    `<meta property="og:url" content="${escapeAttr(meta.canonical)}" />`,
    `<meta property="og:title" content="${escapeAttr(meta.title)}" />`,
    `<meta property="og:description" content="${escapeAttr(meta.description)}" />`,
    `<meta property="og:image" content="${escapeAttr(meta.image)}" />`,
    `<meta property="og:image:alt" content="${escapeAttr(meta.imageAlt)}" />`,
    ...(meta.imageWidth
      ? [`<meta property="og:image:width" content="${meta.imageWidth}" />`]
      : []),
    ...(meta.imageHeight
      ? [`<meta property="og:image:height" content="${meta.imageHeight}" />`]
      : []),
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeAttr(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeAttr(meta.image)}" />`,
    `<meta name="twitter:image:alt" content="${escapeAttr(meta.imageAlt)}" />`,
    `<script type="application/ld+json" id="seo-jsonld">${json}</script>`,
  ];

  return tags.join('\n    ');
}

/**
 * Replace everything between the `<!--seo:start-->` / `<!--seo:end-->` markers
 * in an HTML shell. Falls back to injecting before </head>.
 */
export function injectMeta(html, meta) {
  const block = `<!--seo:start-->\n    ${renderMetaTags(meta)}\n    <!--seo:end-->`;
  const marker = /<!--\s*seo:start\s*-->[\s\S]*?<!--\s*seo:end\s*-->/i;
  const localized =
    meta?.lang && /<html\s+lang="[^"]*"/i.test(html)
      ? html.replace(/<html\s+lang="[^"]*"/i, `<html lang="${escapeAttr(meta.lang)}"`)
      : html;

  if (marker.test(localized)) return localized.replace(marker, block);
  return localized.replace('</head>', `    ${block}\n  </head>`);
}

function escapeXml(value) {
  return escapeHtml(value).replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function sitemapEntries(rest, { changefreq, priority, lastmod }) {
  const fr = absoluteUrl(localizePath(rest, 'fr'));
  const en = absoluteUrl(localizePath(rest, 'en'));

  // Google expects one <url> entry per language version, each listing every
  // alternate (including itself) and an x-default.
  return [fr, en].map((loc) =>
    [
      '  <url>',
      `    <loc>${escapeXml(loc)}</loc>`,
      `    <lastmod>${escapeXml(lastmod)}</lastmod>`,
      `    <changefreq>${changefreq}</changefreq>`,
      `    <priority>${priority}</priority>`,
      `    <xhtml:link rel="alternate" hreflang="fr" href="${escapeXml(fr)}" />`,
      `    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(en)}" />`,
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(fr)}" />`,
      '  </url>',
    ].join('\n')
  );
}

/** Build a complete sitemap including published shop products and pre-sales. */
export function buildSitemapXml(
  products = [],
  { lastmod = LAST_UPDATED, projects = [] } = {}
) {
  const urls = SITEMAP_PAGES.flatMap((page) => sitemapEntries(page.rest, { ...page, lastmod }));

  SERVICES.forEach((service) => {
    urls.push(
      ...sitemapEntries(`/services/${service.slug}`, {
        changefreq: 'monthly',
        priority: '0.8',
        lastmod,
      })
    );
  });

  const seenProjects = new Set();
  (Array.isArray(projects) ? projects : []).forEach((project) => {
    if (!project || !project.title) return;
    const slug = slugify(project.slug || project.title || '');
    if (!slug || seenProjects.has(slug)) return;
    seenProjects.add(slug);
    urls.push(
      ...sitemapEntries(`/projects/${slug}`, {
        changefreq: 'monthly',
        priority: '0.7',
        lastmod,
      })
    );
  });

  const seen = new Set();
  products
    .filter(
      (product) =>
        product &&
        (product.status === 'published' || product.status === 'coming_soon') &&
        product.slug
    )
    .forEach((product) => {
      if (seen.has(product.slug)) return;
      seen.add(product.slug);
      urls.push(
        ...sitemapEntries(`/boutique/${product.slug}`, {
          changefreq: product.status === 'coming_soon' ? 'weekly' : 'monthly',
          priority: product.status === 'coming_soon' ? '0.6' : '0.7',
          lastmod,
        })
      );
    });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

export const SEO_CONSTANTS = {
  LANGS,
  DEFAULT_LANG,
  INDEXABLE_ROBOTS,
  NOINDEX_ROBOTS,
};
