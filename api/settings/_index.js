import { supabase, missingConfig, configError, fail } from '../_supabase.js';

/**
 * Settings owned by dedicated endpoints. The public settings payload must not
 * leak them (draft courses, payment links, buyer orders, access revocations).
 */
const PRIVATE_KEYS = new Set([
  'shop_products',
  'shop_orders',
  'shop_access_revocations',
  'shop_webhook_events',
  'shop_coupons',
  'shop_privacy_requests',
  'admin_audit_log',
  'admin_security_2fa',
  'admin_passkeys',
  'newsletter_subscribers',
]);

/**
 * Private namespaces: shop data, security events/blocks/challenges, admin
 * configuration. They must never reach the public settings payload.
 */
const isPrivateKey = (key) => {
  const value = String(key || '');
  return (
    PRIVATE_KEYS.has(value) ||
    value.startsWith('shop_') ||
    value.startsWith('security_') ||
    value.startsWith('admin_') ||
    value.startsWith('newsletter_')
  );
};

/**
 * Public read-only settings endpoint.
 * Powers the dynamic contact info, footer copyright, SEO description and
 * section visibility toggles on the public site.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (missingConfig) return res.status(500).json(configError());

  try {
    const { data, error } = await supabase.from('settings').select('key, value');

    if (error) return fail(res, error, 'Public settings error');

    const settings = {};
    (data || []).forEach((row) => {
      if (isPrivateKey(row.key)) return;

      const raw = row.value;
      // Parse JSON-encoded values (used by the About page lists / booleans),
      // keep plain strings as-is.
      if (typeof raw === 'string') {
        try {
          settings[row.key] = JSON.parse(raw);
        } catch {
          settings[row.key] = raw;
        }
      } else {
        settings[row.key] = raw;
      }
    });

    return res.status(200).json({ settings });
  } catch (error) {
    return fail(res, error, 'Public settings error');
  }
}
