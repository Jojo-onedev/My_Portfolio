import { supabase } from './_supabase.js';

export function bearerToken(req) {
  const header = req.headers?.authorization || req.headers?.Authorization || '';
  if (typeof header !== 'string' || !header.toLowerCase().startsWith('bearer ')) return null;
  return header.slice(7).trim() || null;
}

/**
 * Membership check against the admin table.
 * Tries the common column names so it works with either
 * `admin_users(user_id)` or `admin_users(id)` / `admin_users(email)`.
 */
export async function isAdminUser(user) {
  if (!user?.id && !user?.email) return false;

  const attempts = [
    { column: 'user_id', value: user.id },
    { column: 'id', value: user.id },
    { column: 'email', value: user.email },
  ];

  for (const { column, value } of attempts) {
    if (!value) continue;

    const { data, error } = await supabase
      .from('admin_users')
      .select('*')
      .eq(column, value)
      .limit(1);

    if (error) {
      const badColumn = /column .* does not exist|Could not find/i.test(error.message);
      if (badColumn) continue;
      console.error('admin_users lookup failed:', error.message);
      return false;
    }

    return (data || []).length > 0;
  }

  return false;
}

/**
 * Validates the Bearer token and admin membership.
 * Writes an error response and returns null when the caller is not allowed.
 */
export async function requireAdmin(req, res) {
  const token = bearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Missing access token' });
    return null;
  }

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return null;
  }

  const allowed = await isAdminUser(data.user);
  if (!allowed) {
    res.status(403).json({ error: 'Account is not allowed to administer this site' });
    return null;
  }

  return data.user;
}
