import { supabase, missingConfig, configError, hasServiceKey, writeKeyError, fail } from './_supabase.js';
import { requireAdmin } from './_adminAuth.js';
import { ABOUT_DEFAULTS } from '../src/data/aboutDefaults.js';

/**
 * About-page lists are stored in the existing `settings` table as JSON strings.
 * This avoids creating new Supabase tables while keeping everything editable
 * from the admin panel.
 */
const STORE_KEYS = {
  academic: 'about_academic',
  professional: 'about_professional',
  certificates: 'about_certificates',
  skills: 'about_skills',
};

export async function readList(kind) {
  const key = STORE_KEYS[kind];
  if (!key) throw new Error(`Unknown about list: ${kind}`);

  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', key)
    .maybeSingle();

  if (error) throw error;

  // Aucune donnée sauvegardée → renvoyer le CV par défaut pour que la page
  // publique et l'admin affichent la même chose dès le départ.
  if (!data?.value) return ABOUT_DEFAULTS[kind] || [];

  try {
    const parsed = JSON.parse(data.value);
    return Array.isArray(parsed) ? parsed : ABOUT_DEFAULTS[kind] || [];
  } catch {
    return ABOUT_DEFAULTS[kind] || [];
  }
}

export async function writeList(kind, items) {
  const key = STORE_KEYS[kind];
  if (!key) throw new Error(`Unknown about list: ${kind}`);
  if (!Array.isArray(items)) throw new Error('Items must be an array');

  const { error } = await supabase
    .from('settings')
    .upsert({ key, value: JSON.stringify(items) }, { onConflict: 'key' });

  if (error) throw error;
}

/** Public read-only handler (no auth). */
export function publicAboutHandler(kind, prop) {
  return async function handler(req, res) {
    if (req.method !== 'GET') {
      res.setHeader('Allow', ['GET']);
      return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
      const items = await readList(kind);
      return res.status(200).json({ [prop]: items });
    } catch (error) {
      return fail(res, error, `Public about ${kind} error`);
    }
  };
}

/** Admin handler: GET to read, POST to replace the whole list. */
export function adminAboutHandler(kind, prop) {
  return async function handler(req, res) {
    if (missingConfig) return res.status(500).json(configError());
    if (!hasServiceKey) return res.status(500).json(writeKeyError());

    const admin = await requireAdmin(req, res);
    if (!admin) return;

    try {
      switch (req.method) {
        case 'GET': {
          const items = await readList(kind);
          return res.status(200).json({ [prop]: items });
        }

        case 'POST': {
          const items = req.body?.items;
          if (!Array.isArray(items)) {
            return res.status(400).json({ error: 'Invalid items payload' });
          }
          await writeList(kind, items);
          return res.status(200).json({ success: true, [prop]: items });
        }

        case 'DELETE': {
          const id = req.query?.id;
          if (!id) return res.status(400).json({ error: 'Missing ID' });
          const items = await readList(kind);
          const next = items.filter((item) => String(item.id) !== String(id));
          await writeList(kind, next);
          return res.status(200).json({ success: true, [prop]: next });
        }

        default:
          res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
          return res.status(405).json({ error: 'Method not allowed' });
      }
    } catch (error) {
      return fail(res, error, `Admin about ${kind} error`);
    }
  };
}
