/**
 * Indicative pricing. Ranges, not fixed prices: they qualify enquiries without
 * pretending every project is identical. Keep them aligned with the service
 * pages and update them when the offer changes.
 */

export const PRICING_PLANS = [
  {
    id: 'site-essentiel',
    group: 'sites',
    fr: {
      name: 'Site vitrine essentiel',
      price: '150 000 – 250 000 FCFA',
      delay: '1 à 3 semaines',
      forWho: 'Indépendant, artisan ou petite structure qui a besoin d’un site clair et crédible.',
      includes: [
        '1 à 4 pages (accueil, services, à propos, contact)',
        'Design responsive sur mesure',
        'Formulaire de contact et liens WhatsApp',
        'SEO de base et sitemap',
        'Mesure d’audience',
        'Une série de retours incluse',
      ],
      options: ['Rédaction des textes', 'Version anglaise', 'Pages supplémentaires'],
    },
    en: {
      name: 'Essential business site',
      price: 'XOF 150,000 – 250,000',
      delay: '1 to 3 weeks',
      forWho: 'Freelancer, craftsperson or small organisation that needs a clear, credible website.',
      includes: [
        '1 to 4 pages (home, services, about, contact)',
        'Custom responsive design',
        'Contact form and WhatsApp links',
        'SEO foundations and sitemap',
        'Analytics setup',
        'One round of revisions included',
      ],
      options: ['Copywriting', 'English version', 'Extra pages'],
    },
  },
  {
    id: 'site-pro',
    group: 'sites',
    featured: true,
    fr: {
      name: 'Site pro / refonte',
      price: '350 000 – 900 000 FCFA',
      delay: '3 à 5 semaines',
      forWho: 'PME ou organisation qui veut un site plus complet, plus rapide ou une refonte sérieuse.',
      includes: [
        'Jusqu’à 8 pages structurées',
        'Design avancé et animations légères',
        'Blog ou actualités administrable',
        'SEO technique renforcé et données structurées',
        'Optimisation des performances',
        'Deux séries de retours incluses',
      ],
      options: ['Version bilingue FR/EN', 'Espace client simple', 'Intégrations externes'],
    },
    en: {
      name: 'Professional site / redesign',
      price: 'XOF 350,000 – 900,000',
      delay: '3 to 5 weeks',
      forWho: 'SME or organisation that needs a richer, faster website or a serious redesign.',
      includes: [
        'Up to 8 structured pages',
        'Advanced design and light animations',
        'Manageable blog or news section',
        'Stronger technical SEO and structured data',
        'Performance optimisation',
        'Two rounds of revisions included',
      ],
      options: ['Bilingual FR/EN version', 'Simple client portal', 'External integrations'],
    },
  },
  {
    id: 'application-metier',
    group: 'apps',
    fr: {
      name: 'Application métier (MVP)',
      price: '900 000 – 3 000 000 FCFA',
      delay: '4 à 10 semaines',
      forWho: 'Équipe qui gère des données, des commandes ou des processus dans des tableurs.',
      includes: [
        'Ateliers de cadrage et cartographie',
        'Authentification et rôles',
        'Base de données et règles métier',
        'Écrans principaux et tableaux de bord',
        'Exports et intégrations prioritaires',
        'Tests, documentation et formation',
      ],
      options: ['Migration de données', 'Application mobile', 'Maintenance mensuelle'],
    },
    en: {
      name: 'Business application (MVP)',
      price: 'XOF 900,000 – 3,000,000',
      delay: '4 to 10 weeks',
      forWho: 'A team managing data, orders or processes in spreadsheets.',
      includes: [
        'Discovery workshops and process mapping',
        'Authentication and roles',
        'Database and business rules',
        'Core screens and dashboards',
        'Exports and priority integrations',
        'Testing, documentation and training',
      ],
      options: ['Data migration', 'Mobile app', 'Monthly maintenance'],
    },
  },
  {
    id: 'boutique-en-ligne',
    group: 'apps',
    fr: {
      name: 'Boutique en ligne',
      price: '600 000 – 1 800 000 FCFA',
      delay: '3 à 8 semaines',
      forWho: 'Créateur, formateur ou commerce qui veut vendre et encaisser en ligne.',
      includes: [
        'Catalogue et fiches produits',
        'Panier et checkout',
        'Paiement SebPay (Mobile Money / carte)',
        'Livraison numérique ou suivi des commandes',
        'Factures PDF et e-mails transactionnels',
        'Back-office produits et commandes',
      ],
      options: ['Coupons et prix de lancement', 'Livraison physique', 'Abonnements'],
    },
    en: {
      name: 'Online store',
      price: 'XOF 600,000 – 1,800,000',
      delay: '3 to 8 weeks',
      forWho: 'Creator, trainer or retailer who wants to sell and collect payments online.',
      includes: [
        'Catalogue and product pages',
        'Cart and checkout',
        'SebPay payment (Mobile Money / card)',
        'Digital delivery or order tracking',
        'PDF invoices and transactional emails',
        'Product and order back office',
      ],
      options: ['Coupons and launch pricing', 'Physical delivery', 'Subscriptions'],
    },
  },
  {
    id: 'seo-technique',
    group: 'growth',
    fr: {
      name: 'Audit SEO technique',
      price: '150 000 – 450 000 FCFA',
      delay: '1 à 2 semaines',
      forWho: 'Site existant qui veut être mieux indexé, plus rapide et mieux compris.',
      includes: [
        'Crawl et analyse technique',
        'Contrôle de l’indexation et des balises',
        'Analyse des Core Web Vitals',
        'Corrections prioritaires',
        'Données structurées et sitemap',
        'Rapport et plan d’action',
      ],
      options: ['Accompagnement aux corrections', 'Suivi mensuel', 'Stratégie de contenu'],
    },
    en: {
      name: 'Technical SEO audit',
      price: 'XOF 150,000 – 450,000',
      delay: '1 to 2 weeks',
      forWho: 'An existing site that needs better indexing, speed and clarity for search engines.',
      includes: [
        'Crawl and technical analysis',
        'Indexing and tag review',
        'Core Web Vitals analysis',
        'Priority fixes',
        'Structured data and sitemap',
        'Report and action plan',
      ],
      options: ['Implementation support', 'Monthly follow-up', 'Content strategy'],
    },
  },
  {
    id: 'maintenance',
    group: 'growth',
    fr: {
      name: 'Maintenance & suivi',
      price: '30 000 – 75 000 FCFA / mois',
      delay: 'Engagement mensuel',
      forWho: 'Site ou application en production qui doit rester fiable et à jour.',
      includes: [
        'Mises à jour de sécurité',
        'Sauvegardes et surveillance',
        'Petites corrections et ajustements',
        'Suivi des performances',
        'Rapport mensuel simple',
      ],
      options: ['Heures de développement supplémentaires', 'Support prioritaire', 'Hébergement assisté'],
    },
    en: {
      name: 'Maintenance & support',
      price: 'XOF 30,000 – 75,000 / month',
      delay: 'Monthly plan',
      forWho: 'A live website or application that must stay reliable and up to date.',
      includes: [
        'Security updates',
        'Backups and monitoring',
        'Small fixes and adjustments',
        'Performance monitoring',
        'Simple monthly report',
      ],
      options: ['Additional development hours', 'Priority support', 'Managed hosting'],
    },
  },
];

export const PRICING_GROUPS = [
  { id: 'sites', fr: 'Sites & présence en ligne', en: 'Websites & online presence' },
  { id: 'apps', fr: 'Applications & vente', en: 'Applications & selling' },
  { id: 'growth', fr: 'SEO & suivi', en: 'SEO & ongoing support' },
];

export const PRICING_FACTORS = {
  fr: [
    'Le nombre de pages et d’écrans réellement nécessaires',
    'Les fonctionnalités : comptes, paiement, tableaux de bord, intégrations',
    'La disponibilité des textes, photos et données',
    'Le niveau de design et d’animation souhaité',
    'Les contraintes de délai et les allers-retours de validation',
  ],
  en: [
    'The number of pages and screens actually needed',
    'Features: accounts, payments, dashboards, integrations',
    'Availability of copy, photos and data',
    'Desired level of design and animation',
    'Timeline constraints and review cycles',
  ],
};

export const PRICING_FAQ = {
  fr: [
    {
      question: 'Les prix affichés sont-ils définitifs ?',
      answer:
        'Non. Ce sont des fourchettes indicatives en FCFA pour vous aider à cadrer un budget. Le devis final est établi après un échange sur le périmètre exact, les contenus et les fonctionnalités.',
    },
    {
      question: 'Comment se déroule le paiement ?',
      answer:
        'Un acompte est demandé au démarrage, puis le solde à la livraison. Les modalités exactes (Mobile Money, virement ou autre) sont précisées dans le devis. Aucun travail ne démarre avant validation écrite.',
    },
    {
      question: 'Puis-je payer en plusieurs fois ?',
      answer:
        'Oui pour les projets importants : le paiement peut être découpé en jalons liés aux étapes du projet. Les détails sont fixés dans le devis.',
    },
    {
      question: 'Que se passe-t-il si le périmètre change ?',
      answer:
        'Les ajouts sont estimés séparément avant d’être réalisés. Vous gardez la maîtrise du budget : rien n’est ajouté sans votre accord.',
    },
    {
      question: 'Travaillez-vous avec des clients hors du Burkina Faso ?',
      answer:
        'Oui, à distance. Les échanges se font par e-mail, WhatsApp et visioconférence. Les devis peuvent être établis en FCFA ou en euros selon le contexte.',
    },
    {
      question: 'Proposez-vous des tarifs étudiants ou associatifs ?',
      answer:
        'Des arrangements sont possibles pour les projets à impact limité et les petites structures. Parlez-moi de votre contexte : le devis reste transparent.',
    },
  ],
  en: [
    {
      question: 'Are the listed prices final?',
      answer:
        'No. They are indicative ranges in XOF to help you plan a budget. The final quote follows a discussion of the exact scope, content and features.',
    },
    {
      question: 'How does payment work?',
      answer:
        'A deposit is required to start, with the balance due on delivery. Exact terms (Mobile Money, bank transfer or other) are stated in the quote. No work starts before written approval.',
    },
    {
      question: 'Can I pay in instalments?',
      answer:
        'Yes for larger projects: payment can be split into milestones tied to project stages. Details are set in the quote.',
    },
    {
      question: 'What happens if the scope changes?',
      answer:
        'Additions are estimated separately before being built. You keep control of the budget: nothing is added without your approval.',
    },
    {
      question: 'Do you work with clients outside Burkina Faso?',
      answer:
        'Yes, remotely. We communicate by email, WhatsApp and video calls. Quotes can be issued in XOF or euros depending on the context.',
    },
    {
      question: 'Do you offer student or non-profit rates?',
      answer:
        'Arrangements are possible for small organisations and limited-impact projects. Tell me about your context: the quote stays transparent.',
    },
  ],
};

export const PRICING_NOTES = {
  fr: 'Fourchettes indicatives en FCFA. Le devis final est gratuit, détaillé et adapté au périmètre réel. Un acompte est demandé au démarrage ; le solde est réglé à la livraison.',
  en: 'Indicative ranges in XOF. The final quote is free, detailed and based on the actual scope. A deposit is required to start; the balance is paid on delivery.',
};
