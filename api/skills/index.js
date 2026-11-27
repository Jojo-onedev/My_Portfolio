import { supabase, missingConfig, configError, fail } from '../_supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (missingConfig) return res.status(500).json(configError());

  try {
    const { data, error } = await supabase
      .from('skills')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) return fail(res, error, 'Skills fetch error');

    res.status(200).json({ skills: data || [] });
  } catch (error) {
    fail(res, error, 'Skills fetch error');
  }
}
