import { supabase, missingConfig, configError, hasServiceKey, writeKeyError, fail } from '../_supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (missingConfig) return res.status(500).json(configError());
  if (!hasServiceKey) return res.status(500).json(writeKeyError());

  try {
    const { path, visitorId, userAgent, referrer, country, city } = req.body || {};

    if (!path) {
      return res.status(400).json({ error: 'Missing path' });
    }

    const { error } = await supabase.from('analytics').insert([
      {
        page_path: path,
        visitor_id: visitorId || null,
        user_agent: userAgent || null,
        referrer: referrer || null,
        country: country || null,
        city: city || null,
      },
    ]);

    if (error) return fail(res, error, 'Analytics error');

    res.status(200).json({ success: true });
  } catch (error) {
    fail(res, error, 'Analytics error');
  }
}
