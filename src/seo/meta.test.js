import { describe, expect, it } from 'vitest';
import {
  absoluteUrl,
  buildJsonLdGraph,
  buildMeta,
  buildSitemapXml,
  canonicalFor,
  injectMeta,
  resolvePage,
  truncate,
} from './meta.js';
import { SITE } from './siteConfig.js';

const product = {
  slug: 'react-de-zero',
  title: 'React de zéro',
  subtitle: 'Apprendre React par la pratique',
  description: 'Une formation complète pour construire des interfaces modernes.',
  status: 'published',
  price: 15000,
  currency: 'XOF',
  image: '/images/react.jpg',
};

describe('resolvePage', () => {
  it('detects supported languages and page kinds', () => {
    expect(resolvePage('/fr')).toMatchObject({ lang: 'fr', kind: 'home' });
    expect(resolvePage('/en/about')).toMatchObject({ lang: 'en', kind: 'about' });
    expect(resolvePage('/fr/boutique/react-de-zero')).toMatchObject({
      lang: 'fr',
      kind: 'product',
      slug: 'react-de-zero',
    });
    expect(resolvePage('/en/boutique/succes')).toMatchObject({ kind: 'success' });
    expect(resolvePage('/fr/mentions-legales')).toMatchObject({ kind: 'mentions' });
    expect(resolvePage('/fr/estimation')).toMatchObject({ lang: 'fr', kind: 'estimation' });
    expect(resolvePage('/en/panier')).toMatchObject({ lang: 'en', kind: 'cart' });
    expect(resolvePage('/fr/projects/shoes-landing-page')).toMatchObject({
      lang: 'fr',
      kind: 'project',
      slug: 'shoes-landing-page',
    });
  });

  it('noindexes the cart page and exposes estimator copy', () => {
    expect(buildMeta('/fr/panier').noindex).toBe(true);
    expect(buildMeta('/en/panier').noindex).toBe(true);

    const estimation = buildMeta('/fr/estimation');
    expect(estimation.noindex).toBe(false);
    expect(estimation.title).toContain('Estimateur');
    expect(estimation.canonical).toBe(`${SITE.url}/fr/estimation`);

    const project = buildMeta('/fr/projects/shoes-landing-page');
    expect(project.title).toContain('Projets');
  });

  it('defaults to French for unprefixed paths', () => {
    expect(resolvePage('/recherche')).toMatchObject({ lang: 'fr', kind: 'search' });
    expect(resolvePage('/en/recherche')).toMatchObject({ lang: 'en', kind: 'search' });
  });

  it('noindexes the search page and exposes a dynamic Open Graph image', () => {
    const meta = buildMeta('/fr/recherche');
    expect(meta.kind).toBe('search');
    expect(meta.noindex).toBe(true);
    expect(meta.image).toContain('/api/og?');
    expect(meta.imageWidth).toBe(1200);
    expect(meta.imageHeight).toBe(630);
  });

  it('adds the RSS alternate link to injected metadata', () => {
    const html = injectMeta('<head><!--seo:start--><!--seo:end--></head>', buildMeta('/fr/news'));
    expect(html).toContain('type="application/rss+xml"');
    expect(html).toContain(`${SITE.url}/rss.xml`);
  });

  it('defaults to French for unprefixed paths', () => {
    expect(resolvePage('/about')).toMatchObject({ lang: 'fr', kind: 'about' });
  });

  it('marks unknown routes as not found', () => {
    expect(resolvePage('/fr/unknown')).toMatchObject({ kind: 'notfound' });
  });
});

describe('buildMeta', () => {
  it('builds the home metadata with localized alternates', () => {
    const meta = buildMeta('/fr');
    expect(meta.title).toBe(SITE.title.fr);
    expect(meta.canonical).toBe(`${SITE.url}/fr`);
    expect(meta.alternateFr).toBe(`${SITE.url}/fr`);
    expect(meta.alternateEn).toBe(`${SITE.url}/en`);
    expect(meta.noindex).toBe(false);
  });

  it('builds product metadata and Course structured data', () => {
    const meta = buildMeta('/fr/boutique/react-de-zero', { products: [product] });
    expect(meta.title).toBe(`React de zéro | ${SITE.name}`);
    expect(meta.canonical).toBe(`${SITE.url}/fr/boutique/react-de-zero`);
    expect(meta.ogType).toBe('product');

    const course = meta.jsonLd['@graph'].find((node) => node['@type'] === 'Course');
    expect(course).toBeTruthy();
    expect(course.offers.price).toBe(15000);
    expect(course.offers.priceCurrency).toBe('XOF');
  });

  it('noindexes unknown products and confirmation pages', () => {
    expect(buildMeta('/fr/boutique/unknown', { products: [] }).noindex).toBe(true);
    // Catalogue outage: keep the page indexable instead of deindexing it.
    expect(
      buildMeta('/fr/boutique/react-de-zero', { products: [], productsReady: false }).noindex
    ).toBe(false);
    expect(buildMeta('/fr/boutique/succes').noindex).toBe(true);
    expect(buildMeta('/fr/unknown').noindex).toBe(true);
  });

  it('adds FAQ structured data on the about page', () => {
    const meta = buildMeta('/en/about');
    const faq = meta.jsonLd['@graph'].find((node) => node['@type'] === 'FAQPage');
    expect(faq.mainEntity).toHaveLength(SITE.faq.en.length);
  });
});

describe('sitemap', () => {
  it('includes both language versions and published products', () => {
    const xml = buildSitemapXml([
      product,
      { slug: 'draft', title: 'Draft', status: 'draft' },
    ]);

    expect(xml).toContain(`<loc>${SITE.url}/fr/about</loc>`);
    expect(xml).toContain(`<loc>${SITE.url}/en/about</loc>`);
    expect(xml).toContain(`hreflang="x-default"`);
    expect(xml).toContain(`${SITE.url}/fr/boutique/react-de-zero`);
    expect(xml).not.toContain('/boutique/draft');
  });

  it('includes project case study pages in the sitemap', () => {
    const xml = buildSitemapXml([], {
      projects: [
        { id: 'p1', title: 'Shoes Landing Page' },
        { id: 'p2', slug: 'custom-slug', title: 'Autre' },
        { id: 'p3', title: '' },
        { id: 'p4', title: 'Shoes Landing Page' },
      ],
    });

    expect(xml).toContain(`${SITE.url}/fr/projects/shoes-landing-page`);
    expect(xml).toContain(`${SITE.url}/en/projects/shoes-landing-page`);
    expect(xml).toContain(`${SITE.url}/fr/projects/custom-slug`);
    expect(xml).not.toContain('/projects/p3');
    expect(
      xml.split(`<loc>${SITE.url}/fr/projects/shoes-landing-page</loc>`).length - 1
    ).toBe(1);
  });
});

describe('helpers', () => {
  it('builds absolute URLs and truncates descriptions', () => {
    expect(absoluteUrl('/fr/about')).toBe(`${SITE.url}/fr/about`);
    expect(absoluteUrl('https://example.com/x')).toBe('https://example.com/x');
    expect(truncate('a'.repeat(200), 20)).toHaveLength(21);
  });

  it('injects metadata inside the marked block', () => {
    const html = '<head><!--seo:start--><!--seo:end--></head>';
    const meta = buildMeta('/fr');
    const output = injectMeta(html, meta);

    expect(output).toContain(`<title>${SITE.title.fr.replace(/&/g, '&amp;')}</title>`);
    expect(output).toContain(`rel="canonical" href="${SITE.url}/fr"`);
    expect(output).toContain('application/ld+json');
    expect(output).not.toContain('<!--seo:start--><!--seo:end-->');

    const english = injectMeta('<html lang="fr"><head><!--seo:start--><!--seo:end--></head>', buildMeta('/en'));
    expect(english).toContain('<html lang="en">');
    expect(english).toContain(`<link rel="canonical" href="${SITE.url}/en" />`);
  });

  it('keeps canonical URLs for product aliases', () => {
    const page = resolvePage('/fr/boutique/42');
    expect(canonicalFor(page, product)).toBe(`${SITE.url}/fr/boutique/react-de-zero`);
  });
});

const REVIEWED_PRODUCT = {
  ...product,
  id: 'p1',
  type: 'product',
  faq: [
    { question: 'Comment accéder ?', answer: 'Par e-mail après paiement.' },
    { question: 'Puis-je payer en plusieurs fois ?', answer: 'Non.' },
  ],
  rating: { average: 4.5, count: 2 },
  reviews: [
    {
      id: 'r1',
      productId: 'p1',
      rating: 5,
      comment: 'Très clair.',
      author: 'Awa',
      createdAt: '2026-12-01T10:00:00.000Z',
    },
    {
      id: 'r2',
      productId: 'p1',
      rating: 4,
      comment: '',
      author: 'Koffi',
      createdAt: '2026-12-02T10:00:00.000Z',
    },
  ],
};

function graphFor(entry) {
  const page = resolvePage(`/fr/boutique/${entry.slug}`);
  return buildJsonLdGraph(page, {
    product: entry,
    title: entry.title,
    description: entry.subtitle,
  })['@graph'];
}

describe('product structured data', () => {
  it('adds verified aggregate ratings and review snippets', () => {
    const graph = graphFor(REVIEWED_PRODUCT);
    const course = graph.find((node) => node['@type'] === 'Course');

    expect(course.aggregateRating).toMatchObject({
      ratingValue: 4.5,
      reviewCount: 2,
      bestRating: 5,
      worstRating: 1,
    });
    expect(course.review).toHaveLength(2);
    expect(course.review[0].reviewRating.ratingValue).toBe(5);
    expect(course.review[1].reviewBody).toBeUndefined();
  });

  it('adds a FAQPage only when the product has its own FAQ', () => {
    const graph = graphFor(REVIEWED_PRODUCT);
    const faq = graph.find((node) => node['@type'] === 'FAQPage');
    expect(faq.mainEntity).toHaveLength(2);
    expect(faq.mainEntity[0].name).toBe('Comment accéder ?');

    const noFaq = graphFor({ ...REVIEWED_PRODUCT, faq: [] });
    expect(noFaq.some((node) => node['@type'] === 'FAQPage')).toBe(false);
  });

  it('omits ratings when there is no approved review', () => {
    const graph = graphFor({ ...REVIEWED_PRODUCT, rating: null, reviews: [] });
    const course = graph.find((node) => node['@type'] === 'Course');
    expect(course.aggregateRating).toBeUndefined();
    expect(course.review).toBeUndefined();
  });

  it('keeps bundle pages on Product schema with their FAQ', () => {
    const bundle = {
      ...REVIEWED_PRODUCT,
      type: 'bundle',
      includes: [{ id: 'p1', title: 'Créer', slug: 'creer' }],
      rating: null,
      reviews: [],
    };
    const graph = graphFor(bundle);
    expect(graph.some((node) => node['@type'] === 'Product')).toBe(true);
    expect(graph.some((node) => node['@type'] === 'FAQPage')).toBe(true);
  });
});

describe('review-aware metadata', () => {
  it('indexes a published product page with its FAQ and reviews', () => {
    const meta = buildMeta('/fr/boutique/react-de-zero', {
      products: [REVIEWED_PRODUCT],
      productsReady: true,
    });
    expect(meta.noindex).toBe(false);
    expect(meta.title).toContain(REVIEWED_PRODUCT.title);
    expect(JSON.stringify(meta.jsonLd)).toContain('AggregateRating');
    expect(JSON.stringify(meta.jsonLd)).toContain('FAQPage');
  });

  it('noindexes an unknown product when the catalogue loaded successfully', () => {
    const meta = buildMeta('/fr/boutique/inconnu', {
      products: [REVIEWED_PRODUCT],
      productsReady: true,
    });
    expect(meta.noindex).toBe(true);
  });
});
