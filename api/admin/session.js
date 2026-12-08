import { supabase, missingConfig, configError } from '../_supabase.js';
import { bearerToken, isAdminUser } from '../_adminAuth.js';
import { enforceRateLimit } from '../_rateLimit.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'admin:session',
      limit: 60,
      windowSeconds: 60,
    }))
  ) {
    return undefined;
  }

  if (missingConfig) return res.status(500).json(configError());

  const token = bearerToken(req);
  if (!token) return res.status(401).json({ error: 'Missing access token' });

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }

  const admin = await isAdminUser(data.user);

  return res.status(200).json({
    admin,
    email: data.user.email || null,
    userId: data.user.id,
  });
}
