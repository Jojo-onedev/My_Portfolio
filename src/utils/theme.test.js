import { describe, expect, it, vi } from 'vitest';
import {
  THEME_COLORS,
  THEME_STORAGE_KEY,
  applyTheme,
  normalizeTheme,
  readStoredTheme,
  resolveInitialTheme,
} from './theme';

function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: vi.fn((key) => (data.has(key) ? data.get(key) : null)),
    setItem: vi.fn((key, value) => data.set(key, String(value))),
    removeItem: vi.fn((key) => data.delete(key)),
  };
}

describe('theme helpers', () => {
  it('normalizes unsupported values to light', () => {
    expect(normalizeTheme('dark')).toBe('dark');
    expect(normalizeTheme('light')).toBe('light');
    expect(normalizeTheme('sepia')).toBe('light');
    expect(normalizeTheme(undefined)).toBe('light');
  });

  it('reads only a persisted light or dark preference', () => {
    expect(readStoredTheme(createStorage({ [THEME_STORAGE_KEY]: 'dark' }))).toBe('dark');
    expect(readStoredTheme(createStorage({ [THEME_STORAGE_KEY]: 'light' }))).toBe('light');
    expect(readStoredTheme(createStorage({ [THEME_STORAGE_KEY]: 'blue' }))).toBeNull();
    expect(readStoredTheme(createStorage())).toBeNull();
  });

  it('returns null when storage throws', () => {
    const storage = {
      getItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readStoredTheme(storage)).toBeNull();
  });

  it('prefers the stored choice over the OS preference', () => {
    const storage = createStorage({ [THEME_STORAGE_KEY]: 'light' });
    const matchMedia = vi.fn(() => ({ matches: true }));
    expect(resolveInitialTheme(storage, matchMedia)).toBe('light');
    expect(matchMedia).not.toHaveBeenCalled();
  });

  it('falls back to the OS preference, then light', () => {
    const storage = createStorage();
    expect(resolveInitialTheme(storage, () => ({ matches: true }))).toBe('dark');
    expect(resolveInitialTheme(storage, () => ({ matches: false }))).toBe('light');
    expect(resolveInitialTheme(storage, null)).toBe('light');
  });

  it('applies the theme on the document root and theme-color meta', () => {
    const attributes = {};
    const meta = { content: '' };
    const doc = {
      documentElement: {
        style: {},
        setAttribute: vi.fn((name, value) => {
          attributes[name] = value;
        }),
      },
      querySelector: vi.fn(() => ({
        setAttribute: vi.fn((name, value) => {
          meta[name] = value;
        }),
      })),
    };

    applyTheme('dark', doc);
    expect(attributes['data-theme']).toBe('dark');
    expect(doc.documentElement.style.colorScheme).toBe('dark');
    expect(meta.content).toBe(THEME_COLORS.dark);

    applyTheme('invalid', doc);
    expect(attributes['data-theme']).toBe('light');
    expect(meta.content).toBe(THEME_COLORS.light);
  });

  it('does nothing when there is no document', () => {
    expect(() => applyTheme('dark', {})).not.toThrow();
  });
});
