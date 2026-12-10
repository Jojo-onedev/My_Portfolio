import { describe, expect, it } from 'vitest';
import {
  absoluteUrl,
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
