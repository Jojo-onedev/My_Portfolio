import { describe, expect, it } from 'vitest';
import { PROJECT_IMAGE_RATIO, computeCoverCrop, validateImageFile } from './imageUpload';

describe('shop image preparation', () => {
  it('crops landscape images horizontally around the center', () => {
    const crop = computeCoverCrop(2000, 1000);
    expect(crop.sx).toBeCloseTo(200);
    expect(crop.sy).toBe(0);
    expect(crop.sw).toBeCloseTo(1600);
    expect(crop.sh).toBe(1000);
  });

  it('crops portrait images vertically around the center', () => {
    const crop = computeCoverCrop(1000, 1000);
    expect(crop.sx).toBe(0);
    expect(crop.sy).toBeCloseTo(187.5);
    expect(crop.sw).toBe(1000);
    expect(crop.sh).toBeCloseTo(625);
  });

  it('keeps an exact 16:10 image uncropped', () => {
    const crop = computeCoverCrop(1600, 1000);
    expect(crop).toEqual({ sx: 0, sy: 0, sw: 1600, sh: 1000 });
  });

  it('crops project images to 16:9', () => {
    const crop = computeCoverCrop(1600, 1200, PROJECT_IMAGE_RATIO);
    expect(crop.sx).toBe(0);
    expect(crop.sy).toBeCloseTo(150);
    expect(crop.sw).toBe(1600);
    expect(crop.sh).toBeCloseTo(900);
  });

  it('handles invalid dimensions safely', () => {
    expect(computeCoverCrop(0, 1000)).toEqual({ sx: 0, sy: 0, sw: 0, sh: 0 });
    expect(computeCoverCrop(Number.NaN, 1000)).toEqual({ sx: 0, sy: 0, sw: 0, sh: 0 });
  });

  it('validates file type and size', () => {
    expect(validateImageFile(null)).toBeTruthy();
    expect(validateImageFile({ type: 'application/pdf', size: 10 })).toBeTruthy();
    expect(validateImageFile({ type: 'image/png', size: 16 * 1024 * 1024 })).toBeTruthy();
    expect(validateImageFile({ type: 'image/png', size: 1024 })).toBe('');
  });
});
