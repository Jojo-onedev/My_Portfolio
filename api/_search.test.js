import { describe, expect, it } from 'vitest';
import {
  mergeSearchResults,
  normalizeSearchQuery,
  normalizeText,
  searchCatalogItems,
  searchProjectItems,
  searchStaticContent,
} from './_search.js';

describe('search helpers', () => {
  it('normalizes queries and diacritics', () => {
    expect(normalizeSearchQuery('  Création   de site  ')).toBe('Création de site');
    expect(normalizeText('Création de site')).toBe('creation de site');
    expect(normalizeSearchQuery('a'.repeat(200))).toHaveLength(80);
  });

  it('finds services and static pages in both languages', () => {
    const fr = searchStaticContent('création site web', 'fr');
    expect(fr[0]).toMatchObject({ type: 'service', url: '/fr/services/creation-site-web' });

    const en = searchStaticContent('online store', 'en');
    expect(en.some((item) => item.url === '/en/services/boutique-en-ligne')).toBe(true);

    const contact = searchStaticContent('devis', 'fr');
    expect(contact.some((item) => item.url === '/fr/#contact')).toBe(true);
  });

  it('returns no results for empty queries or stop words only', () => {
    expect(searchStaticContent('', 'fr')).toEqual([]);
    expect(searchStaticContent('le', 'fr')).toEqual([]);
  });

  it('continues matching when one token is only a stop word', () => {
    const results = searchStaticContent('site de web', 'fr');
    expect(results.length).toBeGreaterThan(0);
  });

  it('searches published catalogue items and skips drafts', () => {
    const items = [
      {
        type: 'product',
        slug: 'react-de-zero',
        title: 'React de zéro',
        subtitle: 'Apprendre React par la pratique',
        status: 'published',
        price: 15000,
        currency: 'XOF',
      },
      {
        type: 'product',
        slug: 'react-brouillon',
        title: 'React brouillon',
        status: 'draft',
      },
      {
        type: 'bundle',
        slug: 'pack-react',
        title: 'Pack React complet',
        description: 'Deux formations React réunies',
        status: 'published',
        price: 25000,
        currency: 'XOF',
      },
    ];

    const results = searchCatalogItems(items, 'react', 'fr');
    expect(results).toHaveLength(2);
    expect(results.map((item) => item.url)).toEqual(
      expect.arrayContaining(['/fr/boutique/react-de-zero', '/fr/boutique/pack-react'])
    );
    const productResult = results.find((item) => item.url.endsWith('react-de-zero'));
    expect(productResult).toMatchObject({ type: 'product', price: 15000, currency: 'XOF' });
  });

  it('searches projects by title, description or category', () => {
    const projects = [
      { title: 'Portfolio React', description: 'Site vitrine', category: 'web' },
      { title: 'Application livraison', description: 'Suivi des colis', category: 'mobile' },
    ];
    expect(searchProjectItems(projects, 'colis', 'en')[0].url).toBe(
      '/en/projects/application-livraison'
    );
    expect(searchProjectItems(projects, 'web', 'fr')[0].title).toBe('Portfolio React');
  });

  it('merges groups, removes duplicates and respects the limit', () => {
    const merged = mergeSearchResults(
      [
        [{ type: 'service', title: 'A', url: '/fr/a' }],
        [
          { type: 'service', title: 'A bis', url: '/fr/a' },
          { type: 'page', title: 'B', url: '/fr/b' },
        ],
      ],
      1
    );
    expect(merged).toHaveLength(1);
    expect(merged[0].title).toBe('A');
  });
});
