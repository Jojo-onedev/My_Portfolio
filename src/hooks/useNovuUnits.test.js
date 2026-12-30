import { describe, expect, it } from 'vitest';
import { applyNovuUnits } from './useNovuUnits';

describe('applyNovuUnits', () => {
  it('computes desktop units from a 1440 design width', () => {
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1440 });
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 });

    applyNovuUnits();

    expect(document.documentElement.style.getPropertyValue('--nv-vw')).toBe('1440px');
    expect(parseFloat(document.documentElement.style.getPropertyValue('--nv-u'))).toBeCloseTo(1);
  });

  it('caps mobile units on wide phones and tablets', () => {
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 390 });
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });

    applyNovuUnits();

    expect(parseFloat(document.documentElement.style.getPropertyValue('--nv-u'))).toBeCloseTo(1);
  });
});
