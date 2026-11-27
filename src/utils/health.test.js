import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { runBasicHealthChecks } from '../utils/health';

describe('runBasicHealthChecks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.title = 'Test Page Title';
    document.querySelectorAll('meta[name="description"]').forEach(el => el.remove());
    document.querySelectorAll('h1').forEach(el => el.remove());
    document.querySelectorAll('img').forEach(el => el.remove());
    
    // Mock performance.navigation
    const navEntry = {
      entryType: 'navigation',
      startTime: 0,
      loadEventEnd: 1500,
      responseStart: 200,
      requestStart: 100,
    };
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([navEntry]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns passing SEO checks when title, meta description, and single H1 present', async () => {
    const metaDesc = document.createElement('meta');
    metaDesc.name = 'description';
    metaDesc.content = 'Test description';
    document.head.appendChild(metaDesc);
    
    const h1 = document.createElement('h1');
    h1.textContent = 'Main Title';
    document.body.appendChild(h1);
    
    const results = await runBasicHealthChecks();
    
    expect(results.seo.score).toBe(100);
    expect(results.seo.issues).toHaveLength(0);
    expect(results.seo.passed).toContain('Titre présent et longueur acceptable');
    expect(results.seo.passed).toContain('Meta description présente');
    expect(results.seo.passed).toContain('Un seul H1 détecté');
  });

  it('reports SEO issues when title is too short', async () => {
    document.title = 'Short';
    
    const metaDesc = document.createElement('meta');
    metaDesc.name = 'description';
    metaDesc.content = 'Test description';
    document.head.appendChild(metaDesc);
    
    const h1 = document.createElement('h1');
    h1.textContent = 'Main Title';
    document.body.appendChild(h1);
    
    const results = await runBasicHealthChecks();
    
    expect(results.seo.issues).toContain('Titre trop court ou manquant (< 10 caractères)');
    expect(results.seo.score).toBeLessThan(100);
  });

  it('reports multiple H1s as SEO issue', async () => {
    const metaDesc = document.createElement('meta');
    metaDesc.name = 'description';
    metaDesc.content = 'Test description';
    document.head.appendChild(metaDesc);
    
    const h1a = document.createElement('h1');
    h1a.textContent = 'Title 1';
    document.body.appendChild(h1a);
    
    const h1b = document.createElement('h1');
    h1b.textContent = 'Title 2';
    document.body.appendChild(h1b);
    
    const results = await runBasicHealthChecks();
    
    expect(results.seo.issues).toContain('Plusieurs H1 détectés (2) - recommandé: 1 seul');
  });

  it('reports missing alt text on images', async () => {
    const metaDesc = document.createElement('meta');
    metaDesc.name = 'description';
    metaDesc.content = 'Test description';
    document.head.appendChild(metaDesc);
    
    const h1 = document.createElement('h1');
    h1.textContent = 'Main Title';
    document.body.appendChild(h1);
    
    const img1 = document.createElement('img');
    img1.src = '/test.jpg';
    document.body.appendChild(img1);
    
    const img2 = document.createElement('img');
    img2.src = '/test2.jpg';
    img2.alt = 'Has alt';
    document.body.appendChild(img2);
    
    const results = await runBasicHealthChecks();
    
    expect(results.accessibility.issues).toContain('1 image(s) sans texte alternatif (alt)');
    expect(results.accessibility.score).toBeLessThan(100);
  });

  it('reports slow load time as performance issue', async () => {
    const slowNavEntry = {
      entryType: 'navigation',
      startTime: 0,
      loadEventEnd: 3000,
      responseStart: 800,
      requestStart: 100,
    };
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([slowNavEntry]);
    
    const metaDesc = document.createElement('meta');
    metaDesc.name = 'description';
    metaDesc.content = 'Test description';
    document.head.appendChild(metaDesc);
    
    const h1 = document.createElement('h1');
    h1.textContent = 'Main Title';
    document.body.appendChild(h1);
    
    const results = await runBasicHealthChecks();
    
    expect(results.performance.issues.some(i => i.includes('Temps de chargement lent'))).toBe(true);
    expect(results.performance.issues.some(i => i.includes('TTFB élevé'))).toBe(true);
  });

  it('returns passing performance checks for fast load', async () => {
    const fastNavEntry = {
      entryType: 'navigation',
      startTime: 0,
      loadEventEnd: 800,
      responseStart: 150,
      requestStart: 100,
    };
    vi.spyOn(performance, 'getEntriesByType').mockReturnValue([fastNavEntry]);
    
    const metaDesc = document.createElement('meta');
    metaDesc.name = 'description';
    metaDesc.content = 'Test description';
    document.head.appendChild(metaDesc);
    
    const h1 = document.createElement('h1');
    h1.textContent = 'Main Title';
    document.body.appendChild(h1);
    
    const results = await runBasicHealthChecks();
    
    expect(results.performance.score).toBe(100);
    expect(results.performance.passed).toContain('Temps de chargement: 0.80s');
    expect(results.performance.passed).toContain('TTFB: 50ms');
  });
});