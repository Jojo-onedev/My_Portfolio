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

  it('registers the lot 5 security, privacy and passkey routes', () => {
    for (const route of [
      '/admin/login/passkey',
      '/admin/security/passkeys',
      '/admin/security/sessions',
      '/admin/privacy',
      '/privacy/request',
    ]) {
      expect(ROUTES[route], route).toBeTypeOf('function');
      expect(resolveRoute(`/api${route}`).key).toBe(route);
    }
  });

  it('registers the admin image upload route', () => {
    expect(ROUTES['/admin/uploads/image']).toBeTypeOf('function');
    expect(resolveRoute('/api/admin/uploads/image').key).toBe('/admin/uploads/image');
  });

  it('registers the contact, search, RSS and OG routes', () => {
    for (const route of ['/contact', '/search', '/rss', '/og']) {
      expect(ROUTES[route], route).toBeTypeOf('function');
      expect(resolveRoute(`/api${route}`).key).toBe(route);
    }
  });

  it('registers the cart checkout route', () => {
    expect(ROUTES['/checkout/cart']).toBeTypeOf('function');
    expect(resolveRoute('/api/checkout/cart').key).toBe('/checkout/cart');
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
