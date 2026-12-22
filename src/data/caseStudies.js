import { slugify } from '../utils/slug.js';

/**
 * Curated case studies, keyed by project slug.
 *
 * Project rows come from the admin-managed `projects` table (title, description,
 * image, link, category). Case study copy adds context, approach and outcomes
 * without inventing metrics; unknown projects fall back to a generic template
 * built from their row.
 */
export const CASE_STUDIES = {
  'shoes-landing-page': {
    category: 'web',
    year: '2024',
    role: { fr: 'Design & développement', en: 'Design & development' },
    duration: { fr: '2 semaines', en: '2 weeks' },
    stack: ['HTML', 'CSS', 'JavaScript'],
    challenge: {
      fr: 'Présenter une collection de chaussures en ligne avec une page unique capable de capter l’attention et de guider vers l’achat.',
      en: 'Showcase a shoe collection online with a single page that captures attention and guides visitors toward a purchase.',
    },
    solution: {
      fr: 'Une landing page rythmée autour de visuels plein écran, d’une hiérarchie claire entre les modèles et d’appels à l’action répétés tout au long du parcours.',
      en: 'A paced landing page built around full-screen visuals, a clear hierarchy between models, and repeated calls to action throughout the journey.',
    },
    features: [
      { fr: 'Hero plein écran avec message produit immédiat', en: 'Full-screen hero with an immediate product message' },
      { fr: 'Grille de modèles lisible sur mobile', en: 'Model grid that stays readable on mobile' },
      { fr: 'Appels à l’action orientés conversion', en: 'Conversion-oriented calls to action' },
    ],
    outcomes: [
      { fr: 'Une vitrine cohérente avec l’identité de la marque', en: 'A storefront consistent with the brand identity' },
      { fr: 'Un parcours simple du premier regard jusqu’à la commande', en: 'A simple path from first glance to order' },
    ],
  },
  'loop-studio-landing-page': {
    category: 'dev',
    year: '2024',
    role: { fr: 'Design & intégration', en: 'Design & front-end' },
    duration: { fr: '2 semaines', en: '2 weeks' },
    stack: ['HTML', 'CSS', 'JavaScript'],
    challenge: {
      fr: 'Faire découvrir un studio de réalité virtuelle et donner envie de tester l’expérience dès la première visite.',
      en: 'Introduce a virtual reality studio and make visitors want to try the experience on their first visit.',
    },
    solution: {
      fr: 'Une page immersive qui met l’univers du studio en avant, avec des sections courtes, des visuels forts et une navigation fluide.',
      en: 'An immersive page that puts the studio universe front and center, with short sections, strong visuals and smooth navigation.',
    },
    features: [
      { fr: 'Direction artistique immersive', en: 'Immersive art direction' },
      { fr: 'Sections de présentation synthétiques', en: 'Concise presentation sections' },
      { fr: 'Mise en page responsive', en: 'Responsive layout' },
    ],
    outcomes: [
      { fr: 'Une identité clairement différenciante', en: 'A clearly distinctive identity' },
      { fr: 'Une lecture rapide de l’offre sur tous les écrans', en: 'An offer that reads quickly on any screen' },
    ],
  },
  'job-application-tracker': {
    category: 'ui',
    year: '2024',
    role: { fr: 'Conception & développement', en: 'Design & development' },
    duration: { fr: '1 semaine', en: '1 week' },
    stack: ['JavaScript', 'React', 'Stockage local'],
    challenge: {
      fr: 'Organiser ses candidatures sans tableur : savoir quelles offres ont été envoyées, où en est chaque réponse et quoi relancer.',
      en: 'Organize job applications without a spreadsheet: know what was sent, where each reply stands and what to follow up on.',
    },
    solution: {
      fr: 'Un outil léger centré sur l’essentiel : ajouter une candidature, suivre son statut et supprimer celles qui ne sont plus utiles.',
      en: 'A lightweight tool focused on essentials: add an application, track its status and remove entries that are no longer useful.',
    },
    features: [
      { fr: 'Ajout rapide d’une candidature', en: 'Quick application entry' },
      { fr: 'Suivi des statuts', en: 'Status tracking' },
      { fr: 'Suppression en un clic', en: 'One-click removal' },
    ],
    outcomes: [
      { fr: 'Une vision claire de sa recherche d’emploi', en: 'A clear view of the job search' },
      { fr: 'Moins d’oublis dans les relances', en: 'Fewer forgotten follow-ups' },
    ],
  },
  'laravel-library-management-system': {
    category: 'dev',
    year: '2024',
    role: { fr: 'Développement back-end', en: 'Back-end development' },
    duration: { fr: '3 semaines', en: '3 weeks' },
    stack: ['Laravel', 'PHP', 'MySQL', 'Blade'],
    challenge: {
      fr: 'Centraliser la gestion d’une bibliothèque : catalogue, adhérents et prêts, avec des règles métier simples à comprendre.',
      en: 'Centralize library management: catalogue, members and loans, with business rules that are easy to understand.',
    },
    solution: {
      fr: 'Une application Laravel structurée autour de modèles clairs, de contrôleurs dédiés et d’une interface d’administration épurée.',
      en: 'A Laravel application structured around clear models, dedicated controllers and a clean admin interface.',
    },
    features: [
      { fr: 'Gestion du catalogue et des ouvrages', en: 'Catalogue and book management' },
      { fr: 'Suivi des adhérents et des prêts', en: 'Member and loan tracking' },
      { fr: 'Authentification et rôles', en: 'Authentication and roles' },
    ],
    outcomes: [
      { fr: 'Des opérations quotidiennes regroupées au même endroit', en: 'Daily operations gathered in one place' },
      { fr: 'Une base solide pour ajouter des fonctionnalités', en: 'A solid base for future features' },
    ],
  },
  portfolio: {
    category: 'web',
    year: '2025',
    role: { fr: 'Design, développement & SEO technique', en: 'Design, development & technical SEO' },
    duration: { fr: 'En continu', en: 'Ongoing' },
    stack: ['React', 'Vite', 'Tailwind CSS', 'Vercel', 'Supabase'],
    challenge: {
      fr: 'Présenter des services numériques, publier des contenus et vendre des formations en ligne depuis un site rapide, accessible et simple à administrer.',
      en: 'Present digital services, publish content and sell online courses from a fast, accessible website that is easy to manage.',
    },
    solution: {
      fr: 'Un portfolio sur mesure avec une vitrine publique, un espace d’administration sécurisé, une boutique connectée à un paiement Mobile Money et carte, et une base SEO/AEO complète.',
      en: 'A custom portfolio with a public site, a secure admin area, a shop connected to Mobile Money and card payments, and a complete SEO/AEO foundation.',
    },
    features: [
      { fr: 'Espace admin protégé (2FA, passkeys, sessions)', en: 'Protected admin area (2FA, passkeys, sessions)' },
      { fr: 'Boutique en ligne avec paiement SebPay et livraison automatique', en: 'Online shop with SebPay payment and automatic delivery' },
      { fr: 'SEO technique : métadonnées, JSON-LD, sitemap, flux RSS, images OG', en: 'Technical SEO: metadata, JSON-LD, sitemap, RSS feed, OG images' },
      { fr: 'Thème clair et thème sombre accessibles', en: 'Accessible light and dark themes' },
    ],
    outcomes: [
      { fr: 'Un site autonome, administrable sans intervention technique', en: 'A self-sufficient site that can be managed without technical help' },
      { fr: 'Une base solide pour publier, vendre et suivre les demandes', en: 'A solid foundation to publish, sell and track requests' },
    ],
  },
};

/** Stable URL slug for a project row (explicit slug, else slugified title). */
export function getProjectSlug(project = {}) {
  const explicit = String(project.slug || '').trim();
  if (explicit) return slugify(explicit) || explicit;
  return slugify(project.title || '') || String(project.id || 'projet');
}

export function findProjectBySlug(projects = [], slug = '') {
  const target = String(slug || '').trim();
  if (!target) return null;
  return (
    projects.find((project) => getProjectSlug(project) === target) ||
    projects.find((project) => String(project.id) === target) ||
    null
  );
}

function pickLocalized(value, lang, fallback = '') {
  if (value == null) return fallback;
  if (typeof value === 'string') return value;
  return value[lang] || value.fr || fallback;
}

/**
 * Build the full case study view-model for a project row in the given language.
 */
export function buildCaseStudy(project = {}, lang = 'fr') {
  const slug = getProjectSlug(project);
  const curated = CASE_STUDIES[slug] || {};
  const french = lang !== 'en';
  const title = project.title || (french ? 'Projet' : 'Project');
  const description = project.description || '';
  const category = project.category || curated.category || 'web';

  const list = (items, fallback) => {
    if (!Array.isArray(items) || items.length === 0) return fallback;
    return items.map((item) => pickLocalized(item, lang)).filter(Boolean);
  };

  const stack = Array.isArray(project.stack) && project.stack.length
    ? project.stack.map(String)
    : curated.stack || [];

  return {
    slug,
    id: project.id || slug,
    title,
    category,
    image: project.image || '',
    link: project.link || '',
    description,
    year: project.year || curated.year || '',
    role: pickLocalized(project.role, lang, pickLocalized(curated.role, lang, '')),
    duration: pickLocalized(project.duration, lang, pickLocalized(curated.duration, lang, '')),
    stack,
    challenge:
      pickLocalized(project.challenge, lang) ||
      pickLocalized(curated.challenge, lang, description || (french
        ? 'Concevoir une solution claire et utile autour d’un besoin concret.'
        : 'Design a clear, useful solution around a concrete need.')),
    solution:
      pickLocalized(project.solution, lang) ||
      pickLocalized(curated.solution, lang, french
        ? 'Une réalisation sur mesure, pensée pour être rapide, lisible et simple à faire évoluer.'
        : 'A custom build designed to be fast, readable and easy to evolve.'),
    features: list(project.features, list(curated.features, [])),
    outcomes: list(project.outcomes, list(curated.outcomes, [])),
    roleLabel: french ? 'Rôle' : 'Role',
    yearLabel: french ? 'Année' : 'Year',
    durationLabel: french ? 'Durée' : 'Duration',
    stackLabel: french ? 'Technologies' : 'Tech stack',
    contextTitle: french ? 'Le contexte' : 'Context',
    challengeTitle: french ? 'Le défi' : 'The challenge',
    solutionTitle: french ? 'La solution' : 'The solution',
    featuresTitle: french ? 'Points clés' : 'Key features',
    outcomesTitle: french ? 'Ce que ça apporte' : 'What it delivers',
  };
}
