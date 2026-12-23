/**
 * Project estimator model (XOF, indicative ranges).
 *
 * Prices are deliberately broad, round ranges: the estimator gives an order of
 * magnitude and a timeline, then the visitor sends the summary with their quote
 * request. Never treat the result as a binding quote.
 */
export const ESTIMATOR_CURRENCY = 'XOF';
export const ESTIMATE_DRAFT_KEY = 'pf-estimate-draft';

export const ESTIMATOR_TYPES = [
  {
    id: 'site-vitrine',
    contactType: 'site-vitrine',
    base: 250000,
    days: [10, 20],
    fr: {
      label: 'Site vitrine / Portfolio',
      description: 'Présenter votre activité, capter des contacts et inspirer confiance.',
    },
    en: {
      label: 'Business website / Portfolio',
      description: 'Present your business, capture leads and build trust.',
    },
  },
  {
    id: 'e-commerce',
    contactType: 'e-commerce',
    base: 600000,
    days: [21, 40],
    fr: {
      label: 'Boutique en ligne',
      description: 'Catalogue, panier, paiement Mobile Money ou carte et suivi des commandes.',
    },
    en: {
      label: 'Online store',
      description: 'Catalog, cart, Mobile Money or card payment and order tracking.',
    },
  },
  {
    id: 'application-web',
    contactType: 'application-web',
    base: 900000,
    days: [30, 60],
    fr: {
      label: 'Application web sur mesure',
      description: 'Outil métier, tableau de bord ou espace client adapté à vos processus.',
    },
    en: {
      label: 'Custom web application',
      description: 'Business tool, dashboard or client portal tailored to your workflow.',
    },
  },
  {
    id: 'refonte',
    contactType: 'refonte',
    base: 350000,
    days: [14, 28],
    fr: {
      label: 'Refonte / Modernisation',
      description: 'Un site existant plus rapide, plus clair et plus agréable sur mobile.',
    },
    en: {
      label: 'Redesign / Modernization',
      description: 'A faster, clearer and more mobile-friendly version of an existing site.',
    },
  },
  {
    id: 'outil-sur-mesure',
    contactType: 'autre',
    base: 600000,
    days: [25, 50],
    fr: {
      label: 'Outil sur mesure / Autre',
      description: 'Automatisation, intégration ou besoin spécifique à étudier ensemble.',
    },
    en: {
      label: 'Custom tool / Other',
      description: 'Automation, integration or a specific need to scope together.',
    },
  },
];

export const ESTIMATOR_PAGES = [
  {
    id: 'one-page',
    add: 0,
    fr: { label: '1 page (one-page)' },
    en: { label: '1 page (one-pager)' },
  },
  {
    id: 'standard',
    add: 100000,
    fr: { label: '2 à 5 pages' },
    en: { label: '2 to 5 pages' },
  },
  {
    id: 'extended',
    add: 250000,
    fr: { label: '6 à 12 pages' },
    en: { label: '6 to 12 pages' },
  },
  {
    id: 'large',
    add: 500000,
    fr: { label: 'Plus de 12 pages' },
    en: { label: 'More than 12 pages' },
  },
];

export const ESTIMATOR_OPTIONS = [
  {
    id: 'seo',
    add: 60000,
    days: 3,
    fr: { label: 'SEO technique & données structurées' },
    en: { label: 'Technical SEO & structured data' },
  },
  {
    id: 'multilingue',
    add: 120000,
    days: 5,
    fr: { label: 'Site bilingue (français / anglais)' },
    en: { label: 'Bilingual website (French / English)' },
  },
  {
    id: 'paiement',
    add: 150000,
    days: 7,
    fr: { label: 'Paiement en ligne (Mobile Money / carte)' },
    en: { label: 'Online payment (Mobile Money / card)' },
  },
  {
    id: 'reservation',
    add: 120000,
    days: 5,
    fr: { label: 'Réservation / prise de rendez-vous' },
    en: { label: 'Booking / appointment scheduling' },
  },
  {
    id: 'espace-client',
    add: 250000,
    days: 10,
    fr: { label: 'Espace client / tableau de bord admin' },
    en: { label: 'Client portal / admin dashboard' },
  },
  {
    id: 'contenus',
    add: 80000,
    days: 3,
    fr: { label: 'Accompagnement contenus (textes, visuels)' },
    en: { label: 'Content support (copy, visuals)' },
  },
  {
    id: 'maintenance',
    add: 30000,
    days: 0,
    recurring: true,
    fr: { label: 'Maintenance mensuelle (option)' },
    en: { label: 'Monthly maintenance (optional)' },
  },
];

export const ESTIMATOR_URGENCY = [
  {
    id: 'normal',
    priceFactor: 1,
    daysFactor: 1,
    fr: { label: 'Délai standard', description: 'Planning confortable et validations incluses.' },
    en: { label: 'Standard timeline', description: 'Comfortable schedule with reviews included.' },
  },
  {
    id: 'express',
    priceFactor: 1.25,
    daysFactor: 0.7,
    fr: { label: 'Priorité express', description: 'Votre projet passe en tête de planning (+25 %).' },
    en: { label: 'Express priority', description: 'Your project moves to the front of the queue (+25%).' },
  },
];

const roundTo = (value, step = 5000) => Math.round(value / step) * step;

export function getEstimatorType(id) {
  return ESTIMATOR_TYPES.find((item) => item.id === id) || ESTIMATOR_TYPES[0];
}

export function getEstimatorPages(id) {
  return ESTIMATOR_PAGES.find((item) => item.id === id) || ESTIMATOR_PAGES[0];
}

export function getEstimatorUrgency(id) {
  return ESTIMATOR_URGENCY.find((item) => item.id === id) || ESTIMATOR_URGENCY[0];
}

export function getEstimatorOption(id) {
  return ESTIMATOR_OPTIONS.find((item) => item.id === id) || null;
}

/** Compute an indicative price range and timeline from the visitor's choices. */
export function computeEstimate({
  typeId = 'site-vitrine',
  pagesId = 'one-page',
  optionIds = [],
  urgencyId = 'normal',
} = {}) {
  const type = getEstimatorType(typeId);
  const pages = getEstimatorPages(pagesId);
  const urgency = getEstimatorUrgency(urgencyId);

  const uniqueOptionIds = Array.from(new Set(Array.isArray(optionIds) ? optionIds : []));
  const options = uniqueOptionIds.map(getEstimatorOption).filter(Boolean);
  const optionsTotal = options.reduce((sum, option) => sum + option.add, 0);
  const optionsDays = options.reduce((sum, option) => sum + (option.days || 0), 0);
  const oneTimeOptions = options.filter((option) => !option.recurring);

  const baseSubtotal = type.base + pages.add + optionsTotal;
  const total = roundTo(baseSubtotal * urgency.priceFactor);

  const rawMinDays = (type.days[0] + optionsDays) * urgency.daysFactor;
  const rawMaxDays = (type.days[1] + optionsDays) * urgency.daysFactor;
  const daysMin = Math.max(3, Math.round(rawMinDays));
  const daysMax = Math.max(daysMin + 2, Math.round(rawMaxDays));

  return {
    currency: ESTIMATOR_CURRENCY,
    type,
    pages,
    urgency,
    options,
    oneTimeOptions,
    base: type.base,
    pagesAdd: pages.add,
    optionsTotal,
    subtotal: baseSubtotal,
    total,
    // The displayed floor matches the public "from" price; the ceiling leaves
    // room for the adjustments discussed once the exact scope is known.
    rangeMin: roundTo(total),
    rangeMax: roundTo(total * 1.15),
    daysMin,
    daysMax,
    recurringMonthly: options
      .filter((option) => option.recurring)
      .reduce((sum, option) => sum + option.add, 0),
  };
}

/** Human-readable summary used to prefill the contact form and WhatsApp. */
export function buildEstimateSummary(estimate, lang = 'fr') {
  const french = lang !== 'en';
  const typeLabel = estimate.type[lang]?.label || estimate.type.fr.label;
  const pagesLabel = estimate.pages[lang]?.label || estimate.pages.fr.label;
  const urgencyLabel = estimate.urgency[lang]?.label || estimate.urgency.fr.label;
  const optionsLabels = estimate.options.map(
    (option) => option[lang]?.label || option.fr.label
  );
  const budget = `${Math.round(estimate.rangeMin).toLocaleString(french ? 'fr-FR' : 'en-US')} – ${Math.round(
    estimate.rangeMax
  ).toLocaleString(french ? 'fr-FR' : 'en-US')} ${estimate.currency}`;
  const delay = french
    ? `${estimate.daysMin} à ${estimate.daysMax} jours`
    : `${estimate.daysMin} to ${estimate.daysMax} days`;

  const lines = [
    french ? 'Projet' : 'Project',
    `- ${french ? 'Type' : 'Type'}: ${typeLabel}`,
    `- ${french ? 'Pages' : 'Pages'}: ${pagesLabel}`,
    ...(optionsLabels.length
      ? [`- ${french ? 'Options' : 'Options'}: ${optionsLabels.join(', ')}`]
      : []),
    `- ${french ? 'Délai' : 'Timeline'}: ${urgencyLabel}`,
    `- ${french ? 'Budget indicatif' : 'Indicative budget'}: ${budget}`,
    `- ${french ? 'Durée estimée' : 'Estimated duration'}: ${delay}`,
  ];

  return {
    typeLabel,
    pagesLabel,
    optionsLabels,
    urgencyLabel,
    budget,
    delay,
    text: lines.join('\n'),
  };
}
