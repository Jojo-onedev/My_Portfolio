/**
 * Analytics Collection - Data Processing Documentation
 * ====================================================
 * 
 * DATA COLLECTED:
 * - visitorId: Persistent UUID stored in localStorage (no expiration, survives browser restart)
 * - path: Current page path (e.g., "/", "/news", "/projects")
 * - userAgent: Full navigator.userAgent string (browser, OS, device info)
 * - referrer: document.referrer (previous page URL, may be empty)
 * - country/city: Approximate geolocation from ipapi.co (IP-based, ~city accuracy)
 * 
 * STORAGE & RETENTION:
 * - visitorId: localStorage (client-side only), no automatic expiration
 * - Server-side: Stored in Supabase (table `analytics`) via /api/analytics/visit
 * - No automatic deletion policy implemented
 * 
 * THIRD PARTIES:
 * - ipapi.co: Called on each visit for geolocation (1.5s timeout, failures silent)
 * - Google Analytics: Separate integration via GoogleAnalytics.jsx (VITE_GA_MEASUREMENT_ID)
 * 
 * CONSENT:
 * - Currently: No consent mechanism implemented (collection starts immediately)
 * - TODO: Add consent banner/check before collecting personal data (visitorId, IP, userAgent)
 * - GDPR/CCPA: IP address + userAgent may constitute personal data
 * 
 * ERROR HANDLING:
 * - Geolocation failures: Silent (geo defaults to 'Local'/'Local')
 * - Analytics POST failures: Silent (no retry, no user notification)
 * - Network errors: Caught and ignored
 * 
 * RECOMMENDED IMPROVEMENTS:
 * 1. Add consent management (cookie banner or localStorage flag)
 * 2. Implement data retention policy (auto-delete after X days)
 * 3. Add user-facing privacy policy page
 * 4. Allow visitorId reset / opt-out
 * 5. Log analytics errors server-side for monitoring
 */

export const logVisit = async (path) => {
  try {
    const visitorId = localStorage.getItem('visitor_id') || Math.random().toString(36).substring(2, 15);
    localStorage.setItem('visitor_id', visitorId);

    let geo = { country: 'Local', city: 'Local' };

    // Cache geolocation per session to avoid hammering ipapi.co (429 rate limits).
    // Skip the external call entirely in local development.
    const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    if (!isLocal) {
      try {
        const cached = sessionStorage.getItem('visitor_geo');
        if (cached) {
          geo = JSON.parse(cached);
        } else {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 1500);
          const geoRes = await fetch('https://ipapi.co/json/', { signal: controller.signal });
          clearTimeout(timeoutId);
          if (geoRes.ok) {
            const data = await geoRes.json();
            geo = { country: data.country_name || 'Inconnu', city: data.city || 'Inconnu' };
            sessionStorage.setItem('visitor_geo', JSON.stringify(geo));
          }
        }
      } catch { /* geolocation silencieuse */ }
    }

    try {
      await fetch('/api/analytics/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path,
          visitorId,
          userAgent: navigator.userAgent,
          referrer: document.referrer,
          country: geo.country,
          city: geo.city
        })
      });
    } catch { /* analytics silencieuse */ }
  } catch { /* noop */ }
};