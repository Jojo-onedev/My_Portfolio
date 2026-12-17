/**
 * Legal pages content (FR/EN).
 *
 * Keep these details accurate. This site is published by an individual
 * (not a registered company), so no company registration number is required.
 */
/**
 * Version of the terms of sale in force. Each order stores the version and
 * timestamp the buyer accepted so a later change cannot rewrite past consent.
 */
export const TERMS_VERSION = '2026-12-16';

export const LEGAL_ENTITY = {
  name: 'Jonathan Bationo',
  status: 'Développeur web indépendant',
  country: 'Burkina Faso',
  address: 'Secteur 2, Réo, Burkina Faso',
  email: 'bationojonathan5@gmail.com',
  phone: '+226 64 74 02 66',
  hostName: 'Vercel Inc.',
  hostAddress: '440 N Barranca Ave #4133, Covina, CA 91723, États-Unis',
  hostUrl: 'https://vercel.com',
  updatedAt: {
    fr: '16 décembre 2026',
    en: 'December 16, 2026',
  },
};

const DOCS = {
  mentions: {
    fr: {
      title: 'Mentions légales',
      description:
        'Informations légales relatives à l’éditeur et à l’hébergeur du site bationojonathan.me.',
      intro:
        'Conformément aux règles applicables à la communication en ligne, les informations suivantes sont portées à la connaissance des utilisateurs du site.',
      sections: [
        {
          heading: '1. Éditeur du site',
          paragraphs: [
            `Le site est édité par ${LEGAL_ENTITY.name}, ${LEGAL_ENTITY.status}, établi au ${LEGAL_ENTITY.country}.`,
            `Adresse : ${LEGAL_ENTITY.address}`,
            `E-mail : ${LEGAL_ENTITY.email} - Téléphone / WhatsApp : ${LEGAL_ENTITY.phone}`,
          ],
        },
        {
          heading: '2. Directeur de la publication',
          paragraphs: [
            `Le directeur de la publication est ${LEGAL_ENTITY.name}, joignable à l’adresse ${LEGAL_ENTITY.email}.`,
          ],
        },
        {
          heading: '3. Hébergeur',
          paragraphs: [
            `Le site est hébergé par ${LEGAL_ENTITY.hostName}, dont le siège est situé ${LEGAL_ENTITY.hostAddress}.`,
            `Site de l’hébergeur : ${LEGAL_ENTITY.hostUrl}`,
          ],
        },
        {
          heading: '4. Propriété intellectuelle',
          paragraphs: [
            'L’ensemble des contenus présents sur ce site (textes, visuels, formations, vidéos, documents, logos et éléments graphiques) est protégé par le droit de la propriété intellectuelle.',
            'Toute reproduction, représentation, diffusion ou revente, totale ou partielle, sans autorisation écrite préalable de l’éditeur est interdite.',
          ],
        },
        {
          heading: '5. Responsabilité',
          paragraphs: [
            'L’éditeur s’efforce de fournir des informations exactes et à jour, mais ne peut garantir l’absence d’erreurs ou d’interruptions du service.',
            'L’éditeur ne saurait être tenu responsable des dommages indirects résultant de l’utilisation du site ou de l’impossibilité d’y accéder.',
          ],
        },
        {
          heading: '6. Liens externes',
          paragraphs: [
            'Le site peut contenir des liens vers des sites tiers. L’éditeur n’exerce aucun contrôle sur ces sites et décline toute responsabilité quant à leur contenu ou à leurs pratiques.',
          ],
        },
        {
          heading: '7. Droit applicable',
          paragraphs: [
            'Les présentes mentions légales sont soumises au droit burkinabè. Tout litige relatif à leur interprétation ou à leur exécution relève des juridictions compétentes.',
          ],
        },
      ],
    },
    en: {
      title: 'Legal notice',
      description: 'Legal information about the publisher and host of the bationojonathan.me website.',
      intro:
        'In accordance with applicable online communication rules, the following information is provided to users of this website.',
      sections: [
        {
          heading: '1. Publisher',
          paragraphs: [
            `This website is published by ${LEGAL_ENTITY.name}, ${LEGAL_ENTITY.status}, based in ${LEGAL_ENTITY.country}.`,
            `Address: ${LEGAL_ENTITY.address}`,
            `Email: ${LEGAL_ENTITY.email} — Phone / WhatsApp: ${LEGAL_ENTITY.phone}`,
          ],
        },
        {
          heading: '2. Publication director',
          paragraphs: [
            `The publication director is ${LEGAL_ENTITY.name}, reachable at ${LEGAL_ENTITY.email}.`,
          ],
        },
        {
          heading: '3. Hosting provider',
          paragraphs: [
            `This website is hosted by ${LEGAL_ENTITY.hostName}, located at ${LEGAL_ENTITY.hostAddress}.`,
            `Host website: ${LEGAL_ENTITY.hostUrl}`,
          ],
        },
        {
          heading: '4. Intellectual property',
          paragraphs: [
            'All content on this website (texts, visuals, courses, videos, documents, logos and graphics) is protected by intellectual property law.',
            'Any reproduction, representation, distribution or resale, in whole or in part, without prior written permission from the publisher is prohibited.',
          ],
        },
        {
          heading: '5. Liability',
          paragraphs: [
            'The publisher strives to provide accurate and up-to-date information but cannot guarantee the absence of errors or service interruptions.',
            'The publisher shall not be liable for indirect damages resulting from the use of the website or the inability to access it.',
          ],
        },
        {
          heading: '6. External links',
          paragraphs: [
            'This website may contain links to third-party websites. The publisher has no control over them and accepts no responsibility for their content or practices.',
          ],
        },
        {
          heading: '7. Governing law',
          paragraphs: [
            'This legal notice is governed by Burkinabè law. Any dispute relating to its interpretation or performance falls under the competent courts.',
          ],
        },
      ],
    },
  },

  cgv: {
    fr: {
      title: 'Conditions générales de vente',
      description:
        'Conditions applicables à l’achat des formations et ressources numériques proposées sur le site.',
      intro:
        'Les présentes conditions générales de vente (« CGV ») encadrent la vente des formations et ressources numériques proposées sur ce site. Toute commande implique l’acceptation sans réserve des présentes CGV.',
      sections: [
        {
          heading: '1. Objet',
          paragraphs: [
            'Les CGV régissent les relations entre l’éditeur et toute personne effectuant un achat sur le site (l’« Acheteur »).',
            'Les produits vendus sont des contenus numériques : formations en ligne, ressources, documents et accès à des espaces de formation.',
          ],
        },
        {
          heading: '2. Produits',
          paragraphs: [
            'Les caractéristiques essentielles de chaque formation (contenu, durée, niveau, format, prix) sont décrites sur sa page produit.',
            'Les visuels et descriptions sont fournis à titre indicatif et peuvent évoluer sans que cela constitue un défaut de conformité.',
          ],
        },
        {
          heading: '3. Prix et paiement',
          paragraphs: [
            'Les prix sont indiqués en francs CFA (XOF) ou dans la devise affichée, toutes taxes applicables comprises, sauf mention contraire.',
            'Le paiement est effectué en ligne via la plateforme sécurisée SebPay (Mobile Money et carte bancaire).',
            'Aucune donnée bancaire complète n’est collectée ni stockée sur ce site : le paiement est traité par SebPay et ses prestataires.',
            'Un montant minimum de 500 XOF peut s’appliquer aux paiements Mobile Money pour des raisons techniques liées aux opérateurs.',
          ],
        },
        {
          heading: '4. Commande et consentement',
          paragraphs: [
            'L’Acheteur communique son nom et son adresse e-mail avant le paiement. Ces informations servent uniquement à la livraison de l’accès et au suivi de la commande.',
            'L’Acheteur doit cocher la case d’acceptation des CGV et de la politique de confidentialité avant de poursuivre le paiement.',
            'La validation du paiement vaut confirmation de la commande.',
            'Seule la version des CGV en vigueur à la date de l’acceptation est applicable à la commande. La version acceptée et la date d’acceptation sont enregistrées avec la commande.',
          ],
        },
        {
          heading: '5. Livraison de l’accès',
          paragraphs: [
            'Après confirmation du paiement par SebPay, l’accès à la formation est envoyé automatiquement à l’adresse e-mail indiquée par l’Acheteur.',
            'L’accès prend la forme d’un lien personnel et signé, utilisable pendant la durée indiquée. Ce lien est strictement personnel et ne doit pas être partagé.',
            'Si l’e-mail n’arrive pas, l’Acheteur est invité à vérifier ses spams puis à utiliser le bouton de renvoi présent sur la page de confirmation ou à contacter l’éditeur.',
          ],
        },
        {
          heading: '6. Droit de rétractation et contenus numériques',
          paragraphs: [
            'L’accès étant fourni immédiatement après le paiement, l’Acheteur reconnaît et accepte que l’exécution du contrat commence dès la livraison de l’accès.',
            'Conformément à la réglementation applicable aux contenus numériques, l’Acheteur peut être amené à renoncer à son droit de rétractation une fois l’accès délivré, sauf disposition légale impérative contraire.',
            'En cas de difficulté (accès non reçu, contenu inaccessible), l’Acheteur peut contacter l’éditeur pour trouver une solution amiable.',
          ],
        },
        {
          heading: '7. Utilisation de l’accès',
          paragraphs: [
            'L’accès est concédé à titre personnel, non exclusif et non transférable, pour un usage privé ou professionnel interne.',
            'Toute revente, diffusion publique, mise à disposition à des tiers ou tentative de contournement de la sécurité entraîne la révocation immédiate de l’accès, sans remboursement.',
          ],
        },
        {
          heading: '8. Réclamations et remboursements',
          paragraphs: [
            'Toute réclamation doit être adressée à l’éditeur avec l’identifiant de la commande et l’adresse e-mail utilisée lors du paiement.',
            'Les demandes de remboursement sont examinées au cas par cas, dans le respect des droits légaux de l’Acheteur et des conditions d’utilisation.',
          ],
        },
        {
          heading: '9. Données personnelles',
          paragraphs: [
            'Le traitement des données personnelles est décrit dans la politique de confidentialité, accessible depuis chaque page du site.',
          ],
        },
        {
          heading: '10. Responsabilité',
          paragraphs: [
            'L’éditeur met en œuvre les moyens raisonnables pour assurer la disponibilité et la qualité des contenus, sans garantie de résultat.',
            'L’éditeur ne peut être tenu responsable des interruptions imputables à l’hébergeur, aux opérateurs Mobile Money, à SebPay ou à des tiers.',
          ],
        },
        {
          heading: '11. Droit applicable et litiges',
          paragraphs: [
            'Les présentes CGV sont soumises au droit burkinabè.',
            'En cas de litige, les parties s’efforcent d’abord de trouver une solution amiable. À défaut, les juridictions compétentes seront saisies conformément au droit applicable.',
          ],
        },
      ],
    },
    en: {
      title: 'Terms of sale',
      description:
        'Terms governing the purchase of courses and digital resources offered on this website.',
      intro:
        'These terms of sale (“Terms”) govern the sale of courses and digital resources offered on this website. Any order implies full acceptance of these Terms.',
      sections: [
        {
          heading: '1. Purpose',
          paragraphs: [
            'These Terms govern the relationship between the publisher and any person making a purchase on the website (the “Buyer”).',
            'The products sold are digital content: online courses, resources, documents and access to course areas.',
          ],
        },
        {
          heading: '2. Products',
          paragraphs: [
            'The essential features of each course (content, duration, level, format, price) are described on its product page.',
            'Visuals and descriptions are indicative and may change without constituting a lack of conformity.',
          ],
        },
        {
          heading: '3. Prices and payment',
          paragraphs: [
            'Prices are shown in CFA francs (XOF) or in the displayed currency, including applicable taxes unless stated otherwise.',
            'Payment is made online through the secure SebPay platform (Mobile Money and bank cards).',
            'No full banking data is collected or stored on this website: payment is processed by SebPay and its providers.',
            'A minimum amount of 500 XOF may apply to Mobile Money payments for technical reasons related to the operators.',
          ],
        },
        {
          heading: '4. Order and consent',
          paragraphs: [
            'The Buyer provides their name and email address before payment. This information is used only to deliver access and to track the order.',
            'The Buyer must tick the box accepting the Terms and the privacy policy before proceeding to payment.',
            'Validating the payment confirms the order.',
            'Only the version of the Terms in force at the date of acceptance applies to the order. The accepted version and acceptance date are recorded with the order.',
          ],
        },
        {
          heading: '5. Access delivery',
          paragraphs: [
            'After SebPay confirms the payment, access to the course is automatically sent to the email address provided by the Buyer.',
            'Access takes the form of a personal, signed link valid for the stated period. This link is strictly personal and must not be shared.',
            'If the email does not arrive, the Buyer should check the spam folder, then use the resend button on the confirmation page or contact the publisher.',
          ],
        },
        {
          heading: '6. Withdrawal and digital content',
          paragraphs: [
            'As access is provided immediately after payment, the Buyer acknowledges and accepts that performance begins as soon as access is delivered.',
            'Under the rules applicable to digital content, the Buyer may waive the right of withdrawal once access has been delivered, unless mandatory law provides otherwise.',
            'If there is a problem (access not received, content unavailable), the Buyer may contact the publisher to find an amicable solution.',
          ],
        },
        {
          heading: '7. Use of access',
          paragraphs: [
            'Access is granted on a personal, non-exclusive and non-transferable basis, for private or internal professional use.',
            'Any resale, public distribution, sharing with third parties or attempt to bypass security results in immediate revocation of access, without refund.',
          ],
        },
        {
          heading: '8. Claims and refunds',
          paragraphs: [
            'Any claim must be sent to the publisher with the order identifier and the email address used for payment.',
            'Refund requests are reviewed case by case, in compliance with the Buyer’s legal rights and the conditions of use.',
          ],
        },
        {
          heading: '9. Personal data',
          paragraphs: [
            'The processing of personal data is described in the privacy policy, accessible from every page of the website.',
          ],
        },
        {
          heading: '10. Liability',
          paragraphs: [
            'The publisher uses reasonable means to ensure the availability and quality of the content, without any guarantee of result.',
            'The publisher cannot be held liable for interruptions caused by the host, Mobile Money operators, SebPay or third parties.',
          ],
        },
        {
          heading: '11. Governing law and disputes',
          paragraphs: [
            'These Terms are governed by Burkinabè law.',
            'In the event of a dispute, the parties first try to reach an amicable solution. Failing that, the competent courts will hear the matter in accordance with applicable law.',
          ],
        },
      ],
    },
  },

  privacy: {
    fr: {
      title: 'Politique de confidentialité',
      description:
        'Comment les données personnelles sont collectées, utilisées et protégées sur ce site.',
      intro:
        'Cette politique explique quelles données personnelles sont traitées lors de votre visite et de vos achats, pourquoi elles le sont, combien de temps elles sont conservées et quels sont vos droits.',
      sections: [
        {
          heading: '1. Responsable du traitement',
          paragraphs: [
            `Le responsable du traitement est ${LEGAL_ENTITY.name}, ${LEGAL_ENTITY.status}, ${LEGAL_ENTITY.country}.`,
            `Contact : ${LEGAL_ENTITY.email} - ${LEGAL_ENTITY.phone}`,
          ],
        },
        {
          heading: '2. Données collectées',
          paragraphs: [
            'Lors d’un achat : nom, adresse e-mail, identifiant de la session de paiement, formation achetée, montant et devise, statut du paiement, version et date d’acceptation des CGV et historique d’envoi des e-mails d’accès.',
            'Lors d’une demande relative à vos données : adresse e-mail, type de demande (export ou suppression), référence de commande éventuelle et message, ainsi que l’état de traitement de la demande.',
            'Lors de la navigation : pages visitées, référent, type d’appareil et données techniques de connexion, uniquement si vous avez accepté la mesure d’audience. Le pays et la ville approximatifs sont déduits des en-têtes de connexion de l’hébergeur, sans service tiers.',
            'Lors des tentatives de connexion à l’administration : adresse IP, date et heure, navigateur, pays/ville approximatifs et résultat de la tentative, afin de détecter les accès non autorisés.',
            'Les données bancaires complètes ne sont jamais collectées par le site : elles sont traitées par SebPay.',
          ],
        },
        {
          heading: '3. Finalités et bases légales',
          paragraphs: [
            'Exécution du contrat : traiter le paiement, délivrer l’accès, assurer le suivi de la commande et le service après-vente.',
            'Intérêt légitime : assurer la sécurité du site, prévenir la fraude et améliorer les services.',
            'Consentement : mesure d’audience et communications facultatives, lorsque la réglementation l’exige.',
          ],
        },
        {
          heading: '4. Paiement',
          paragraphs: [
            'Le paiement est traité par SebPay. Le site transmet à SebPay les informations nécessaires à la transaction (montant, devise, référence de commande, e-mail).',
            'Les opérateurs Mobile Money peuvent traiter vos données selon leurs propres politiques.',
          ],
        },
        {
          heading: '5. Destinataires et sous-traitants',
          paragraphs: [
            'Les données sont accessibles à l’éditeur et aux prestataires techniques strictement nécessaires : SebPay (paiement), Maileroo (envoi des e-mails), Supabase (base de données) et Vercel (hébergement).',
            'Ces prestataires agissent dans le cadre de leurs propres engagements de confidentialité et de sécurité.',
          ],
        },
        {
          heading: '6. Transferts hors du pays',
          paragraphs: [
            'Certains prestataires peuvent être situés en dehors du Burkina Faso (notamment aux États-Unis ou dans l’Union européenne). Les transferts sont encadrés par les garanties appropriées offertes par ces prestataires.',
          ],
        },
        {
          heading: '7. Durée de conservation',
          paragraphs: [
            'Les données de commande sont conservées le temps nécessaire à la gestion de l’accès, au service après-vente et au respect des obligations légales et comptables.',
            'En cas de demande de suppression, les données d’identité de l’acheteur (nom, e-mail) sont supprimées ou anonymisées ; les éléments strictement nécessaires à la comptabilité peuvent être conservés sous forme anonymisée. La demande elle-même est conservée de façon pseudonymisée comme preuve du traitement.',
            'Les données de mesure d’audience sont conservées 24 mois maximum, puis supprimées automatiquement.',
            'Les journaux de sécurité de l’administration (tentatives de connexion, adresses IP) sont conservés 90 jours maximum, sauf nécessité de sécurité ou obligation légale.',
          ],
        },
        {
          heading: '8. Vos droits',
          paragraphs: [
            'Vous disposez notamment de droits d’accès, de rectification, d’effacement, de limitation, d’opposition et, lorsque applicable, de portabilité.',
            'Vous pouvez demander une copie de vos données (export) ou leur suppression directement via le formulaire « Exercer vos droits » situé sur cette page, ou en écrivant à ' + `${LEGAL_ENTITY.email}. Une réponse vous sera apportée dans les délais prévus par la réglementation.`,
            'Les demandes sont examinées par l’éditeur et peuvent nécessiter une vérification de votre identité ou de la commande concernée.',
            'Si vous estimez que vos droits ne sont pas respectés, vous pouvez saisir l’autorité compétente en matière de protection des données.',
          ],
        },
        {
          heading: '9. Cookies et mesure d’audience',
          paragraphs: [
            'Un bandeau de consentement vous est proposé lors de votre première visite. Aucun outil de mesure d’audience non essentiel (mesure d’audience interne, Vercel Analytics, Speed Insights, Google Analytics le cas échéant) n’est chargé et aucune donnée de navigation n’est collectée avant votre accord.',
            'Vous pouvez accepter ou refuser ces outils, puis modifier votre choix à tout moment en cliquant sur « Cookies » dans le pied de page. En cas de refus, aucun identifiant de visiteur n’est créé et les cookies de mesure d’audience sont supprimés.',
            'Les cookies et stockages strictement nécessaires au fonctionnement du site et à la sécurité (session d’administration, préférence de langue, mémorisation de votre choix) ne requièrent pas de consentement.',
          ],
        },
        {
          heading: '10. Sécurité',
          paragraphs: [
            'Des mesures techniques et organisationnelles raisonnables sont mises en œuvre pour protéger les données contre l’accès non autorisé, la perte ou l’altération.'
          ],
        },
        {
          heading: '11. Modifications',
          paragraphs: [
            'Cette politique peut être mise à jour pour refléter des évolutions techniques ou légales. La date de dernière mise à jour est indiquée en bas de page.',
          ],
        },
      ],
    },
    en: {
      title: 'Privacy policy',
      description: 'How personal data is collected, used and protected on this website.',
      intro:
        'This policy explains what personal data is processed when you visit the website or make a purchase, why, how long it is kept and what your rights are.',
      sections: [
        {
          heading: '1. Data controller',
          paragraphs: [
            `The data controller is ${LEGAL_ENTITY.name}, ${LEGAL_ENTITY.status}, ${LEGAL_ENTITY.country}.`,
            `Contact: ${LEGAL_ENTITY.email} - ${LEGAL_ENTITY.phone}`,
          ],
        },
        {
          heading: '2. Data collected',
          paragraphs: [
            'When you purchase: name, email address, payment session identifier, course purchased, amount and currency, payment status, terms version and acceptance date, and access email delivery history.',
            'When you make a data request: email address, request type (export or deletion), optional order reference and message, and the status of the request.',
            'When you browse: pages visited, referrer, device type and technical connection data, only if you have accepted audience measurement. Approximate country and city are derived from the hosting provider request headers, with no third-party service.',
            'When someone attempts to sign in to the administration: IP address, date and time, browser, approximate country/city and the result of the attempt, in order to detect unauthorised access.',
            'Full banking data is never collected by this website: it is processed by SebPay.',
          ],
        },
        {
          heading: '3. Purposes and legal bases',
          paragraphs: [
            'Performance of the contract: process payment, deliver access, track the order and provide after-sales service.',
            'Legitimate interest: secure the website, prevent fraud and improve the services.',
            'Consent: audience measurement and optional communications, where required by law.',
          ],
        },
        {
          heading: '4. Payment',
          paragraphs: [
            'Payment is processed by SebPay. The website sends SebPay the information required for the transaction (amount, currency, order reference, email).',
            'Mobile Money operators may process your data under their own policies.',
          ],
        },
        {
          heading: '5. Recipients and processors',
          paragraphs: [
            'Data is accessible to the publisher and to the technical providers strictly required: SebPay (payment), Maileroo (email delivery), Supabase (database) and Vercel (hosting).',
            'These providers act under their own confidentiality and security commitments.',
          ],
        },
        {
          heading: '6. Transfers outside the country',
          paragraphs: [
            'Some providers may be located outside Burkina Faso (including the United States or the European Union). Transfers are covered by the appropriate safeguards offered by these providers.',
          ],
        },
        {
          heading: '7. Retention',
          paragraphs: [
            'Order data is kept for as long as necessary to manage access, provide after-sales service and comply with legal and accounting obligations.',
            'If you request deletion, buyer identity data (name, email) is deleted or anonymised; records strictly required for accounting may be kept in anonymised form. The request itself is kept in pseudonymised form as proof that it was processed.',
            'Audience measurement data is kept for a maximum of 24 months, then automatically deleted.',
            'Administration security logs (sign-in attempts, IP addresses) are kept for a maximum of 90 days, unless required for security or legal reasons.',
          ],
        },
        {
          heading: '8. Your rights',
          paragraphs: [
            'You have rights of access, rectification, erasure, restriction, objection and, where applicable, portability.',
            `You can request a copy of your data (export) or their deletion directly through the “Exercise your rights” form on this page, or by writing to ${LEGAL_ENTITY.email}. A response will be provided within the timeframes set by law.`,
            'Requests are reviewed by the publisher and may require verification of your identity or the relevant order.',
            'If you believe your rights are not respected, you may contact the competent data protection authority.',
          ],
        },
        {
          heading: '9. Cookies and analytics',
          paragraphs: [
            'A consent banner is shown on your first visit. No non-essential audience measurement tool (internal analytics, Vercel Analytics, Speed Insights, Google Analytics where configured) is loaded and no browsing data is collected before you consent.',
            'You can accept or refuse these tools and change your choice at any time by clicking “Cookies” in the footer. If you refuse, no visitor identifier is created and analytics cookies are removed.',
            'Cookies and storage strictly necessary for the website to operate and remain secure (admin session, language preference, your saved choice) do not require consent.',
          ],
        },
        {
          heading: '10. Security',
          paragraphs: [
            'Reasonable technical and organisational measures are implemented to protect data against unauthorised access, loss or alteration.',
            'Administration access is logged (IP address, date, browser) and protected by rate limiting, two-factor authentication (TOTP app, email code, backup codes) and/or a WebAuthn passkey.',
            'Active admin sessions can be listed and revoked individually; critical security events can trigger an alert by email and/or Telegram.',
            'Server secrets (API keys, Supabase service key) are never exposed to the browser.',
          ],
        },
        {
          heading: '11. Changes',
          paragraphs: [
            'This policy may be updated to reflect technical or legal changes. The last update date is shown at the bottom of the page.',
          ],
        },
      ],
    },
  },
};

export function getLegalDoc(doc, lang = 'fr') {
  const entry = DOCS[doc];
  if (!entry) return null;
  return entry[lang === 'en' ? 'en' : 'fr'] || entry.fr;
}
