import { describe, expect, it } from 'vitest';
import {
  ESTIMATE_DRAFT_KEY,
  buildEstimateSummary,
  computeEstimate,
  getEstimatorOption,
  getEstimatorPages,
  getEstimatorType,
  getEstimatorUrgency,
} from './estimator.js';
import { PRICING_PLANS } from './pricing.js';

function priceFloor(price) {
  const match = String(price).match(/(\d[\d\s\u00a0,]*)\s*–/);
  return Number(match[1].replace(/[^\d]/g, ''));
}

describe('project estimator model', () => {
  it('falls back to the first entry for unknown ids', () => {
    expect(getEstimatorType('nope').id).toBe('site-vitrine');
    expect(getEstimatorPages('nope').id).toBe('one-page');
    expect(getEstimatorUrgency('nope').id).toBe('normal');
    expect(getEstimatorOption('nope')).toBeNull();
  });

  it('computes a rounded range and timeline for defaults', () => {
    const estimate = computeEstimate();
    expect(estimate.currency).toBe('XOF');
    expect(estimate.total).toBe(250000);
    expect(estimate.rangeMin).toBe(250000);
    expect(estimate.rangeMax).toBe(290000);
    expect(estimate.daysMin).toBe(10);
    expect(estimate.daysMax).toBe(20);
    expect(estimate.recurringMonthly).toBe(0);
  });

  it('adds pages and options, and separates recurring fees', () => {
    const estimate = computeEstimate({
      typeId: 'e-commerce',
      pagesId: 'standard',
      optionIds: ['seo', 'maintenance', 'seo'],
      urgencyId: 'normal',
    });

    expect(estimate.options).toHaveLength(2);
    expect(estimate.optionsTotal).toBe(90000);
    expect(estimate.subtotal).toBe(600000 + 100000 + 90000);
    expect(estimate.total).toBe(790000);
    expect(estimate.recurringMonthly).toBe(30000);
    expect(estimate.oneTimeOptions.map((option) => option.id)).toEqual(['seo']);
    expect(estimate.daysMin).toBe(24);
    expect(estimate.daysMax).toBe(43);
  });

  it('applies the express factor to price and timeline', () => {
    const estimate = computeEstimate({
      typeId: 'site-vitrine',
      pagesId: 'standard',
      optionIds: ['multilingue'],
      urgencyId: 'express',
    });

    expect(estimate.subtotal).toBe(470000);
    expect(estimate.total).toBe(590000);
    expect(estimate.daysMin).toBe(Math.max(3, Math.round((10 + 5) * 0.7)));
    expect(estimate.daysMax).toBe(Math.round((20 + 5) * 0.7));
  });

  it('keeps public pricing floors aligned with the estimator', () => {
    const plan = (id) => PRICING_PLANS.find((item) => item.id === id);
    const pairs = [
      ['site-essentiel', computeEstimate({ typeId: 'site-vitrine' }).total],
      ['site-pro', computeEstimate({ typeId: 'refonte' }).total],
      ['boutique-en-ligne', computeEstimate({ typeId: 'e-commerce' }).total],
      ['application-metier', computeEstimate({ typeId: 'application-web' }).total],
    ];

    for (const [planId, floor] of pairs) {
      expect(priceFloor(plan(planId).fr.price)).toBe(floor);
      expect(priceFloor(plan(planId).en.price)).toBe(floor);
    }

    const maintenance = getEstimatorOption('maintenance').add;
    expect(priceFloor(plan('maintenance').fr.price)).toBe(maintenance);
    expect(priceFloor(plan('maintenance').en.price)).toBe(maintenance);
  });

  it('builds a localized summary and keeps the draft key stable', () => {
    const estimate = computeEstimate({
      typeId: 'application-web',
      pagesId: 'extended',
      optionIds: ['paiement'],
      urgencyId: 'express',
    });

    const french = buildEstimateSummary(estimate, 'fr');
    expect(french.text).toContain('Application web sur mesure');
    expect(french.text).toContain('6 à 12 pages');
    expect(french.text).toContain('Paiement en ligne');
    expect(french.text).toContain('Priorité express');
    expect(french.text).toContain('XOF');
    expect(french.delay).toContain('jours');

    const english = buildEstimateSummary(estimate, 'en');
    expect(english.text).toContain('Custom web application');
    expect(english.text).toContain('Timeline');
    expect(english.delay).toContain('days');
    expect(ESTIMATE_DRAFT_KEY).toBe('pf-estimate-draft');
  });
});
