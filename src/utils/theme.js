export const THEME_STORAGE_KEY = 'pf-theme';
export const THEME_COLORS = {
  light: '#f4f4f6',
  dark: '#0f0b0c',
};

/** Normalize any stored/incoming value to a supported theme name. */
export function normalizeTheme(value) {
  return value === 'dark' ? 'dark' : 'light';
}

function getStorage(storage) {
  if (storage) return storage;
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

/** Read the persisted preference (returns null when the visitor never chose). */
export function readStoredTheme(storage) {
  try {
    const raw = getStorage(storage)?.getItem(THEME_STORAGE_KEY);
    return raw === 'dark' || raw === 'light' ? raw : null;
  } catch {
    return null;
  }
}

/** Stored choice first, then the OS preference, then light. */
export function resolveInitialTheme(storage, matchMedia) {
  const stored = readStoredTheme(storage);
  if (stored) return stored;

  try {
    const media = matchMedia || globalThis.matchMedia;
    if (typeof media === 'function' && media('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // matchMedia unavailable: keep the light default.
  }

  return 'light';
}

/** Apply a theme to the document root and keep browser chrome in sync. */
export function applyTheme(theme, doc) {
  const targetDoc = doc || (typeof document !== 'undefined' ? document : null);
  if (!targetDoc?.documentElement) return;

  const next = normalizeTheme(theme);
  targetDoc.documentElement.setAttribute('data-theme', next);
  targetDoc.documentElement.style.colorScheme = next;

  const meta = targetDoc.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLORS[next]);
}
