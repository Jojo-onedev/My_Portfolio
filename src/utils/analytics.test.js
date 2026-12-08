import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { logVisit } from '../utils/analytics';

const originalLocation = window.location;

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

describe('logVisit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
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
    localStorage.getItem.mockReturnValue('existing-visitor-id');
    
    await logVisit('/test-page');
    
    // Current implementation always calls setItem
    expect(localStorage.setItem).toHaveBeenCalledWith('visitor_id', 'existing-visitor-id');
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('sends analytics data with correct structure', async () => {
    await logVisit('/test-page');
    
    // Second fetch call is to analytics endpoint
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
      .mockResolvedValueOnce({ ok: false }) // geolocation fails
      .mockResolvedValueOnce({ ok: true }); // analytics succeeds
    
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
});