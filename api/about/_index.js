import { supabase, missingConfig, configError, fail } from '../_supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (missingConfig) return res.status(500).json(configError());

  try {
    const { data, error } = await supabase.from('settings').select('key, value');

    if (error) return fail(res, error, 'About fetch error');

    const settingsMap = {};
    (data || []).forEach((row) => {
      settingsMap[row.key] = row.value;
    });

    res.status(200).json({ settings: settingsMap });
  } catch (error) {
    fail(res, error, 'About fetch error');
  }
}
