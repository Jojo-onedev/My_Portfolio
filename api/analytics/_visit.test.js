import { describe, expect, it } from 'vitest';
import { countryNameFromCode, sanitizeVisitInput } from './_visit.js';

describe('analytics visit sanitization', () => {
  it('accepts valid visits and derives geolocation from Vercel headers only', () => {
    const input = sanitizeVisitInput(
      {
        path: '/fr/boutique?utm_source=test#top',
        visitorId: 'abc-123_def',
        userAgent: 'Test Agent',
        referrer: 'https://google.com/',
        country: 'Client supplied',
        city: 'Client city',
      },
      {
        'x-vercel-ip-country': 'BF',
        'x-vercel-ip-city': 'Ouagadougou',
      }
    );

    expect(input.row).toEqual({
      page_path: '/fr/boutique',
      visitor_id: 'abc-123_def',
      user_agent: 'Test Agent',
      referrer: 'https://google.com/',
      country: 'Burkina Faso',
      city: 'Ouagadougou',
    });
  });

  it('decodes URI-encoded city headers', () => {
    const input = sanitizeVisitInput(
      { path: '/fr' },
      { 'x-vercel-ip-country': 'FR', 'x-vercel-ip-city': 'Saint%2D%C3%89tienne' }
    );

    expect(input.row.country).toBe('France');
    expect(input.row.city).toBe('Saint-Étienne');
  });

  it('rejects missing, relative or oversized paths', () => {
    expect(sanitizeVisitInput({}, {})).toEqual({ error: 'invalid_path' });
    expect(sanitizeVisitInput({ path: 'fr/boutique' }, {})).toEqual({ error: 'invalid_path' });
    expect(sanitizeVisitInput({ path: `/${'a'.repeat(400)}` }, {})).toEqual({
      error: 'invalid_path',
    });
  });

  it('silently ignores admin routes', () => {
    expect(sanitizeVisitInput({ path: '/admin/dashboard' }, {})).toEqual({ ignored: true });
    expect(sanitizeVisitInput({ path: '/%61dmin/security' }, {})).toEqual({ ignored: true });
  });

  it('drops invalid visitor ids and truncates long fields', () => {
    const input = sanitizeVisitInput(
      {
        path: '/fr',
        visitorId: 'bad id with spaces',
        userAgent: 'u'.repeat(1000),
        referrer: 'r'.repeat(1000),
      },
      {}
    );

    expect(input.row.visitor_id).toBeNull();
    expect(input.row.user_agent).toHaveLength(400);
    expect(input.row.referrer).toHaveLength(500);
    expect(input.row.country).toBeNull();
    expect(input.row.city).toBeNull();
  });

  it('maps country codes to readable names with safe fallbacks', () => {
    expect(countryNameFromCode('fr')).toBe('France');
    expect(countryNameFromCode('')).toBe('');
    expect(countryNameFromCode('not-a-code')).toBe('');
  });
});
