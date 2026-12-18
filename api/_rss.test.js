import { describe, expect, it } from 'vitest';
import { buildRssXml, sortFeedArticles } from './_rss.js';

const article = (overrides = {}) => ({
  id: 1,
  title: 'React & SEO',
  description: '<p>Guide <strong>complet</strong></p>',
  url: 'https://dev.to/example/react-seo',
  published_at: '2026-12-01T10:00:00Z',
  user: { name: 'Jonathan Bationo' },
  tag_list: ['react', 'webdev'],
  ...overrides,
});

describe('RSS feed', () => {
  it('deduplicates and sorts articles by publication date', () => {
    const sorted = sortFeedArticles([
      article({ id: 1, url: 'https://dev.to/a', published_at: '2026-11-01T10:00:00Z' }),
      article({ id: 2, url: 'https://dev.to/b', published_at: '2026-12-10T10:00:00Z' }),
      article({ id: 3, url: 'https://dev.to/a', published_at: '2026-12-12T10:00:00Z' }),
    ]);
    expect(sorted.map((item) => item.url)).toEqual(['https://dev.to/b', 'https://dev.to/a']);
  });

  it('builds a valid RSS document with escaped values', () => {
    const xml = buildRssXml([article()], { siteUrl: 'https://example.com' });
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain('<link>https://example.com/fr/news</link>');
    expect(xml).toContain('<atom:link href="https://example.com/rss.xml"');
    expect(xml).toContain('<title>React &amp; SEO</title>');
    expect(xml).toContain('<description>Guide complet</description>');
    expect(xml).toContain('<category>react</category>');
    expect(xml).toContain('<pubDate>');
  });

  it('still returns a valid channel when no article is available', () => {
    const xml = buildRssXml([]);
    expect(xml).toContain('<channel>');
    expect(xml).toContain('</rss>');
    expect(xml).not.toContain('<item>');
  });

  it('drops entries without a valid URL', () => {
    const sorted = sortFeedArticles([article({ url: 'javascript:alert(1)' }), article({ url: '' })]);
    expect(sorted).toEqual([]);
  });
});
