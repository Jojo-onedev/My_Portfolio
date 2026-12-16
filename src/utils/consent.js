/**
 * Cookie / analytics consent (GDPR).
 *
 * Non-essential audience measurement (internal visit log, Vercel Analytics,
 * Speed Insights, Google Analytics) may only run after an explicit opt-in.
 * The choice is stored in localStorage so it survives reloads; it can be
 * changed at any time from the "Cookies" link in the footer.
 */
export const CONSENT_STORAGE_KEY = 'pf_cookie_consent';
export const CONSENT_EVENT = 'pf:consent-change';
export const CONSENT_OPEN_EVENT = 'pf:open-consent-banner';
export const CONSENT_VERSION = 1;

export function getConsentRecord() {
  try {
    const raw = window.localStorage?.getItem?.(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== CONSENT_VERSION) return null;
    if (parsed.analytics !== 'granted' && parsed.analytics !== 'denied') return null;
    return {
      analytics: parsed.analytics,
      at: typeof parsed.at === 'string' ? parsed.at : '',
      version: CONSENT_VERSION,
    };
  } catch {
    return null;
  }
}

/** Returns 'granted', 'denied' or null when no choice has been made yet. */
export function getAnalyticsConsent() {
  return getConsentRecord()?.analytics || null;
}

export function hasAnalyticsConsent() {
  return getAnalyticsConsent() === 'granted';
}

/**
 * Remove identifiers and analytics cookies created before a refusal.
 * Essential cookies (admin session, language) are left untouched.
 */
export function clearAnalyticsData() {
  try {
    window.localStorage?.removeItem?.('visitor_id');
  } catch {
    // storage unavailable
  }

  try {
    window.sessionStorage?.removeItem?.('visitor_geo');
  } catch {
    // storage unavailable
  }

  try {
    const host = window.location?.hostname || '';
    const rootDomain = host.includes('.') && !/^\d+\.\d+\.\d+\.\d+$/.test(host)
      ? `.${host.split('.').slice(-2).join('.')}`
      : '';
    const domains = ['', host, rootDomain].filter(
      (domain, index, list) => domain !== null && list.indexOf(domain) === index
    );

    const names = String(document.cookie || '')
      .split(';')
      .map((entry) => entry.split('=')[0].trim())
      .filter((name) => name === '_ga' || name === '_gid' || name.startsWith('_ga_'));

    for (const name of new Set(names)) {
      for (const domain of domains) {
        const domainPart = domain ? `; domain=${domain}` : '';
        document.cookie = `${name}=; Max-Age=0; path=/${domainPart}`;
      }
    }
  } catch {
    // cookie access unavailable
  }
}

export function setAnalyticsConsent(value) {
  const analytics = value === 'granted' ? 'granted' : 'denied';
  const record = {
    analytics,
    at: new Date().toISOString(),
    version: CONSENT_VERSION,
  };

  try {
    window.localStorage?.setItem?.(CONSENT_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // storage unavailable: the choice still applies to this page view
  }

  if (analytics === 'denied') clearAnalyticsData();

  try {
    window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: record }));
  } catch {
    // CustomEvent unavailable (older browser)
  }

  return record;
}

export function openConsentBanner() {
  try {
    window.dispatchEvent(new CustomEvent(CONSENT_OPEN_EVENT));
  } catch {
    // ignore
  }
}

export function subscribeConsent(listener) {
  if (typeof window === 'undefined' || typeof listener !== 'function') {
    return () => {};
  }

  const onConsent = (event) => listener(event?.detail || getConsentRecord());
  const onStorage = (event) => {
    if (!event || event.key === CONSENT_STORAGE_KEY) listener(getConsentRecord());
  };

  window.addEventListener(CONSENT_EVENT, onConsent);
  window.addEventListener('storage', onStorage);

  return () => {
    window.removeEventListener(CONSENT_EVENT, onConsent);
    window.removeEventListener('storage', onStorage);
  };
}
