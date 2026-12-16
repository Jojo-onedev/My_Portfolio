import { randomBytes } from 'node:crypto';

/**
 * Admin image uploads are sent as small base64 data URLs (the browser resizes
 * and crops the visual to the shop's 16:10 ratio before uploading), then stored
 * in the public Supabase Storage bucket used by the portfolio.
 */
export const IMAGE_UPLOAD_BUCKET = 'portfolio-images';
export const MAX_IMAGE_UPLOAD_BYTES = 4 * 1024 * 1024;

const EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

const DATA_URL_RE = /^data:(image\/(?:jpeg|png|webp|avif));base64,([A-Za-z0-9+/=\s]+)$/;

function hasValidSignature(buffer, contentType) {
  if (contentType === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (contentType === 'image/png') {
    const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return buffer.length >= signature.length && signature.every((byte, index) => buffer[index] === byte);
  }
  if (contentType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (contentType === 'image/avif') {
    if (buffer.length < 12 || buffer.subarray(4, 8).toString('ascii') !== 'ftyp') return false;
    const brand = buffer.subarray(8, 12).toString('ascii');
    return brand === 'avif' || brand === 'avis';
  }
  return false;
}

/** Validate and decode a base64 image data URL. */
export function parseImageDataUrl(input) {
  const value = typeof input === 'string' ? input.trim() : '';
  if (!value) return { error: 'missing_image' };
  if (value.length > Math.ceil(MAX_IMAGE_UPLOAD_BYTES * 1.4)) return { error: 'image_too_large' };

  const match = DATA_URL_RE.exec(value);
  if (!match) return { error: 'invalid_image' };

  const contentType = match[1];
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (!buffer.length) return { error: 'invalid_image' };
  if (buffer.length > MAX_IMAGE_UPLOAD_BYTES) return { error: 'image_too_large' };
  if (!hasValidSignature(buffer, contentType)) return { error: 'invalid_image' };

  return { buffer, contentType, extension: EXTENSIONS[contentType] };
}

/** Build a unique storage path under an allowed folder. */
export function buildUploadPath(extension, now = Date.now(), folder = 'shop') {
  const safeFolder = folder === 'projects' ? 'projects' : 'shop';
  return `${safeFolder}/${now}-${randomBytes(6).toString('hex')}.${extension}`;
}
