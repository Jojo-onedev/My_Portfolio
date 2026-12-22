import { describe, expect, it } from 'vitest';
import {
  CASE_STUDIES,
  buildCaseStudy,
  findProjectBySlug,
  getProjectSlug,
} from './caseStudies.js';

describe('project case studies', () => {
  it('derives a stable slug from the explicit slug or the title', () => {
    expect(getProjectSlug({ id: 'p1', title: 'Mon Projet Génial' })).toBe('mon-projet-genial');
    expect(getProjectSlug({ id: 'p1', slug: 'custom-slug', title: 'Autre' })).toBe('custom-slug');
    expect(getProjectSlug({ id: 'p1', title: 'Été 2025' })).toBe('ete-2025');
    expect(getProjectSlug({})).toBe('projet');
  });

  it('finds projects by slug or id', () => {
    const projects = [
      { id: 'p1', title: 'Mon Projet Génial' },
      { id: 'p2', slug: 'custom-slug', title: 'Autre' },
    ];
    expect(findProjectBySlug(projects, 'mon-projet-genial')).toBe(projects[0]);
    expect(findProjectBySlug(projects, 'custom-slug')).toBe(projects[1]);
    expect(findProjectBySlug(projects, 'p2')).toBe(projects[1]);
    expect(findProjectBySlug(projects, '')).toBeNull();
    expect(findProjectBySlug(projects, 'unknown')).toBeNull();
  });

  it('builds a curated case study in the requested language', () => {
    const project = { id: 'shoes', title: 'Shoes Landing Page', description: 'Vitrine' };
    const french = buildCaseStudy(project, 'fr');
    expect(french.slug).toBe('shoes-landing-page');
    expect(french.challenge).toBe(CASE_STUDIES['shoes-landing-page'].challenge.fr);
    expect(french.solution).toBe(CASE_STUDIES['shoes-landing-page'].solution.fr);
    expect(french.features.length).toBeGreaterThan(0);
    expect(french.outcomes.length).toBeGreaterThan(0);
    expect(french.stack).toEqual(['HTML', 'CSS', 'JavaScript']);
    expect(french.challengeTitle).toBe('Le défi');

    const english = buildCaseStudy(project, 'en');
    expect(english.challenge).toBe(CASE_STUDIES['shoes-landing-page'].challenge.en);
    expect(english.challengeTitle).toBe('The challenge');
    expect(english.yearLabel).toBe('Year');
  });

  it('uses project-specific fields over curated content', () => {
    const project = {
      id: 'shoes',
      title: 'Shoes',
      description: 'Description du projet',
      year: '2026',
      role: { fr: 'Lead dev', en: 'Lead developer' },
      duration: '4 semaines',
      stack: ['Next.js'],
      challenge: { fr: 'Défi sur mesure', en: 'Custom challenge' },
      solution: { fr: 'Solution sur mesure', en: 'Custom solution' },
      features: [{ fr: 'Fonction A', en: 'Feature A' }],
      outcomes: [{ fr: 'Résultat A', en: 'Outcome A' }],
    };

    const study = buildCaseStudy(project, 'fr');
    expect(study.year).toBe('2026');
    expect(study.role).toBe('Lead dev');
    expect(study.duration).toBe('4 semaines');
    expect(study.stack).toEqual(['Next.js']);
    expect(study.challenge).toBe('Défi sur mesure');
    expect(study.features).toEqual(['Fonction A']);
    expect(study.outcomes).toEqual(['Résultat A']);
  });

  it('falls back to a generic template for unknown projects', () => {
    const study = buildCaseStudy(
      { id: 'new', title: 'Nouveau projet', description: 'Un besoin concret' },
      'fr'
    );
    expect(study.slug).toBe('nouveau-projet');
    expect(study.challenge).toBe('Un besoin concret');
    expect(study.solution).toContain('sur mesure');
    expect(study.features).toEqual([]);
    expect(study.outcomes).toEqual([]);

    const english = buildCaseStudy({ id: 'new' }, 'en');
    expect(english.title).toBe('Project');
    expect(english.solution).toContain('custom build');
  });
});
