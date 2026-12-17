import { describe, expect, it } from 'vitest';
import { analyticsRetentionCutoff, DEFAULT_ANALYTICS_RETENTION_DAYS } from './_analyticsRetention.js';

describe('analytics retention', () => {
  const now = Date.parse('2026-12-17T12:00:00.000Z');

  it('computes the cutoff from the configured number of days', () => {
    expect(analyticsRetentionCutoff(30, now)).toBe('2026-11-17T12:00:00.000Z');
    expect(analyticsRetentionCutoff('730', now)).toBe('2024-12-17T12:00:00.000Z');
  });

  it('falls back to the default window for invalid values', () => {
    const expected = analyticsRetentionCutoff(DEFAULT_ANALYTICS_RETENTION_DAYS, now);
    expect(analyticsRetentionCutoff(undefined, now)).toBe(expected);
    expect(analyticsRetentionCutoff(0, now)).toBe(expected);
    expect(analyticsRetentionCutoff(-5, now)).toBe(expected);
    expect(analyticsRetentionCutoff('abc', now)).toBe(expected);
  });
});
