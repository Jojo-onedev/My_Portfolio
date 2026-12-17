import {
  supabase,
  missingConfig,
  configError,
  hasServiceKey,
  writeKeyError,
  fail,
} from '../../../_supabase.js';
import { requireAdmin } from '../../../_adminAuth.js';
import { enforceRateLimit } from '../../../_rateLimit.js';
import {
  IMAGE_UPLOAD_BUCKET,
  buildUploadPath,
  parseImageDataUrl,
} from '../../../_adminUploads.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (missingConfig) return res.status(500).json(configError());
  if (!hasServiceKey) return res.status(500).json(writeKeyError());

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  if (
    !(await enforceRateLimit(req, res, {
      namespace: 'admin:uploads:image',
      key: admin.id || admin.email || 'admin',
      limit: 20,
      windowSeconds: 600,
    }))
  ) {
    return;
  }

  const parsed = parseImageDataUrl(req.body?.dataUrl ?? req.body?.image);
  if (parsed.error === 'image_too_large') {
    return res.status(413).json({
      error: 'Image trop volumineuse.',
      hint: 'Choisissez une image plus légère (4 Mo maximum une fois compressée).',
    });
  }
  if (parsed.error) {
    return res.status(400).json({
      error: 'Image invalide.',
      hint: 'Formats acceptés : JPG, PNG, WebP ou AVIF.',
    });
  }

  try {
    const folder = req.body?.folder === 'projects' ? 'projects' : 'shop';
    const path = buildUploadPath(parsed.extension, Date.now(), folder);
    const bucket = supabase.storage.from(IMAGE_UPLOAD_BUCKET);
    const { error } = await bucket.upload(path, parsed.buffer, {
      contentType: parsed.contentType,
      cacheControl: '31536000',
      upsert: false,
    });

    if (error) return fail(res, error, 'Admin image upload error');

    const { data } = bucket.getPublicUrl(path);
    return res.status(201).json({ url: data.publicUrl, path });
  } catch (error) {
    return fail(res, error, 'Admin image upload error');
  }
}
