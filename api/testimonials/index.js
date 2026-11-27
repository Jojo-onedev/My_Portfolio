import { supabase, missingConfig, configError, fail, mapTestimonial } from '../_supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (missingConfig) return res.status(500).json(configError());

  try {
    const { data, error } = await supabase
      .from('testimonials')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) return fail(res, error, 'Testimonials fetch error');

    res.status(200).json({ testimonials: (data || []).map(mapTestimonial) });
  } catch (error) {
    fail(res, error, 'Testimonials fetch error');
  }
}
