import { supabase, missingConfig, configError, fail } from '../_supabase.js';

/**
 * Settings owned by dedicated endpoints. The public settings payload must not
 * leak them (draft courses, payment links, etc.).
 */
const PRIVATE_KEYS = new Set(['shop_products']);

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
      if (PRIVATE_KEYS.has(row.key)) return;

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
