import { describe, expect, it } from 'vitest';
import { buildUploadPath, parseImageDataUrl } from './_adminUploads.js';

const dataUrl = (type, bytes) =>
  `data:${type};base64,${Buffer.from(bytes).toString('base64')}`;

describe('admin image uploads', () => {
  it('accepts valid image signatures', () => {
    const png = parseImageDataUrl(dataUrl('image/png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    expect(png.contentType).toBe('image/png');
    expect(png.extension).toBe('png');
    expect(png.buffer.length).toBe(8);

    const jpeg = parseImageDataUrl(dataUrl('image/jpeg', [0xff, 0xd8, 0xff, 0xe0]));
    expect(jpeg.extension).toBe('jpg');

    const webp = parseImageDataUrl(dataUrl('image/webp', Buffer.from('RIFF\0\0\0\0WEBP', 'binary')));
    expect(webp.extension).toBe('webp');
  });

  it('rejects spoofed or missing images', () => {
    expect(parseImageDataUrl('')).toEqual({ error: 'missing_image' });
    expect(parseImageDataUrl('https://example.com/image.png')).toEqual({ error: 'invalid_image' });
    expect(parseImageDataUrl(dataUrl('image/png', [0xff, 0xd8, 0xff, 0xe0]))).toEqual({
      error: 'invalid_image',
    });
    expect(parseImageDataUrl('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=')).toEqual({
      error: 'invalid_image',
    });
  });

  it('rejects oversized payloads', () => {
    expect(parseImageDataUrl(`data:image/png;base64,${'A'.repeat(6_000_000)}`)).toEqual({
      error: 'image_too_large',
    });
  });

  it('builds unique storage paths in allowed folders', () => {
    const first = buildUploadPath('webp', 1234567890);
    const second = buildUploadPath('webp', 1234567890);
    expect(first).toMatch(/^shop\/1234567890-[a-f0-9]{12}\.webp$/);
    expect(second).not.toBe(first);
    expect(buildUploadPath('jpg', 1234567890, 'projects')).toMatch(
      /^projects\/1234567890-[a-f0-9]{12}\.jpg$/
    );
    expect(buildUploadPath('jpg', 1234567890, '..')).toMatch(/^shop\//);
  });
});
