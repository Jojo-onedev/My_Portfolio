import { supabase, missingConfig, configError, hasServiceKey, writeKeyError, fail } from '../../_supabase.js';
import { requireAdmin } from '../../_adminAuth.js';
import { isPublicSettingKey } from '../../_publicSettings.js';

export default async function handler(req, res) {
  const { method, body } = req;

  if (missingConfig) return res.status(500).json(configError());
  if (!hasServiceKey) return res.status(500).json(writeKeyError());

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    switch (method) {
      case 'GET': {
        const { data, error } = await supabase.from('settings').select('key, value');

        if (error) return fail(res, error, 'Admin settings error');

        const settingsMap = {};
        (data || []).forEach((row) => {
          if (!isPublicSettingKey(row.key)) return;
          settingsMap[row.key] = row.value;
        });
        return res.status(200).json({ settings: settingsMap });
      }

      case 'POST': {
        const { settings } = body || {};
        if (!settings || typeof settings !== 'object') {
          return res.status(400).json({ error: 'Invalid settings' });
        }

        const ignored = [];
        const rows = [];
        Object.entries(settings).forEach(([key, value]) => {
          // Never let a generic settings save overwrite security, admin or
          // shop rows managed by dedicated endpoints.
          if (!isPublicSettingKey(key)) {
            ignored.push(String(key));
            return;
          }
          rows.push({
            key,
            value: value === null || value === undefined ? '' : String(value),
          });
        });

        if (rows.length === 0) {
          return res.status(200).json({ success: true, ...(ignored.length ? { ignored } : {}) });
        }

        const { error } = await supabase
          .from('settings')
          .upsert(rows, { onConflict: 'key' });

        if (error) return fail(res, error, 'Admin settings error');
        return res.status(200).json({ success: true, ...(ignored.length ? { ignored } : {}) });
      }

      default:
        res.setHeader('Allow', ['GET', 'POST']);
        return res.status(405).json({ error: 'Method not allowed' });
    }
  } catch (error) {
    fail(res, error, 'Admin settings error');
  }
}
