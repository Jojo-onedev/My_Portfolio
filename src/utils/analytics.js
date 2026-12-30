/**
 * Analytics Collection - Data Processing Documentation
 * ====================================================
 *
 * DATA COLLECTED:
 * - visitorId: Persistent UUID stored in localStorage (no expiration, survives browser restart)
 * - path: Current page path (e.g., "/", "/projects", "/boutique")
 * - userAgent: Full navigator.userAgent string (browser, OS, device info), truncated server-side
 * - referrer: document.referrer (previous page URL, may be empty)
 *
 * GEOLOCATION:
 * - Country/city are derived server-side from Vercel request headers (no client IP lookup
 *   and no third-party geolocation service).
 *
 * STORAGE & RETENTION:
 * - visitorId: localStorage (client-side only), no automatic expiration
 * - Server-side: Stored in Supabase (table `analytics`) via /api/analytics/visit
 * - Old visits are purged by the daily cron after ANALYTICS_RETENTION_DAYS (default 730 days)
 *
 * CONSENT:
 * - Collection only starts after an explicit opt-in stored by utils/consent.js
 * - Without consent, no visitorId and no analytics POST
 * - Refusing removes the visitorId and analytics cookies (see clearAnalyticsData)
 *
 * ERROR HANDLING:
 * - Analytics POST failures: Silent (no retry, no user notification)
 * - Network errors: Caught and ignored
 */

import { hasAnalyticsConsent } from './consent';

export const logVisit = async (path) => {
  if (!hasAnalyticsConsent()) return;

  try {
    const visitorId = localStorage.getItem('visitor_id') || Math.random().toString(36).substring(2, 15);
    localStorage.setItem('visitor_id', visitorId);

    try {
      await fetch('/api/analytics/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path,
          visitorId,
          userAgent: navigator.userAgent,
          referrer: document.referrer,
        }),
      });
    } catch { /* analytics silencieuse */ }
  } catch { /* noop */ }
};
