import { supabase } from './_supabase.js';

export const DEFAULT_ANALYTICS_RETENTION_DAYS = 730;

/** ISO cutoff before which visits are considered expired. */
export function analyticsRetentionCutoff(
  days = DEFAULT_ANALYTICS_RETENTION_DAYS,
  now = Date.now()
) {
  const parsed = Number(days);
  const safeDays =
    Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : DEFAULT_ANALYTICS_RETENTION_DAYS;
  return new Date(now - safeDays * 24 * 60 * 60 * 1000).toISOString();
}

let lastPurgeAt = 0;
const PURGE_INTERVAL_MS = 6 * 60 * 60 * 1000;

/**
 * Delete analytics visits older than the retention window.
 * Called by the daily cron; throttled in memory so manual triggers do not
 * run the delete query on every call.
 */
export async function purgeOldAnalytics({
  force = false,
  days = process.env.ANALYTICS_RETENTION_DAYS,
} = {}) {
  const now = Date.now();
  if (!force && now - lastPurgeAt < PURGE_INTERVAL_MS) return { skipped: true };
  lastPurgeAt = now;

  try {
    const cutoff = analyticsRetentionCutoff(days, now);
    const { error } = await supabase.from('analytics').delete().lt('timestamp', cutoff);
    if (error) {
      console.error('Analytics purge error:', error.message);
      return { error: error.message };
    }
    return { cutoff };
  } catch (error) {
    console.error('Analytics purge error:', error?.message || error);
    return { error: error?.message || 'unknown' };
  }
}
