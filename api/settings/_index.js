import { supabase, missingConfig, configError, fail } from '../_supabase.js';
import { isPublicSettingKey, parsePublicSettingValue } from '../_publicSettings.js';

/**
 * Public read-only settings endpoint.
 * Powers the dynamic contact info, footer copyright, SEO description and
 * section visibility toggles on the public site. Only allowlisted keys are
 * returned; everything else stays server-side.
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
      if (!isPublicSettingKey(row.key)) return;
      settings[row.key] = parsePublicSettingValue(row.value);
    });

    return res.status(200).json({ settings });
  } catch (error) {
    return fail(res, error, 'Public settings error');
  }
}
