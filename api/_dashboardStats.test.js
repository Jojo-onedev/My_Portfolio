import { describe, expect, it } from 'vitest';
import {
  aggregateAnalyticsRows,
  buildBusinessSummary,
  buildStatsCards,
  normalizeAnalyticsSnapshot,
  normalizePeriodDays,
  percentChange,
  periodBounds,
} from './_dashboardStats.js';

const NOW = new Date('2026-12-17T12:00:00.000Z');

describe('dashboard period helpers', () => {
  it('accepts only the supported period lengths', () => {
    expect(normalizePeriodDays(7)).toBe(7);
    expect(normalizePeriodDays('30')).toBe(30);
    expect(normalizePeriodDays(90)).toBe(90);
    expect(normalizePeriodDays(12)).toBe(30);
    expect(normalizePeriodDays(undefined)).toBe(30);
  });

  it('computes UTC day boundaries including today', () => {
    const bounds = periodBounds(7, NOW);
    expect(bounds.start.toISOString()).toBe('2026-12-11T00:00:00.000Z');
    expect(bounds.previousStart.toISOString()).toBe('2026-12-04T00:00:00.000Z');
    expect(bounds.end.toISOString()).toBe(NOW.toISOString());
  });

  it('computes safe period comparisons', () => {
    expect(percentChange(10, 5)).toBe(100);
    expect(percentChange(5, 10)).toBe(-50);
    expect(percentChange(5, 0)).toBe(100);
    expect(percentChange(0, 0)).toBe(0);
  });
});

describe('analytics aggregation fallback', () => {
  const bounds = periodBounds(7, NOW);
  const rows = [
    {
      page_path: '/',
      visitor_id: 'v1',
      country: 'Burkina Faso',
      city: 'Ouagadougou',
      referrer: 'https://www.linkedin.com/feed',
      timestamp: '2026-12-01T09:00:00.000Z',
    },
    {
      page_path: '/fr',
      visitor_id: 'v1',
      country: 'Burkina Faso',
      city: 'Ouagadougou',
      referrer: 'https://www.google.com/search',
      timestamp: '2026-12-12T10:00:00.000Z',
    },
    {
      page_path: '/fr/boutique',
      visitor_id: 'v2',
      country: 'France',
      city: 'Paris',
      referrer: 'https://bationojonathan.me/services',
      timestamp: '2026-12-13T11:00:00.000Z',
    },
    {
      page_path: '/en/boutique/',
      visitor_id: 'v2',
      country: 'Local',
      city: 'Local',
      referrer: '',
      timestamp: '2026-12-13T12:00:00.000Z',
    },
    {
      page_path: '/admin/shop',
      visitor_id: 'admin-visitor',
      country: 'Burkina Faso',
      city: 'Ouagadougou',
      referrer: 'http://localhost:5173/admin/dashboard',
      timestamp: '2026-12-16T12:00:00.000Z',
    },
    {
      page_path: '/',
      visitor_id: 'v3',
      country: 'Burkina Faso',
      city: 'Ouagadougou',
      referrer: 'https://facebook.com/post',
      timestamp: '2026-12-05T09:00:00.000Z',
    },
    {
      page_path: '/future',
      visitor_id: 'v4',
      country: 'France',
      city: 'Lyon',
      referrer: '',
      timestamp: '2026-12-20T09:00:00.000Z',
    },
  ];

  it('aggregates all-time totals, the period, the previous period and details', () => {
    const snapshot = aggregateAnalyticsRows(rows, {
      ...bounds,
      days: 7,
      siteHost: 'bationojonathan.me',
    });

    expect(snapshot.totalVisits).toBe(5);
    expect(snapshot.totalUniqueVisitors).toBe(3);
    expect(snapshot.periodVisits).toBe(3);
    expect(snapshot.periodUniqueVisitors).toBe(2);
    expect(snapshot.previousVisits).toBe(1);
    expect(snapshot.previousUniqueVisitors).toBe(1);
    expect(snapshot.daily).toHaveLength(7);
    expect(snapshot.daily.find((day) => day.date === '2026-12-13')).toMatchObject({
      visits: 2,
      uniqueVisitors: 1,
    });
    expect(snapshot.pageViews[0]).toEqual({ name: 'boutique', value: 2 });
    expect(snapshot.pageViews[1]).toEqual({ name: 'Accueil', value: 1 });
    expect(snapshot.topCountries).toEqual([
      { name: 'Burkina Faso', value: 1 },
      { name: 'France', value: 1 },
    ]);
    expect(snapshot.topCities).toEqual([
      { name: 'Ouagadougou (Burkina Faso)', value: 1 },
      { name: 'Paris (France)', value: 1 },
    ]);
    expect(snapshot.referrers).toEqual([{ name: 'google.com', value: 1 }]);
  });

  it('fills missing days and cleans raw lists from the optional SQL RPC', () => {
    const snapshot = normalizeAnalyticsSnapshot(
      {
        totalVisits: 42,
        totalUniqueVisitors: 12,
        periodVisits: 8,
        periodUniqueVisitors: 5,
        previousVisits: 4,
        previousUniqueVisitors: 3,
        daily: [{ date: '2026-12-16', visits: 3, uniqueVisitors: 2 }],
        pageViews: [{ name: '/', value: 4 }],
        topCountries: [
          { name: 'Local', value: 5 },
          { name: 'France', value: 2 },
        ],
        topCities: [{ name: 'Paris (France)', value: 2 }],
        referrers: [
          { name: 'bationojonathan.me', value: 3 },
          { name: 'localhost', value: 4 },
          { name: 'google.com', value: 1 },
        ],
        truncated: true,
      },
      { start: new Date('2026-12-15T00:00:00.000Z'), days: 3, siteHost: 'bationojonathan.me' }
    );

    expect(snapshot.daily).toHaveLength(3);
    expect(snapshot.daily.map((day) => day.date)).toEqual([
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
    ]);
    expect(snapshot.daily[1].visits).toBe(3);
    expect(snapshot.topCountries).toEqual([{ name: 'France', value: 2 }]);
    expect(snapshot.topCities).toEqual([{ name: 'Paris (France)', value: 2 }]);
    expect(snapshot.referrers).toEqual([{ name: 'google.com', value: 1 }]);
    expect(snapshot.truncated).toBe(true);
  });

  it('builds readable KPI cards with neutral or coloured tones', () => {
    const stats = buildStatsCards(
      {
        totalVisits: 100,
        totalUniqueVisitors: 40,
        periodVisits: 12,
        periodUniqueVisitors: 8,
        previousVisits: 10,
        previousUniqueVisitors: 10,
      },
      { periodDays: 30, projectsCount: 6 }
    );

    expect(stats.map((stat) => stat.key)).toEqual([
      'totalVisits',
      'uniqueVisitors',
      'projects',
      'periodVisits',
    ]);
    expect(stats[0]).toMatchObject({ value: '100', hint: '12 sur 30 j', tone: 'neutral' });
    expect(stats[2]).toMatchObject({ value: '6', hint: 'En ligne', tone: 'neutral' });
    expect(stats[3]).toMatchObject({ value: '12', change: '+20% vs 30 j préc.', tone: 'good' });
    expect(stats[3].hint).toContain('8 visiteurs (-20%)');
  });
});

describe('business summary', () => {
  const bounds = periodBounds(30, NOW);

  it('computes revenue, conversion, pending actions and navigation badges', () => {
    const summary = buildBusinessSummary({
      ...bounds,
      periodVisits: 10,
      orders: [
        {
          paymentStatus: 'approved',
          paymentApprovedAt: '2026-12-12T10:00:00.000Z',
          amount: 10000,
          currency: 'XOF',
          deliveryStatus: 'sent',
        },
        {
          paymentStatus: 'approved',
          createdAt: '2026-12-13T10:00:00.000Z',
          amount: 5000,
          currency: 'XOF',
          deliveryStatus: 'failed',
        },
        {
          paymentStatus: 'approved',
          createdAt: '2026-11-01T10:00:00.000Z',
          amount: 3000,
          currency: 'XOF',
          deliveryStatus: 'sent',
        },
        {
          paymentStatus: 'pending',
          createdAt: '2026-12-13T10:00:00.000Z',
          amount: 9999,
          currency: 'XOF',
          deliveryStatus: 'pending',
        },
      ],
      privacyRequests: [
        { status: 'pending' },
        { status: 'completed' },
      ],
      reviews: [{ status: 'pending' }, { status: 'approved' }],
      securityEvents: [
        { outcome: 'fail', at: '2026-12-17T10:00:00.000Z' },
        { outcome: 'blocked', at: '2026-12-16T18:00:00.000Z' },
        { outcome: 'success', at: '2026-12-17T11:00:00.000Z' },
        { outcome: 'fail', at: '2026-12-14T10:00:00.000Z' },
      ],
      waitlist: [{}, {}],
      subscribers: [{ status: 'active' }, { status: 'active' }, { status: 'pending' }],
    });

    expect(summary.business).toMatchObject({
      paidOrdersPeriod: 2,
      paidOrdersTotal: 3,
      pendingDelivery: 1,
      failedDelivery: 1,
      conversionRate: 20,
      pendingReviews: 1,
      pendingPrivacyRequests: 1,
      securityFailures24h: 2,
      waitlistCount: 2,
      newsletterConfirmed: 2,
    });
    expect(summary.business.revenuePeriodByCurrency).toEqual([
      { currency: 'XOF', amount: 15000 },
    ]);
    expect(summary.business.averageOrderByCurrency).toEqual([
      { currency: 'XOF', amount: 7500 },
    ]);
    expect(summary.actions.map((action) => action.key)).toEqual([
      'deliveries',
      'reviews',
      'privacy',
      'security',
    ]);
    expect(summary.actions[0]).toMatchObject({
      count: 1,
      href: '/admin/shop?tab=orders',
      hint: '1 en échec d’envoi',
    });
    expect(summary.actions[1]).toMatchObject({
      count: 1,
      href: '/admin/shop?tab=reviews',
    });
    expect(summary.badges).toEqual({ shop: 2, security: 3 });
  });

  it('returns no actions when everything is handled', () => {
    const summary = buildBusinessSummary({ ...bounds, periodVisits: 0 });
    expect(summary.actions).toEqual([]);
    expect(summary.badges).toEqual({ shop: 0, security: 0 });
    expect(summary.business.revenuePeriodByCurrency).toEqual([]);
  });
});
