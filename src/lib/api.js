import { supabase } from './supabaseClient';

export async function getAccessToken() {
  const { data } = await supabase.auth.getSession();
  if (data?.session?.access_token) return data.session.access_token;

  const { data: refreshed } = await supabase.auth.refreshSession();
  return refreshed?.session?.access_token || null;
}

/**
 * fetch wrapper for the protected /api/admin/* routes.
 * Attaches the current Supabase access token as a Bearer header.
 */
export async function adminFetch(input, options = {}) {
  const token = await getAccessToken();
  const headers = new Headers(options.headers || {});

  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(input, { ...options, headers });
}
