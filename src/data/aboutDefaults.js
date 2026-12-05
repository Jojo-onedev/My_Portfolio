/**
 * Données CV par défaut — source unique partagée entre :
 *  - l'admin (AboutManager) pour l'affichage initial
 *  - l'API (api/_aboutData.js) pour le fallback public quand rien n'est sauvegardé
 *
 * Toute modification depuis l'admin est stockée dans Supabase (table `settings`)
 * et prend le pas sur ces valeurs.
 */

export const DEFAULT_ACADEMIC = [
  {
    id: 1,
    degree: 'Licence en Informatique',
    institution: 'Burkina Institute of Technology',
    period: '2023-10-01 — 2026-08-01',
    description: "Spécialisation en génie logiciel et développement d'applications.",
  },
  {
    id: 2,
    degree: 'Baccalauréat série scientifique',
    institution: 'Collège Sainte Thérèse de Zoula',
    period: '2022-10-01 — 2023-09-01',
    description: 'Enseignement général, série scientifique.',
  },
];

export const DEFAULT_PROFESSIONAL = [
  {
    id: 1,
    title: 'Développeur web Front-end',
    company: 'MIABE HACKTHON 2026 — Équipe ChainUp',
    period: '2026-04-01 — 2026-06-01',
    description: "Remporté le 1er prix du MIABE Hackathon 2026. Conçu et développé une application web blockchain pour la vérification des diplômes.",
  },
  {
    id: 2,
    title: 'Développeur web Full-stack',
    company: "Voix de la santé",
    period: '2025-07-01 — 2025-09-01',
    description: "Conçu et déployé une plateforme web (site web) de blog pour la publication d'articles de sensibilisation à la santé, en utilisant React, Tailwind et Python (Flask).",
  },
  {
    id: 3,
    title: 'Stagiaire',
    company: 'Alphabeclic',
    period: '2025-08-01 — 2025-09-01',
    description: "Automatisé des flux de travail et tâches informatiques avec n8n pour améliorer l'efficacité des processus. Acquis de nouvelles compétences techniques en développement d'outils de gestion numérique à distance.",
  },
  {
    id: 4,
    title: 'Stagiaire',
    company: 'E-Santé',
    period: '2024-08-01 — 2024-09-01',
    description: "Renforcé mes compétences en Python pour le développement d'applications web et d'outils de gestion numérique.",
  },
];

export const DEFAULT_CERTIFICATES = [
  { id: 1, name: 'MIABE Hackathon 2026 — 1er Prix', issuer: 'MIABE', year: '2026', icon: 'trophy' },
  { id: 2, name: 'Licence en Informatique', issuer: 'Burkina Institute of Technology', year: '2026', icon: 'graduationCap' },
  { id: 3, name: 'Baccalauréat Série Scientifique', issuer: 'Collège Sainte Thérèse de Zoula', year: '2023', icon: 'certificate' },
];

export const DEFAULT_SKILLS = [
  { id: 1, name: 'HTML', level: 'Avancé' },
  { id: 2, name: 'CSS', level: 'Avancé' },
  { id: 3, name: 'JavaScript', level: 'Intermédiaire' },
  { id: 4, name: 'React JS', level: 'Débutant' },
  { id: 5, name: 'Tailwind', level: 'Intermédiaire' },
  { id: 6, name: 'Python (Flask)', level: 'Intermédiaire' },
  { id: 7, name: 'Git', level: 'Intermédiaire' },
  { id: 8, name: 'GitHub', level: 'Intermédiaire' },
  { id: 9, name: 'Travail en équipe', level: 'Bon' },
  { id: 10, name: 'Communication', level: 'Bon' },
  { id: 11, name: 'Autodidacte', level: 'Bon' },
];

export const ABOUT_DEFAULTS = {
  academic: DEFAULT_ACADEMIC,
  professional: DEFAULT_PROFESSIONAL,
  certificates: DEFAULT_CERTIFICATES,
  skills: DEFAULT_SKILLS,
};
