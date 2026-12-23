/**
 * Detailed service pages.
 *
 * One entry = one public page (`/fr/services/<slug>` and `/en/services/<slug>`)
 * plus its entry in the sitemap and its `Service` JSON-LD. Copy is intentionally
 * concrete: audience, deliverables, process and FAQ. Keep claims verifiable.
 */

export const SERVICES = [
  {
    slug: 'creation-site-web',
    number: '01',
    icon: 'browser',
    fr: {
      title: 'Création de site web',
      shortTitle: 'Site web',
      tagline: 'Un site rapide, clair et pensé pour convertir.',
      description:
        'Sites vitrines, portfolios et refontes pour indépendants, PME et organisations. Un site lisible sur mobile, rapide, bien structuré pour Google et simple à faire évoluer.',
      intro:
        "Votre site est souvent le premier contact avec un client. Il doit expliquer votre activité en quelques secondes, inspirer confiance et rendre le contact évident. Je conçois des sites sobres et solides, sans surcharge inutile : une structure claire, des textes qui vont à l'essentiel, des temps de chargement courts et un parcours de contact direct.",
      forWho: [
        'Indépendants et freelances qui ont besoin d’une présence professionnelle',
        'PME, artisans, restaurants, écoles et associations',
        'Entreprises qui veulent refondre un site lent, daté ou difficile à mettre à jour',
      ],
      deliverables: [
        'Cadrage des objectifs, du public et de l’arborescence',
        'Aide à la structuration des contenus et des appels à l’action',
        'Design responsive et cohérent avec votre identité',
        'Développement React / Vite, accessible et rapide',
        'SEO de base : titres, descriptions, données structurées, sitemap',
        'Formulaire de contact, WhatsApp, e-mail et suivi analytics',
        'Mise en ligne, vérifications mobile/desktop et documentation',
      ],
      outcomes: [
        'Une image professionnelle qui rassure dès la première visite',
        'Des demandes de contact mieux qualifiées',
        'Un site rapide et lisible sur tous les écrans',
        'Une base saine pour le référencement et les futures évolutions',
      ],
      process: [
        { title: 'Cadrage', text: 'Objectifs, public, contenus, contraintes et priorités. Nous validons le périmètre avant de coder.' },
        { title: 'Structure', text: 'Arborescence, parcours et wireframes. Les textes clés sont identifiés avant le design.' },
        { title: 'Design & développement', text: 'Maquette, intégration responsive, composants réutilisables et SEO technique.' },
        { title: 'Tests & mise en ligne', text: 'Vérifications mobile/desktop, formulaires, performance, puis déploiement et prise en main.' },
      ],
      faq: [
        {
          question: 'Combien coûte un site vitrine ?',
          answer:
            'Un site essentiel démarre autour de 150 000 FCFA. Une refonte ou un site plus complet se situe généralement entre 350 000 et 900 000 FCFA selon le nombre de pages, les contenus et les fonctionnalités. Chaque devis est gratuit et détaillé.',
        },
        {
          question: 'Combien de temps faut-il ?',
          answer:
            'Comptez 1 à 3 semaines pour un site vitrine simple, et 3 à 5 semaines pour une refonte ou un site plus riche. Le délai dépend surtout de la disponibilité des contenus et des validations.',
        },
        {
          question: 'Qui rédige les textes ?',
          answer:
            'Vous fournissez les informations métier ; je vous aide à les structurer et à les rendre lisibles. La rédaction complète peut être ajoutée au devis si vous le souhaitez.',
        },
        {
          question: 'Puis-je modifier le site moi-même ?',
          answer:
            'Oui lorsque c’est pertinent : les contenus récurrents peuvent être administrés depuis une interface simple. Sinon, je propose des forfaits de mise à jour ou de maintenance.',
        },
        {
          question: 'Le site sera-t-il visible sur Google ?',
          answer:
            'Le site est livré avec les bases techniques du référencement : structure, vitesse, titres, descriptions, sitemap et données structurées. Le positionnement dépend ensuite du contenu, de la concurrence et du temps ; aucun résultat précis ne peut être garanti.',
        },
      ],
    },
    en: {
      title: 'Website design & build',
      shortTitle: 'Website',
      tagline: 'A fast, clear website built to convert.',
      description:
        'Business websites, portfolios and redesigns for freelancers, SMEs and organisations. Mobile-friendly, fast, well structured for search engines and easy to maintain.',
      intro:
        'Your website is often the first contact with a client. It must explain what you do in seconds, build trust and make contacting you obvious. I build calm, solid websites without unnecessary complexity: a clear structure, concise copy, short load times and a direct contact path.',
      forWho: [
        'Freelancers and independent professionals who need a credible online presence',
        'SMEs, craftspeople, restaurants, schools and non-profits',
        'Businesses that need to redesign a slow, dated or hard-to-update website',
      ],
      deliverables: [
        'Goal, audience and information-architecture workshop',
        'Help structuring content and calls to action',
        'Responsive design aligned with your brand',
        'React / Vite development, accessible and fast',
        'SEO foundations: titles, descriptions, structured data, sitemap',
        'Contact form, WhatsApp, email and analytics setup',
        'Deployment, mobile/desktop checks and handover documentation',
      ],
      outcomes: [
        'A professional image that reassures from the first visit',
        'Better-qualified enquiries',
        'A fast, readable website on every screen',
        'A clean foundation for SEO and future improvements',
      ],
      process: [
        { title: 'Discovery', text: 'Goals, audience, content, constraints and priorities. We agree on scope before writing code.' },
        { title: 'Structure', text: 'Information architecture, user journeys and wireframes. Key copy is identified before design.' },
        { title: 'Design & build', text: 'Design, responsive implementation, reusable components and technical SEO.' },
        { title: 'Test & launch', text: 'Mobile/desktop checks, forms, performance, then deployment and handover.' },
      ],
      faq: [
        {
          question: 'How much does a business website cost?',
          answer:
            'An essential website starts around XOF 250,000. A redesign or a richer website usually ranges from XOF 350,000 to 900,000 depending on pages, content and features. Every quote is free and detailed.',
        },
        {
          question: 'How long does it take?',
          answer:
            'A simple business website takes 1 to 3 weeks; a redesign or a richer site takes 3 to 5 weeks. The timeline mostly depends on content availability and review cycles.',
        },
        {
          question: 'Who writes the copy?',
          answer:
            'You provide the business information; I help structure it and make it readable. Full copywriting can be added to the quote if needed.',
        },
        {
          question: 'Can I update the site myself?',
          answer:
            'Yes when it makes sense: recurring content can be managed from a simple admin interface. Otherwise I offer update or maintenance plans.',
        },
        {
          question: 'Will the site rank on Google?',
          answer:
            'The site ships with technical SEO foundations: structure, speed, titles, descriptions, sitemap and structured data. Rankings then depend on content, competition and time; no specific position can be guaranteed.',
        },
      ],
    },
  },
  {
    slug: 'application-metier',
    number: '02',
    icon: 'layers',
    fr: {
      title: 'Application métier sur mesure',
      shortTitle: 'Application métier',
      tagline: 'Remplacez les tableurs par un outil fiable.',
      description:
        'Outils internes, tableaux de bord, espaces clients et automatisations adaptés à vos processus. Moins de saisie manuelle, moins d’erreurs, plus de traçabilité.',
      intro:
        "Quand une activité grandit, les fichiers Excel et les échanges WhatsApp atteignent leurs limites : informations dispersées, doubles saisies, erreurs et perte de temps. Je construis des applications web ciblées qui rassemblent l'essentiel dans un seul outil : comptes utilisateurs, rôles, données, tableaux de bord et exports.",
      forWho: [
        'PME qui gèrent des commandes, stocks, clients ou plannings dans des tableurs',
        'Écoles, centres de formation et structures qui suivent des inscriptions',
        'Équipes qui veulent un espace client ou un back-office sur mesure',
      ],
      deliverables: [
        'Ateliers de cadrage et cartographie des processus',
        'Wireframes et priorisation des fonctionnalités (MVP)',
        'Authentification, rôles et permissions',
        'Base de données, formulaires et règles métier',
        'Tableaux de bord, filtres, recherche et exports',
        'Intégrations utiles : e-mail, paiement, WhatsApp, services externes',
        'Tests, documentation, formation et mise en production',
      ],
      outcomes: [
        'Une source de vérité unique au lieu de fichiers dispersés',
        'Des tâches répétitives réduites et moins d’erreurs de saisie',
        'Des responsables qui voient l’activité en temps réel',
        'Un outil qui évolue avec vos processus',
      ],
      process: [
        { title: 'Cadrage', text: 'Processus actuels, irritants, utilisateurs et indicateurs à suivre.' },
        { title: 'MVP', text: 'Périmètre de la première version, écrans prioritaires et règles métier.' },
        { title: 'Développement', text: 'Itérations courtes, démonstrations régulières et ajustements.' },
        { title: 'Déploiement', text: 'Migration des données, tests, formation et suivi après mise en ligne.' },
      ],
      faq: [
        {
          question: 'Combien coûte une application métier ?',
          answer:
            'Une première version utile démarre généralement autour de 900 000 FCFA. Les projets plus complets (plusieurs rôles, intégrations, migration de données) se situent entre 1 500 000 et 3 000 000 FCFA ou plus. Le devis dépend du périmètre réel.',
        },
        {
          question: 'Faut-il tout développer d’un coup ?',
          answer:
            'Non. Je recommande une première version centrée sur le besoin le plus coûteux, puis des itérations. Cela réduit le risque et permet d’ajuster avec l’usage réel.',
        },
        {
          question: 'Mes données sont-elles sécurisées ?',
          answer:
            'L’application est construite avec des rôles, des règles d’accès côté serveur et une base de données protégée. Les sauvegardes et la politique de conservation sont définies selon votre contexte.',
        },
        {
          question: 'Puis-je garder mes fichiers Excel ?',
          answer:
            'Oui pour l’import initial et les exports. L’objectif est de migrer progressivement les données utiles, sans perdre l’historique dont vous avez besoin.',
        },
      ],
    },
    en: {
      title: 'Custom business applications',
      shortTitle: 'Business app',
      tagline: 'Replace spreadsheets with a reliable tool.',
      description:
        'Internal tools, dashboards, client portals and automations tailored to your processes. Less manual entry, fewer errors, more traceability.',
      intro:
        'As a business grows, spreadsheets and WhatsApp threads reach their limits: scattered information, double entry, mistakes and lost time. I build focused web applications that bring the essentials together in one tool: user accounts, roles, data, dashboards and exports.',
      forWho: [
        'SMEs managing orders, stock, customers or schedules in spreadsheets',
        'Schools, training centres and organisations tracking registrations',
        'Teams that need a tailored client portal or back office',
      ],
      deliverables: [
        'Discovery workshops and process mapping',
        'Wireframes and feature prioritisation (MVP)',
        'Authentication, roles and permissions',
        'Database, forms and business rules',
        'Dashboards, filters, search and exports',
        'Useful integrations: email, payments, WhatsApp, external services',
        'Testing, documentation, training and production deployment',
      ],
      outcomes: [
        'One source of truth instead of scattered files',
        'Fewer repetitive tasks and data-entry mistakes',
        'Managers who can see activity in real time',
        'A tool that evolves with your processes',
      ],
      process: [
        { title: 'Discovery', text: 'Current processes, pain points, users and the indicators to track.' },
        { title: 'MVP', text: 'First-version scope, priority screens and business rules.' },
        { title: 'Build', text: 'Short iterations, regular demos and adjustments.' },
        { title: 'Deployment', text: 'Data migration, testing, training and post-launch support.' },
      ],
      faq: [
        {
          question: 'How much does a business application cost?',
          answer:
            'A useful first version usually starts around XOF 900,000. Larger projects (multiple roles, integrations, data migration) range from XOF 1,500,000 to 3,000,000 or more. The quote depends on the actual scope.',
        },
        {
          question: 'Should everything be built at once?',
          answer:
            'No. I recommend a first version focused on the most expensive problem, then iterations. This reduces risk and lets the product adjust to real usage.',
        },
        {
          question: 'Is my data secure?',
          answer:
            'The application is built with roles, server-side access rules and a protected database. Backups and retention rules are defined for your context.',
        },
        {
          question: 'Can I keep my spreadsheets?',
          answer:
            'Yes for initial imports and exports. The goal is to migrate useful data gradually without losing the history you need.',
        },
      ],
    },
  },
  {
    slug: 'boutique-en-ligne',
    number: '03',
    icon: 'cart',
    fr: {
      title: 'Boutique en ligne & paiement',
      shortTitle: 'Boutique en ligne',
      tagline: 'Vendre en ligne, encaisser en Mobile Money.',
      description:
        'Boutiques de produits physiques ou numériques avec paiement SebPay (Mobile Money et carte), gestion des commandes, livraison ou accès automatique.',
      intro:
        "Une boutique en ligne doit inspirer confiance au moment de payer. Je mets en place un catalogue clair, un parcours d'achat court et un paiement adapté à votre marché : Mobile Money et carte via SebPay. Les commandes, les accès aux produits numériques et les factures sont gérés proprement, sans ressaisie.",
      forWho: [
        'Créateurs, formateurs et indépendants qui vendent des produits numériques',
        'Commerces qui veulent vendre en ligne sans marketplace',
        'Structures qui doivent encaisser des inscriptions ou des préventes',
      ],
      deliverables: [
        'Catalogue, fiches produits et gestion des stocks ou accès',
        'Panier, checkout et paiement SebPay (Mobile Money / carte)',
        'Codes promotionnels et prix de lancement',
        'Livraison numérique automatique ou suivi des commandes physiques',
        'Factures PDF et e-mails transactionnels',
        'Back-office : produits, commandes, coupons, remboursements',
        'Analytics e-commerce et suivi des conversions',
      ],
      outcomes: [
        'Un parcours d’achat simple, y compris sur mobile',
        'Des paiements Mobile Money et carte dans un seul flux',
        'Moins de gestion manuelle des commandes et des accès',
        'Une base claire pour mesurer les ventes',
      ],
      process: [
        { title: 'Catalogue', text: 'Produits, prix, options, fiscalité et règles de livraison ou d’accès.' },
        { title: 'Parcours', text: 'Fiches, panier, checkout et messages de confiance.' },
        { title: 'Paiement', text: 'Intégration SebPay, tests de bout en bout et gestion des erreurs.' },
        { title: 'Lancement', text: 'Back-office, factures, e-mails, analytics et suivi des premières ventes.' },
      ],
      faq: [
        {
          question: 'Quels moyens de paiement sont disponibles ?',
          answer:
            'SebPay permet le Mobile Money et la carte bancaire. Les devises et les frais dépendent de votre compte SebPay et du pays de l’acheteur.',
        },
        {
          question: 'Puis-je vendre des formations ou des fichiers ?',
          answer:
            'Oui. Après confirmation du paiement, un lien d’accès personnel signé est envoyé par e-mail. Il peut être révoqué et ne dépend pas d’un lien statique partageable.',
        },
        {
          question: 'Et les produits physiques ?',
          answer:
            'La boutique peut gérer des commandes physiques avec frais et zones de livraison. La logistique reste à votre charge, sauf intégration spécifique prévue au devis.',
        },
        {
          question: 'Combien coûte une boutique ?',
          answer:
            'Une boutique de produits numériques démarre autour de 600 000 FCFA. Les projets avec catalogue étendu, livraison physique ou intégrations supplémentaires se situent entre 900 000 et 1 800 000 FCFA.',
        },
      ],
    },
    en: {
      title: 'Online store & payments',
      shortTitle: 'Online store',
      tagline: 'Sell online, get paid with Mobile Money.',
      description:
        'Stores for physical or digital products with SebPay payments (Mobile Money and card), order management, delivery or automatic access.',
      intro:
        'An online store must inspire trust at checkout. I set up a clear catalogue, a short buying journey and payments suited to your market: Mobile Money and card through SebPay. Orders, digital access and invoices are handled properly, without re-keying data.',
      forWho: [
        'Creators, trainers and freelancers selling digital products',
        'Retailers who want to sell online without a marketplace',
        'Organisations collecting registrations or pre-sale payments',
      ],
      deliverables: [
        'Catalogue, product pages and stock or access management',
        'Cart, checkout and SebPay payment (Mobile Money / card)',
        'Promo codes and launch pricing',
        'Automatic digital delivery or physical order tracking',
        'PDF invoices and transactional emails',
        'Back office: products, orders, coupons, refunds',
        'E-commerce analytics and conversion tracking',
      ],
      outcomes: [
        'A simple buying journey, including on mobile',
        'Mobile Money and card payments in one flow',
        'Less manual order and access management',
        'A clear base for measuring sales',
      ],
      process: [
        { title: 'Catalogue', text: 'Products, prices, options, tax and delivery or access rules.' },
        { title: 'Journey', text: 'Product pages, cart, checkout and trust messages.' },
        { title: 'Payment', text: 'SebPay integration, end-to-end tests and error handling.' },
        { title: 'Launch', text: 'Back office, invoices, emails, analytics and first-sales monitoring.' },
      ],
      faq: [
        {
          question: 'Which payment methods are available?',
          answer:
            'SebPay supports Mobile Money and bank cards. Currencies and fees depend on your SebPay account and the buyer’s country.',
        },
        {
          question: 'Can I sell courses or files?',
          answer:
            'Yes. After payment confirmation, a signed personal access link is sent by email. It can be revoked and does not rely on a shareable static link.',
        },
        {
          question: 'What about physical products?',
          answer:
            'The store can handle physical orders with delivery fees and zones. Logistics remain your responsibility unless a specific integration is included in the quote.',
        },
        {
          question: 'How much does a store cost?',
          answer:
            'A digital-product store starts around XOF 600,000. Projects with a larger catalogue, physical delivery or extra integrations range from XOF 900,000 to 1,800,000.',
        },
      ],
    },
  },
  {
    slug: 'seo-technique',
    number: '04',
    icon: 'search',
    fr: {
      title: 'SEO technique & performance',
      shortTitle: 'SEO technique',
      tagline: 'Être trouvé par les bonnes personnes.',
      description:
        'Audit et corrections pour rendre un site rapide, indexable et compréhensible par Google et les moteurs de réponse. Sans promesse de position miracle.',
      intro:
        "Le référencement ne se résume pas à des mots-clés. Un site doit être rapide, accessible, correctement structuré et facile à explorer. J'audite les fondations techniques, je corrige les blocages et je mets en place une structure de contenu et de données structurées que les moteurs comprennent. L'objectif : être trouvé par des personnes qui cherchent réellement vos services.",
      forWho: [
        'Sites existants qui reçoivent du trafic mais peu de contacts',
        'Sites refaits récemment dont les pages ne sont pas indexées',
        'Entreprises qui veulent une base SEO saine avant de produire du contenu',
      ],
      deliverables: [
        'Audit technique : indexation, balises, vitesse, mobile, erreurs',
        'Analyse des Core Web Vitals et des principaux freins',
        'Correction des balises, canonicals, redirections et sitemap',
        'Données structurées adaptées au type de page',
        'Structure de contenu, maillage interne et pages prioritaires',
        'Configuration de la mesure (Search Console, analytics)',
        'Rapport clair avec priorités et suivi des corrections',
      ],
      outcomes: [
        'Des pages correctement explorées et indexées',
        'Des temps de chargement réduits et une meilleure expérience mobile',
        'Des extraits enrichis grâce aux données structurées',
        'Une feuille de route SEO compréhensible, sans jargon inutile',
      ],
      process: [
        { title: 'Audit', text: 'Collecte des données, crawl, analyse des pages et des requêtes.' },
        { title: 'Priorisation', text: 'Corrections à fort impact, quick wins et travail de fond.' },
        { title: 'Correction', text: 'Implémentation technique et validation des changements.' },
        { title: 'Suivi', text: 'Mesure, rapport et ajustements dans le temps.' },
      ],
      faq: [
        {
          question: 'Garantissez-vous la première place sur Google ?',
          answer:
            'Non. Personne ne peut garantir une position précise. Je garantis un travail technique vérifiable, des recommandations claires et une mesure honnête des résultats.',
        },
        {
          question: 'Combien de temps avant de voir des résultats ?',
          answer:
            'Les corrections techniques peuvent être visibles en quelques jours à quelques semaines. Les résultats sur les requêtes concurrentielles prennent généralement plusieurs mois et dépendent aussi du contenu.',
        },
        {
          question: 'SEO technique ou contenu ?',
          answer:
            'Les deux sont utiles. Le technique débloque l’indexation et la vitesse ; le contenu répond aux intentions de recherche. Je peux commencer par l’audit technique, puis accompagner la structure éditoriale.',
        },
        {
          question: 'Combien coûte un audit ?',
          answer:
            'Un audit technique et un plan d’action démarrent autour de 150 000 FCFA. L’accompagnement à la correction et au suivi se situe généralement entre 250 000 et 450 000 FCFA selon la taille du site.',
        },
      ],
    },
    en: {
      title: 'Technical SEO & performance',
      shortTitle: 'Technical SEO',
      tagline: 'Be found by the right people.',
      description:
        'Audits and fixes to make a website fast, indexable and understandable by Google and answer engines. No miracle-ranking promises.',
      intro:
        'SEO is not just keywords. A site must be fast, accessible, correctly structured and easy to crawl. I audit the technical foundations, fix blockers and set up a content and structured-data structure that search engines understand. The goal: be found by people actually looking for your services.',
      forWho: [
        'Existing sites with traffic but few enquiries',
        'Recently redesigned sites whose pages are not indexed',
        'Businesses that want a healthy SEO foundation before producing content',
      ],
      deliverables: [
        'Technical audit: indexing, tags, speed, mobile, errors',
        'Core Web Vitals analysis and main bottlenecks',
        'Fixes for tags, canonicals, redirects and sitemap',
        'Structured data adapted to each page type',
        'Content structure, internal linking and priority pages',
        'Measurement setup (Search Console, analytics)',
        'Clear report with priorities and fix tracking',
      ],
      outcomes: [
        'Pages that are properly crawled and indexed',
        'Lower load times and a better mobile experience',
        'Rich snippets through structured data',
        'A clear SEO roadmap without unnecessary jargon',
      ],
      process: [
        { title: 'Audit', text: 'Data collection, crawl, page and query analysis.' },
        { title: 'Prioritisation', text: 'High-impact fixes, quick wins and longer-term work.' },
        { title: 'Implementation', text: 'Technical changes and validation.' },
        { title: 'Follow-up', text: 'Measurement, reporting and adjustments over time.' },
      ],
      faq: [
        {
          question: 'Do you guarantee the first position on Google?',
          answer:
            'No. Nobody can guarantee a specific position. I guarantee verifiable technical work, clear recommendations and honest measurement of results.',
        },
        {
          question: 'How long before seeing results?',
          answer:
            'Technical fixes can show effects within days to weeks. Results on competitive queries usually take several months and also depend on content.',
        },
        {
          question: 'Technical SEO or content?',
          answer:
            'Both matter. Technical work unlocks indexing and speed; content answers search intent. I can start with the technical audit, then support the editorial structure.',
        },
        {
          question: 'How much does an audit cost?',
          answer:
            'A technical audit and action plan starts around XOF 150,000. Implementation and follow-up support usually ranges from XOF 250,000 to 450,000 depending on site size.',
        },
      ],
    },
  },
];

export const SERVICES_BY_SLUG = Object.fromEntries(
  SERVICES.map((service) => [service.slug, service])
);

export function getService(slug) {
  return SERVICES_BY_SLUG[String(slug || '')] || null;
}

export function serviceCopy(service, lang = 'fr') {
  if (!service) return null;
  return service[lang] || service.fr;
}
