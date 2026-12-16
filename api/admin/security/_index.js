import { requireAdmin } from '../../_adminAuth.js';
import { enforceRateLimit } from '../../_rateLimit.js';
import {
  logSecurityEvent,
  maybePurgeSecurityData,
  readBlocks,
  readSecurityEvents,
  securityAlertChannels,
  setIpBlock,
  unblockIp,
} from '../../_securityLog.js';
import { logAction } from '../../_auditLog.js';

const RETENTION_DAYS = Number(process.env.SECURITY_LOG_RETENTION_DAYS) || 90;

function readBody(body) {
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return body || {};
}

function topCounts(values, limit = 6) {
  const counts = new Map();
  for (const value of values) {
    const key = String(value || '').trim();
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, count]) => ({ label, count }));
}

function buildStats(events) {
  const since24 = Date.now() - 24 * 60 * 60 * 1000;
  const recent = events.filter((event) => Date.parse(event.at || '') >= since24);

  const successes = recent.filter((event) => event.outcome === 'success').length;
  const failures = recent.filter((event) => event.outcome === 'fail').length;
  const blocked = recent.filter((event) => event.outcome === 'blocked').length;

  const uniqueIps = new Set(
    recent.map((event) => event.ipHash || event.ip || '').filter(Boolean)
  ).size;

  const lastSuccess =
    events.find(
      (event) =>
        event.type === 'admin_login_success' || event.type === 'admin_2fa_success'
    ) || null;

  return {
    window: '24h',
    total24h: recent.length,
    successes24h: successes,
    failures24h: failures,
    blocked24h: blocked,
    uniqueIps24h: uniqueIps,
    topCountries: topCounts(recent.map((event) => event.country), 6),
    topTypes: topCounts(recent.map((event) => event.type), 8),
    lastSuccess,
    lastEvent: events[0] || null,
  };
}

export default async function handler(req, res) {
  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'admin:security',
      limit: 120,
      windowSeconds: 60,
    }))
  ) {
    return undefined;
  }

  if (req.method === 'GET') {
    try {
      await maybePurgeSecurityData();

      const query = req.query || {};
      const limit = Math.min(Math.max(Number(query.limit) || 300, 1), 1000);
      const filters = {
        type: String(query.type || '').trim(),
        outcome: String(query.outcome || '').trim(),
        ip: String(query.ip || '').trim(),
        country: String(query.country || '').trim().toUpperCase(),
        since: String(query.since || '').trim(),
        search: String(query.search || '').trim(),
      };

      const hasFilters = Boolean(
        filters.type ||
          filters.outcome ||
          filters.ip ||
          filters.country ||
          filters.since ||
          filters.search
      );

      const all = await readSecurityEvents({ limit: 1000 });
      const events = hasFilters
        ? await readSecurityEvents({ ...filters, limit })
        : all.slice(0, limit);

      const blocks = await readBlocks();

      return res.status(200).json({
        events,
        stats: buildStats(all),
        blocks,
        alerts: securityAlertChannels(),
        retentionDays: RETENTION_DAYS,
        generatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Admin security read error:', error?.message || error);
      return res.status(500).json({ error: 'security_read_failed' });
    }
  }

  // POST: block / unblock an IP.
  const body = readBody(req.body);
  const action = String(body.action || '').trim();

  try {
    if (action === 'block') {
      const ip = String(body.ip || '').trim();
      const minutes = Math.min(
        Math.max(Number(body.minutes) || 60, 1),
        30 * 24 * 60
      );
      const reason = String(body.reason || '').trim().slice(0, 200);

      if (!ip || ip.length > 64) {
        return res.status(400).json({ error: 'invalid_ip' });
      }

      const entry = await setIpBlock(ip, minutes * 60 * 1000, reason || 'blocage manuel admin');

      await logSecurityEvent({
        type: 'admin_ip_blocked',
        outcome: 'success',
        req,
        email: admin.email || '',
        userId: admin.id,
        reason: 'manual_block',
        status: 200,
        details: `target=${ip}; minutes=${minutes}`,
      });

      await logAction({
        actor: admin.email || admin.id,
        action: 'security.ip_block',
        target: ip,
        details: `Blocage ${minutes} min${reason ? ` : ${reason}` : ''}`,
      });

      return res.status(200).json({ ok: true, entry, blocks: await readBlocks() });
    }

    if (action === 'unblock') {
      const ip = String(body.ip || '').trim();
      if (!ip || ip.length > 64) {
        return res.status(400).json({ error: 'invalid_ip' });
      }

      await unblockIp(ip);

      await logSecurityEvent({
        type: 'admin_ip_unblocked',
        outcome: 'success',
        req,
        email: admin.email || '',
        userId: admin.id,
        reason: 'manual_unblock',
        status: 200,
        details: `target=${ip}`,
      });

      await logAction({
        actor: admin.email || admin.id,
        action: 'security.ip_unblock',
        target: ip,
        details: 'Déblocage manuel',
      });

      return res.status(200).json({ ok: true, blocks: await readBlocks() });
    }

    return res.status(400).json({ error: 'unknown_action' });
  } catch (error) {
    console.error('Admin security action error:', error?.message || error);
    return res.status(500).json({ error: 'security_action_failed' });
  }
}
