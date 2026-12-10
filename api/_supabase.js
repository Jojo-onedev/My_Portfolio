import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';

const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  '';

const PUBLIC_KEY =
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  '';

/**
 * Server-side Supabase client.
 * Prefers the service role key so writes bypass RLS; falls back to the
 * publishable/anon key for read-only operations.
 */
export const supabase = createClient(SUPABASE_URL || 'http://localhost', SERVICE_KEY || PUBLIC_KEY || 'no-key', {
  auth: { persistSession: false, autoRefreshToken: false },
});

/**
 * Auth client used only to validate admin email/password server-side.
 * It must use the publishable/anon key: the service role key is not a user.
 */
export const supabaseAuth = createClient(
  SUPABASE_URL || 'http://localhost',
  PUBLIC_KEY || SERVICE_KEY || 'no-key',
  { auth: { persistSession: false, autoRefreshToken: false } }
);


export const hasServiceKey = Boolean(SERVICE_KEY);

export const missingConfig = !SUPABASE_URL || (!SERVICE_KEY && !PUBLIC_KEY);

export function configError() {
  return {
    error: 'Supabase not configured',
    hint: 'Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY) in .env and in the Vercel project.',
  };
}

export function writeKeyError() {
  return {
    error: 'Supabase service role key missing',
    hint: 'Writing data requires SUPABASE_SERVICE_ROLE_KEY (server-side secret). Add it to .env for local dev and to the Vercel environment variables.',
  };
}

export function fail(res, error, context) {
  console.error(`${context}:`, error?.message || error);
  return res.status(500).json({ error: error?.message || 'Server error' });
}

const STORAGE_MARKER = '/storage/v1/object/public/portfolio-images/';

/** Extract the storage object path from a Supabase public URL, when possible. */
export function storagePathFromUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const index = url.indexOf(STORAGE_MARKER);
  if (index === -1) return null;
  return decodeURIComponent(url.slice(index + STORAGE_MARKER.length));
}

/** DB row -> shape consumed by the React components. */
export function mapProject(row) {
  if (!row) return row;
  return { ...row, image: row.image_url || '' };
}

export function mapTestimonial(row) {
  if (!row) return row;
  return { ...row, image: row.avatar_url || '', avatar: row.avatar_url || '' };
}

/** Component payload -> DB columns. */
export function projectColumns(body = {}) {
  const url = body.image_url || body.image || '';
  const columns = {
    title: body.title,
    description: body.description,
    image_url: url,
    link: body.link || '',
    category: body.category,
  };
  const path = storagePathFromUrl(url);
  if (path) columns.image_path = path;
  return columns;
}

export function testimonialColumns(body = {}) {
  const url = body.avatar_url || body.avatar || body.image || '';
  const columns = {
    name: body.name,
    role: body.role,
    quote: body.quote,
    avatar_url: url,
  };
  const path = storagePathFromUrl(url);
  if (path) columns.avatar_path = path;
  return columns;
}
