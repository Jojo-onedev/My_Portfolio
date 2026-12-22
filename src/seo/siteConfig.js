/**
 * Single source of truth for SEO / AEO / GEO.
 *
 * Used by the React app, the Vercel Edge middleware (per-route metadata for
 * crawlers that do not execute JavaScript), the sitemap function and the
 * llms.txt generator. Keep it free of browser/Node APIs so it can run
 * everywhere (client, edge runtime, Node scripts).
 */

export const LAST_UPDATED = '2026-12-10';

export const SITE = {
  url: 'https://bationojonathan.me',
  name: 'Jonathan Bationo',
  alternateName: 'Jonathan BATIONO',
  jobTitle: {
    fr: 'Développeur web & designer',
    en: 'Web developer & designer',
  },
  title: {
    fr: 'Jonathan Bationo | Développeur web & designer',
    en: 'Jonathan Bationo | Web developer & designer',
  },
  description: {
    fr: 'Sites web, applications et outils numériques sur mesure pour les PME, entreprises et particuliers. Basé au Burkina Faso, disponible à distance.',
    en: 'Custom websites, applications and digital tools for SMEs, businesses and individuals. Based in Burkina Faso, available remotely.',
  },
  email: 'bationojonathan5@gmail.com',
  phone: '+22664740266',
  phoneDisplay: '+226 64 74 02 66',
  whatsapp: 'https://wa.me/22664740266',
  address: {
    street: 'Secteur 2',
    locality: 'Réo',
    region: 'Centre-Ouest',
    country: 'BF',
    countryName: 'Burkina Faso',
  },
  logo: '/logo.png',
  logoWidth: 823,
  logoHeight: 540,
  priceRange: 'Sur devis',
  languages: ['fr', 'en'],
  areaServed: ['Burkina Faso', "Afrique de l'Ouest", 'Afrique francophone', 'Europe'],
  socials: [
    { name: 'GitHub', url: 'https://github.com/Jojo-onedev' },
    { name: 'LinkedIn', url: 'https://www.linkedin.com/in/jonathan-bationo-7908b3348' },
    { name: 'Facebook', url: 'https://www.facebook.com/jonathanba.bationo' },
  ],
  services: {
    fr: [
      {
        name: 'Sites web & portfolios',
        description:
          'Sites vitrines, portfolios et pages de conversion rapides, responsives et optimisés pour le référencement.',
      },
      {
        name: 'Applications web sur mesure',
        description:
          'Outils métiers, tableaux de bord et espaces clients adaptés à vos processus et à vos équipes.',
      },
      {
        name: 'Boutiques & paiement en ligne',
        description:
          'Vente de produits numériques et de formations avec paiement Mobile Money et carte bancaire via SebPay.',
      },
      {
        name: 'Performance & SEO technique',
        description:
          'Optimisation des Core Web Vitals, accessibilité, données structurées et suivi analytique.',
      },
      {
        name: 'Maintenance & accompagnement',
        description:
          'Corrections, évolutions et accompagnement pour garder un produit fiable et à jour dans le temps.',
      },
    ],
    en: [
      {
        name: 'Websites & portfolios',
        description:
          'Fast, responsive business websites, portfolios and conversion pages built with search engines in mind.',
      },
      {
        name: 'Custom web applications',
        description:
          'Business tools, dashboards and client portals tailored to your processes and your team.',
      },
      {
        name: 'Online stores & payments',
        description:
          'Digital products and course sales with Mobile Money and card payments through SebPay.',
      },
      {
        name: 'Performance & technical SEO',
        description:
          'Core Web Vitals, accessibility, structured data and analytics setup.',
      },
      {
        name: 'Maintenance & support',
        description:
          'Fixes, improvements and ongoing support to keep a reliable product over time.',
      },
    ],
  },
  faq: {
    fr: [
      {
        question: 'Quels services proposez-vous ?',
        answer:
          "Je conçois des sites web, des applications et des outils numériques sur mesure : sites vitrines, portfolios, espaces clients, boutiques en ligne, optimisation performance et SEO technique, maintenance.",
      },
      {
        question: 'Travaillez-vous avec des clients à distance ?',
        answer:
          "Oui. Je suis basé à Réo, au Burkina Faso, et je travaille à distance avec des clients en Afrique de l'Ouest, en Europe et ailleurs. Les échanges se font par e-mail, WhatsApp et visioconférence.",
      },
      {
        question: 'Combien coûte un site web ?',
        answer:
          "Le tarif dépend du périmètre : nombre de pages, fonctionnalités, contenus et niveau de personnalisation. Chaque projet fait l'objet d'un devis gratuit et détaillé avant le démarrage.",
      },
      {
        question: 'Quels sont les délais de réalisation ?',
        answer:
          "Un site vitrine simple prend généralement 1 à 3 semaines. Un projet plus complet (application, boutique, espace client) demande 4 à 8 semaines, selon les fonctionnalités et la disponibilité des contenus.",
      },
      {
        question: 'Comment se déroule un projet ?',
        answer:
          "Nous commençons par un échange pour cadrer les objectifs. Vient ensuite la maquette, le développement, les tests sur mobile et ordinateur, puis la mise en ligne et le suivi.",
      },
      {
        question: 'Comment fonctionne la boutique de formations ?',
        answer:
          "Les formations et ressources sont achetées en ligne via SebPay (Mobile Money ou carte bancaire). Après confirmation du paiement, un lien d'accès personnel est envoyé automatiquement à l'adresse e-mail indiquée.",
      },
    ],
    en: [
      {
        question: 'What services do you offer?',
        answer:
          'I design custom websites, applications and digital tools: business websites, portfolios, client portals, online stores, performance and technical SEO, and maintenance.',
      },
      {
        question: 'Do you work with remote clients?',
        answer:
          'Yes. I am based in Réo, Burkina Faso, and work remotely with clients in West Africa, Europe and beyond. We communicate by email, WhatsApp and video calls.',
      },
      {
        question: 'How much does a website cost?',
        answer:
          'Pricing depends on scope: number of pages, features, content and level of customisation. Every project gets a free, detailed quote before work starts.',
      },
      {
        question: 'What are the delivery times?',
        answer:
          'A simple business website usually takes 1 to 3 weeks. A larger project (application, store, client portal) takes 4 to 8 weeks, depending on features and content availability.',
      },
      {
        question: 'How does a project work?',
        answer:
          'We start with a call to define goals. Then come the design, development, testing on mobile and desktop, launch and follow-up.',
      },
      {
        question: 'How does the course shop work?',
        answer:
          'Courses and resources are purchased online through SebPay (Mobile Money or bank card). Once payment is confirmed, a personal access link is automatically sent to the email address provided.',
      },
    ],
  },
};

/** Per-route copy used by the middleware, the sitemap and the client SEO component. */
export const PAGE_COPY = {
  home: {
    fr: { title: null, description: SITE.description.fr },
    en: { title: null, description: SITE.description.en },
  },
  about: {
    fr: {
      title: 'À propos',
      description:
        'Parcours, compétences et approche de Jonathan Bationo, développeur web et designer indépendant au Burkina Faso.',
    },
    en: {
      title: 'About',
      description:
        'Background, skills and approach of Jonathan Bationo, independent web developer and designer based in Burkina Faso.',
    },
  },
  services: {
    fr: {
      title: 'Services',
      description:
        'Sites web, applications métier, boutiques en ligne et SEO technique : périmètre clair, délais honnêtes et accompagnement au Burkina Faso et à distance.',
    },
    en: {
      title: 'Services',
      description:
        'Websites, business applications, online stores and technical SEO: clear scope, honest timelines and support in Burkina Faso and remotely.',
    },
  },
  pricing: {
    fr: {
      title: 'Tarifs',
      description:
        'Fourchettes indicatives pour un site web, une application métier, une boutique en ligne, un audit SEO ou une maintenance. Devis gratuit et détaillé.',
    },
    en: {
      title: 'Pricing',
      description:
        'Indicative ranges for a website, business application, online store, SEO audit or maintenance. Free, detailed quotes.',
    },
  },
  projects: {
    fr: {
      title: 'Projets',
      description:
        'Sélection de sites web, applications et expériences numériques conçus pour des PME, entreprises et particuliers.',
    },
    en: {
      title: 'Projects',
      description:
        'A selection of websites, applications and digital experiences designed for SMEs, businesses and individuals.',
    },
  },
  estimation: {
    fr: {
      title: 'Estimateur de projet',
      description:
        'Estimez le budget et le délai de votre site web, application ou boutique en ligne en quelques clics, puis envoyez votre demande.',
    },
    en: {
      title: 'Project estimator',
      description:
        'Estimate the budget and timeline of your website, app or online store in a few clicks, then send your request.',
    },
  },
  cart: {
    fr: {
      title: 'Mon panier',
      description: 'Votre panier de formations et ressources numériques.',
      noindex: true,
    },
    en: {
      title: 'My cart',
      description: 'Your cart of online courses and digital resources.',
      noindex: true,
    },
  },
  news: {
    fr: {
      title: 'Actualités & veille tech',
      description:
        "Articles, veille et retours d'expérience sur le développement web, React, le design et les outils numériques.",
    },
    en: {
      title: 'News & tech watch',
      description:
        'Articles, watchlist and field notes about web development, React, design and digital tools.',
    },
  },
  shop: {
    fr: {
      title: 'Boutique — formations & ressources',
      description:
        'Formations et ressources numériques en ligne. Paiement sécurisé par Mobile Money ou carte, accès envoyé par e-mail dès confirmation.',
    },
    en: {
      title: 'Shop — courses & resources',
      description:
        'Online courses and digital resources. Secure Mobile Money or card payment, access delivered by email as soon as payment is confirmed.',
    },
  },
  success: {
    fr: {
      title: 'Paiement confirmé',
      description: 'Confirmation de commande et accès à votre formation.',
      noindex: true,
    },
    en: {
      title: 'Payment confirmed',
      description: 'Order confirmation and access to your course.',
      noindex: true,
    },
  },
  cgv: {
    fr: {
      title: 'Conditions générales de vente',
      description:
        "Conditions applicables à l'achat des formations et ressources numériques proposées sur bationojonathan.me.",
    },
    en: {
      title: 'Terms of sale',
      description:
        'Terms governing the purchase of courses and digital resources offered on bationojonathan.me.',
    },
  },
  mentions: {
    fr: {
      title: 'Mentions légales',
      description: 'Éditeur, hébergeur et informations légales du site bationojonathan.me.',
    },
    en: {
      title: 'Legal notice',
      description: 'Publisher, host and legal information for the bationojonathan.me website.',
    },
  },
  privacy: {
    fr: {
      title: 'Politique de confidentialité',
      description:
        'Données personnelles collectées, finalités, durée de conservation, sécurité et droits des personnes.',
    },
    en: {
      title: 'Privacy policy',
      description:
        'Personal data collected, purposes, retention period, security and individual rights.',
    },
  },
  search: {
    fr: {
      title: 'Recherche',
      description:
        'Recherchez un service, une formation, un projet ou une page du site bationojonathan.me.',
      noindex: true,
    },
    en: {
      title: 'Search',
      description:
        'Search for a service, a course, a project or a page on bationojonathan.me.',
      noindex: true,
    },
  },
  notfound: {
    fr: {
      title: 'Page introuvable',
      description: "La page demandée n'existe pas ou a été déplacée.",
      noindex: true,
    },
    en: {
      title: 'Page not found',
      description: 'The requested page does not exist or has been moved.',
      noindex: true,
    },
  },
  product: {
    fr: { title: 'Formation en ligne', description: SITE.description.fr },
    en: { title: 'Online course', description: SITE.description.en },
  },
};
