import { supabase, missingConfig, configError, hasServiceKey, writeKeyError, fail } from '../../_supabase.js';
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
            .from('skills')
            .select('*')
            .eq('id', id)
            .maybeSingle();

          if (error) return fail(res, error, 'Admin skills error');
          if (!data) return res.status(404).json({ error: 'Skill not found' });
          return res.status(200).json({ skill: data });
        }

        const { data, error } = await supabase
          .from('skills')
          .select('*')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true });

        if (error) return fail(res, error, 'Admin skills error');
        return res.status(200).json({ skills: data || [] });
      }

      case 'POST': {
        const { name, level, category, color, bg, border } = body || {};
        if (!name || !level || !category) {
          return res.status(400).json({ error: 'Missing required fields' });
        }

        const { data, error } = await supabase
          .from('skills')
          .insert([
            {
              name,
              level,
              category,
              color: color || 'text-primary',
              bg: bg || 'bg-primary/5',
              border: border || 'hover:border-primary/40',
            },
          ])
          .select()
          .single();

        if (error) return fail(res, error, 'Admin skills error');
        return res.status(201).json({ skill: data });
      }

      case 'PUT': {
        if (!id) return res.status(400).json({ error: 'Missing ID' });
        const { name, level, category, color, bg, border } = body || {};

        const { data, error } = await supabase
          .from('skills')
          .update({ name, level, category, color, bg, border })
          .eq('id', id)
          .select()
          .maybeSingle();

        if (error) return fail(res, error, 'Admin skills error');
        if (!data) return res.status(404).json({ error: 'Skill not found' });
        return res.status(200).json({ skill: data });
      }

      case 'DELETE': {
        if (!id) return res.status(400).json({ error: 'Missing ID' });
        const { error } = await supabase.from('skills').delete().eq('id', id);
        if (error) return fail(res, error, 'Admin skills error');
        return res.status(200).json({ success: true });
      }

      default:
        res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
        return res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    fail(res, error, 'Admin skills error');
  }
}
