import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { logVisit } from '../utils/analytics';
import { CONSENT_STORAGE_KEY } from '../utils/consent';

const originalLocation = window.location;

const grantedConsent = JSON.stringify({
  analytics: 'granted',
  at: '2026-12-16T10:00:00.000Z',
  version: 1,
});

/**
 * `logVisit` skips the ipapi.co call on localhost, but jsdom reports
 * `localhost` by default. Tests override the location so the geolocation
 * branch (the one they assert on) actually runs.
 */
const mockHostname = (hostname) => {
  Object.defineProperty(window, 'location', {
    configurable: true,
    writable: true,
    value: { ...originalLocation, hostname },
  });
};

const mockStorage = (initial = {}) => {
  const store = new Map(Object.entries(initial));
  localStorage.getItem.mockImplementation((key) => (store.has(key) ? store.get(key) : null));
  localStorage.setItem.mockImplementation((key, value) => store.set(key, String(value)));
  localStorage.removeItem.mockImplementation((key) => store.delete(key));
  localStorage.clear.mockImplementation(() => store.clear());
  return store;
};

describe('logVisit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStorage({ [CONSENT_STORAGE_KEY]: grantedConsent });
    sessionStorage.clear();
    mockHostname('example.com');
    global.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ country_name: 'France', city: 'Paris' }) })
      .mockResolvedValueOnce({ ok: true });
    Object.defineProperty(document, 'referrer', { value: 'https://google.com/', configurable: true });
    Object.defineProperty(navigator, 'userAgent', { value: 'Test Agent', configurable: true });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: originalLocation,
    });
  });

  it('generates and stores visitorId in localStorage', async () => {
    await logVisit('/test-page');

    expect(localStorage.setItem).toHaveBeenCalledWith('visitor_id', expect.any(String));
    expect(localStorage.getItem).toHaveBeenCalledWith('visitor_id');
  });

  it('reuses existing visitorId from localStorage (still calls setItem)', async () => {
    mockStorage({ [CONSENT_STORAGE_KEY]: grantedConsent, visitor_id: 'existing-visitor-id' });

    await logVisit('/test-page');

    expect(localStorage.setItem).toHaveBeenCalledWith('visitor_id', 'existing-visitor-id');
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('sends analytics data with correct structure', async () => {
    await logVisit('/test-page');

    const analyticsCall = global.fetch.mock.calls[1];
    expect(analyticsCall[0]).toBe('/api/analytics/visit');
    expect(analyticsCall[1].method).toBe('POST');

    const callBody = JSON.parse(analyticsCall[1].body);
    expect(callBody).toMatchObject({
      path: '/test-page',
      userAgent: 'Test Agent',
      referrer: 'https://google.com/',
      country: expect.any(String),
      city: expect.any(String),
      visitorId: expect.any(String),
    });
  });

  it('handles geolocation fetch failure gracefully', async () => {
    global.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValueOnce({ ok: true });

    await logVisit('/test-page');

    expect(global.fetch).toHaveBeenCalledTimes(2);
    const analyticsCall = global.fetch.mock.calls[1];
    const body = JSON.parse(analyticsCall[1].body);
    expect(body.country).toBe('Local');
    expect(body.city).toBe('Local');
  });

  it('handles analytics fetch failure silently', async () => {
    global.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ country_name: 'France', city: 'Paris' }) })
      .mockRejectedValueOnce(new Error('Network error'));

    await expect(logVisit('/test-page')).resolves.toBeUndefined();
  });

  it('includes visitorId, userAgent, referrer in payload', async () => {
    await logVisit('/another-page');

    const analyticsCall = global.fetch.mock.calls[1];
    const body = JSON.parse(analyticsCall[1].body);
    expect(body.visitorId).toBeDefined();
    expect(body.userAgent).toBe('Test Agent');
    expect(body.referrer).toBe('https://google.com/');
    expect(body.path).toBe('/another-page');
  });

  it('collects nothing before consent is given', async () => {
    mockStorage();
    await logVisit('/test-page');

    expect(global.fetch).not.toHaveBeenCalled();
    expect(localStorage.setItem).not.toHaveBeenCalledWith('visitor_id', expect.any(String));
  });

  it('collects nothing when analytics consent is denied', async () => {
    mockStorage({
      [CONSENT_STORAGE_KEY]: JSON.stringify({ analytics: 'denied', version: 1 }),
    });
    await logVisit('/test-page');

    expect(global.fetch).not.toHaveBeenCalled();
    expect(localStorage.setItem).not.toHaveBeenCalledWith('visitor_id', expect.any(String));
  });
});
