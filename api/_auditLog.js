import { supabase } from './_supabase.js';

export const AUDIT_LOG_KEY = 'admin_audit_log';
const MAX_ENTRIES = 500;

const toText = (v) => (v == null ? '' : String(v).trim());

export async function readAuditLog() {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', AUDIT_LOG_KEY)
    .maybeSingle();
  if (error) throw error;
  if (!data?.value) return [];
  try {
    const parsed = JSON.parse(data.value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function logAction({ actor, action, target, details = '' }) {
  try {
    const entries = await readAuditLog();
    const entry = {
      at: new Date().toISOString(),
      actor: toText(actor) || 'admin',
      action: toText(action),
      target: toText(target),
      details: toText(details),
    };
    const next = [entry, ...entries].slice(0, MAX_ENTRIES);
    const { error } = await supabase
      .from('settings')
      .upsert({ key: AUDIT_LOG_KEY, value: JSON.stringify(next) }, { onConflict: 'key' });
    if (error) console.error('Audit log write error:', error.message);
  } catch (error) {
    console.error('Audit log error:', error?.message || error);
  }
}
