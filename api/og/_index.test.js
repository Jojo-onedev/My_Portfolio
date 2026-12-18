import { describe, expect, it } from 'vitest';
import { buildOgTree, normalizeOgParams } from './_index.js';

describe('OG image endpoint helpers', () => {
  it('sanitizes and truncates query parameters', () => {
    const params = normalizeOgParams({
      title: '  Titre\navec   espaces  ',
      subtitle: 'x'.repeat(300),
      lang: 'en',
      kind: 'product',
      eyebrow: 'Overridden',
    });
    expect(params.title).toBe('Titre avec espaces');
    expect(params.subtitle).toHaveLength(160);
    expect(params.lang).toBe('en');
    expect(params.eyebrow).toBe('Overridden');
  });

  it('falls back to site copy for missing or unknown parameters', () => {
    const params = normalizeOgParams({ lang: 'fr', kind: 'unknown-kind' });
    expect(params.title).toContain('Jonathan Bationo');
    expect(params.eyebrow).toBe('Développeur web & designer');
    expect(params.subtitle.length).toBeGreaterThan(20);
  });

  it('builds a 1200x630 satori tree with the title and subtitle', () => {
    const tree = buildOgTree(normalizeOgParams({ title: 'Mon titre', subtitle: 'Ma description', lang: 'fr' }));
    expect(tree.props.style.width).toBe('1200px');
    expect(tree.props.style.height).toBe('630px');
    const json = JSON.stringify(tree);
    expect(json).toContain('Mon titre');
    expect(json).toContain('Ma description');
    expect(json).toContain('bationojonathan.me');
  });
});
