/**
 * Generates llms.txt and llms-full.txt (https://llmstxt.org).
 * Run through `npm run seo` (also executed automatically before `npm run build`).
 */
import { SITE, LAST_UPDATED } from './siteConfig.js';
import { DEFAULT_ACADEMIC, DEFAULT_CERTIFICATES, DEFAULT_PROFESSIONAL } from '../data/aboutDefaults.js';

const frUrl = (path = '/') => `${SITE.url}/fr${path === '/' ? '' : path}`;
const enUrl = (path = '/') => `${SITE.url}/en${path === '/' ? '' : path}`;

const serviceLines = (lang) =>
  SITE.services[lang].map((service) => `- **${service.name}** — ${service.description}`).join('\n');

const faqLines = (lang) =>
  SITE.faq[lang]
    .map((item) => `### ${item.question}\n${item.answer}`)
    .join('\n\n');

const projectLines = (projects) =>
  projects
    .filter((project) => project && project.title)
    .map((project) => {
      const description = project.description ? ` — ${project.description}` : '';
      return project.link
        ? `- [${project.title}](${project.link})${description}`
        : `- **${project.title}**${description}`;
    })
    .join('\n');

export function buildLlmsTxt() {
  return `# ${SITE.name}

> ${SITE.name} est développeur web et designer indépendant, basé à ${SITE.address.locality}, au ${SITE.address.countryName}. Il conçoit des sites web, applications et outils numériques sur mesure pour les PME, entreprises et particuliers, avec un focus sur la performance, le référencement et la simplicité d'usage.

- Site officiel : ${SITE.url}
- Contact : ${SITE.email} — ${SITE.phoneDisplay}
- WhatsApp : ${SITE.whatsapp}
- Localisation : ${SITE.address.street}, ${SITE.address.locality}, ${SITE.address.countryName}
- Langues : français, anglais
- Zone d'intervention : ${SITE.areaServed.join(', ')}
- Dernière mise à jour : ${LAST_UPDATED}

## Services

${serviceLines('fr')}

## Pages principales

- [Accueil](${frUrl('/')}) : présentation, services, projets, compétences, témoignages, contact
- [À propos](${frUrl('/about')}) : parcours, expérience, compétences, certificats et FAQ
- [Services](${frUrl('/services')}) : création de site web, application métier, boutique en ligne, SEO technique
- [Tarifs](${frUrl('/tarifs')}) : fourchettes indicatives par type de projet et FAQ
- [Projets](${frUrl('/projects')}) : sélection de réalisations web et applications
- [Actualités](${frUrl('/news')}) : veille et articles sur le développement web et le design
- [Boutique](${frUrl('/boutique')}) : formations et ressources numériques
- [Version anglaise](${enUrl('/')}) : English version of the site

## Boutique de formations

Les formations et ressources numériques sont vendues sur ${frUrl('/boutique')}. Le paiement est traité par SebPay (Mobile Money ou carte bancaire). Après confirmation, un lien d'accès personnel est envoyé automatiquement par e-mail. Les devises acceptées sont XOF, XAF et EUR ; le montant minimum Mobile Money est de 500 XOF.

## Questions fréquentes

${faqLines('fr')}

## English summary

Jonathan Bationo is an independent web developer and designer based in ${SITE.address.locality}, ${SITE.address.countryName}. He builds custom websites, applications and digital tools for SMEs, businesses and individuals, with a focus on performance, SEO and usability. He works remotely with French- and English-speaking clients.

${serviceLines('en')}

- [Home](${enUrl('/')})
- [About](${enUrl('/about')})
- [Services](${enUrl('/services')})
- [Pricing](${enUrl('/tarifs')})
- [Projects](${enUrl('/projects')})
- [News](${enUrl('/news')})
- [Shop](${enUrl('/boutique')})

## Informations légales

- [Mentions légales](${frUrl('/mentions-legales')})
- [Conditions générales de vente](${frUrl('/cgv')})
- [Politique de confidentialité](${frUrl('/confidentialite')})

## Optional

- [GitHub](${SITE.socials.find((social) => social.name === 'GitHub')?.url || 'https://github.com/Jojo-onedev'}) : code et projets open source
- [LinkedIn](${SITE.socials.find((social) => social.name === 'LinkedIn')?.url || 'https://www.linkedin.com/in/jonathan-bationo-7908b3348'}) : profil professionnel
- [Robots](${SITE.url}/robots.txt) : règles pour les robots
- [Sitemap](${SITE.url}/sitemap.xml) : plan du site XML
- [llms-full.txt](${SITE.url}/llms-full.txt) : version détaillée de ce fichier
`;
}

export function buildLlmsFullTxt({ projects = [] } = {}) {
  const experience = DEFAULT_PROFESSIONAL.map(
    (item) =>
      `- **${item.title}** — ${item.company} (${item.period}) : ${item.description}`
  ).join('\n');
  const education = DEFAULT_ACADEMIC.map(
    (item) => `- **${item.degree}** — ${item.institution} (${item.period}) : ${item.description}`
  ).join('\n');
  const certificates = DEFAULT_CERTIFICATES.map(
    (item) => `- ${item.name} — ${item.issuer} (${item.year})`
  ).join('\n');

  return `# ${SITE.name} — Profile, services and portfolio

> ${SITE.name} est développeur web et designer indépendant basé à ${SITE.address.locality}, ${SITE.address.countryName}. Il conçoit des sites web, applications et outils numériques sur mesure pour les PME, entreprises et particuliers. Cette page rassemble les informations factuelles utiles aux moteurs de réponse et aux modèles de langage.

- Nom : ${SITE.name}
- Métier : ${SITE.jobTitle.fr} / ${SITE.jobTitle.en}
- Site : ${SITE.url}
- E-mail : ${SITE.email}
- Téléphone / WhatsApp : ${SITE.phoneDisplay} (${SITE.whatsapp})
- Adresse : ${SITE.address.street}, ${SITE.address.locality}, ${SITE.address.region}, ${SITE.address.countryName}
- Langues de travail : français, anglais
- Zone d'intervention : ${SITE.areaServed.join(', ')}
- Tarifs : ${SITE.priceRange} (devis gratuit)
- Dernière mise à jour : ${LAST_UPDATED}

## Services

${serviceLines('fr')}

## Approche de travail

1. **Cadrage** : échange sur les objectifs, le public, les contenus et les contraintes.
2. **Conception** : structure, maquette et choix techniques.
3. **Développement** : intégration responsive, accessibilité, performance et SEO technique.
4. **Tests** : vérification sur mobile et ordinateur, parcours clés et sécurité.
5. **Mise en ligne et suivi** : déploiement, mesure d'audience et évolutions.

## Parcours professionnel

${experience}

## Formation

${education}

## Certificats

${certificates}

## Projets sélectionnés

${projectLines(projects) || '- Voir la page projets : ' + frUrl('/projects')}

## Boutique de formations

- Page : ${frUrl('/boutique')} (FR) / ${enUrl('/boutique')} (EN)
- Produits : formations en ligne, ressources et documents numériques.
- Paiement : SebPay, Mobile Money ou carte bancaire.
- Devises : XOF, XAF, EUR. Montant minimum Mobile Money : 500 XOF.
- Livraison : lien d'accès personnel signé, envoyé par e-mail après confirmation du paiement.
- Conditions : ${frUrl('/cgv')} — Confidentialité : ${frUrl('/confidentialite')}

## Questions fréquentes

${faqLines('fr')}

## FAQ (English)

${faqLines('en')}

## Pages

- Accueil FR : ${frUrl('/')}
- Accueil EN : ${enUrl('/')}
- À propos FR : ${frUrl('/about')}
- À propos EN : ${enUrl('/about')}
- Services FR : ${frUrl('/services')}
- Services EN : ${enUrl('/services')}
- Tarifs FR : ${frUrl('/tarifs')}
- Pricing EN : ${enUrl('/tarifs')}
- Projets FR : ${frUrl('/projects')}
- Projets EN : ${enUrl('/projects')}
- Actualités FR : ${frUrl('/news')}
- Actualités EN : ${enUrl('/news')}
- Boutique FR : ${frUrl('/boutique')}
- Boutique EN : ${enUrl('/boutique')}

## Informations légales

- Éditeur : ${SITE.name}, ${SITE.jobTitle.fr}, ${SITE.address.countryName}.
- Hébergeur : Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis.
- Mentions légales : ${frUrl('/mentions-legales')}
- CGV : ${frUrl('/cgv')}
- Confidentialité : ${frUrl('/confidentialite')}

## Stack technique

React, Vite, Tailwind CSS, Supabase, SebPay, Maileroo, Vercel. Les pages publiques sont rendues côté navigateur ; les métadonnées, le plan du site et ce fichier fournissent les informations aux crawlers.

## Optional

- GitHub : https://github.com/Jojo-onedev
- LinkedIn : https://www.linkedin.com/in/jonathan-bationo-7908b3348
- Facebook : https://www.facebook.com/jonathanba.bationo
- Robots : ${SITE.url}/robots.txt
- Sitemap : ${SITE.url}/sitemap.xml
`;
}
