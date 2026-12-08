import { supabase } from './_supabase.js';

/**
 * SebPay retries the same webhook (and the dashboard can resend it), always
 * with the same `event_id`. Keep a short list of handled events so a replay
 * cannot trigger a second delivery.
 */
const EVENTS_KEY = 'shop_webhook_events';
const MAX_EVENTS = 300;

const toId = (value) => String(value || '').trim();

async function readEvents() {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', EVENTS_KEY)
    .maybeSingle();

  if (error) {
    console.error('Webhook events read error:', error.message);
    return [];
  }

  if (!data?.value) return [];

  try {
    const parsed = JSON.parse(data.value);
    return Array.isArray(parsed) ? parsed.map(toId).filter(Boolean) : [];
  } catch {
    return [];
  }
}

export async function hasHandledEvent(eventId) {
  const id = toId(eventId);
  if (!id) return false;
  const events = await readEvents();
  return events.includes(id);
}

export async function markEventHandled(eventId) {
  const id = toId(eventId);
  if (!id) return;

  try {
    const events = await readEvents();
    if (events.includes(id)) return;

    const next = [id, ...events].slice(0, MAX_EVENTS);
    const { error } = await supabase
      .from('settings')
      .upsert({ key: EVENTS_KEY, value: JSON.stringify(next) }, { onConflict: 'key' });

    if (error) console.error('Webhook events write error:', error.message);
  } catch (error) {
    console.error('Webhook events error:', error?.message || error);
  }
}
