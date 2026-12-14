import { describe, expect, it } from 'vitest';
import { normalizeApiPath, resolveRoute, ROUTES } from './_routes.js';

describe('api router routes', () => {
  it('normalizes paths', () => {
    expect(normalizeApiPath('/api/shop/products/')).toBe('/api/shop/products');
    expect(normalizeApiPath('shop/products?x=1')).toBe('/shop/products');
  });

  it('does not throw on malformed percent-encoding', () => {
    expect(() => normalizeApiPath('/api/%E0%A4%A')).not.toThrow();
    expect(normalizeApiPath('/api/%E0%A4%A')).toBe('/api/%E0%A4%A');
  });

  it('resolves every known route', () => {
    for (const key of Object.keys(ROUTES)) {
      const resolved = resolveRoute(`/api${key}`);
      expect(resolved.key).toBe(key);
      expect(typeof resolved.loader).toBe('function');
    }
  });

  it('returns null for unknown routes', () => {
    expect(resolveRoute('/api/does-not-exist').loader).toBeNull();
  });

  it('never resolves inherited object properties', () => {
    for (const key of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      expect(resolveRoute(`/api/${key}`).loader).toBeNull();
    }
  });
});
