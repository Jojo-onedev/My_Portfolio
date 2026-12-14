import {
  supabase,
  missingConfig,
  configError,
  hasServiceKey,
  writeKeyError,
  fail,
  mapProject,
  projectColumns,
} from '../../_supabase.js';
import { requireAdmin } from '../../_adminAuth.js';

export default async function handler(req, res) {
  const { method, query, body } = req;
  const id = query?.id;

  if (missingConfig) return res.status(500).json(configError());
  if (!hasServiceKey) return res.status(500).json(writeKeyError());

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    switch (method) {
      case 'GET': {
        if (id) {
          const { data, error } = await supabase
            .from('projects')
            .select('*')
            .eq('id', id)
            .maybeSingle();

          if (error) return fail(res, error, 'Admin projects error');
          if (!data) return res.status(404).json({ error: 'Project not found' });
          return res.status(200).json({ project: mapProject(data) });
        }

        const { data, error } = await supabase
          .from('projects')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) return fail(res, error, 'Admin projects error');
        return res.status(200).json({ projects: (data || []).map(mapProject) });
      }

      case 'POST': {
        const columns = projectColumns(body);
        if (!columns.title || !columns.description || !columns.image_url || !columns.category) {
          return res.status(400).json({ error: 'Missing required fields' });
        }

        const { data, error } = await supabase
          .from('projects')
          .insert([columns])
          .select()
          .single();

        if (error) return fail(res, error, 'Admin projects error');
        return res.status(201).json({ project: mapProject(data) });
      }

      case 'PUT': {
        if (!id) return res.status(400).json({ error: 'Missing ID' });
        const columns = projectColumns(body);

        const { data, error } = await supabase
          .from('projects')
          .update(columns)
          .eq('id', id)
          .select()
          .maybeSingle();

        if (error) return fail(res, error, 'Admin projects error');
        if (!data) return res.status(404).json({ error: 'Project not found' });
        return res.status(200).json({ project: mapProject(data) });
      }

      case 'DELETE': {
        if (!id) return res.status(400).json({ error: 'Missing ID' });
        const { error } = await supabase.from('projects').delete().eq('id', id);
        if (error) return fail(res, error, 'Admin projects error');
        return res.status(200).json({ success: true });
      }

      default:
        res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
        return res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    fail(res, error, 'Admin projects error');
  }
}
