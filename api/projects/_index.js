import { supabase, missingConfig, configError, fail, mapProject } from '../_supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (missingConfig) return res.status(500).json(configError());

  try {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) return fail(res, error, 'Projects fetch error');

    res.status(200).json({ projects: (data || []).map(mapProject) });
  } catch (error) {
    fail(res, error, 'Projects fetch error');
  }
}
