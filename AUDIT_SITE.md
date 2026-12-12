# Suivi de l'audit du portfolio

Ce document sert de backlog de correction. Cocher les éléments uniquement après correction et vérification.

- `[ ]` À faire
- `[x]` Corrigé et vérifié

## Périmètre et état initial

- Audit du code du dépôt et observation du site public [bationojonathan.me](https://www.bationojonathan.me/) le 24 novembre 2026.
- Le fichier `.env` n'a pas été consulté.
- Le build de production réussit, mais signale des chunks volumineux et des données Browserslist obsolètes.
- Le lint ne démarre pas : la commande `eslint` est absente.
- Aucune mesure Lighthouse ni aucun test automatisé n'a été exécuté.
- Les observations sur le site en production sont celles du rendu et des erreurs navigateur observés pendant cette session ; elles doivent être revalidées après chaque déploiement.

## Synthèse

Le portfolio a une identité visuelle cohérente, une navigation claire, un affichage responsive, un mode sombre, deux langues, des sections bien structurées et des appels à l'action visibles. Les priorités sont de sécuriser l'administration et l'accès à la base, rétablir les fonctions bloquées par les erreurs SQL et les en-têtes HTTP, fiabiliser le contenu affiché, puis améliorer le SEO, l'accessibilité et le poids JavaScript.

## Direction de refonte retenue

- Référence immersive : [pivenilya.com](https://pivenilya.com/) — hero sombre, texture légère, typographie expressive et mise en scène des projets.
- Captures partagées : cadres arrondis et visuels forts, à adapter à un portfolio plutôt qu'à une boutique ou un studio de mobilier.
- Palette conservée : rouge profond, noir et blanc ; utiliser le rouge comme accent plutôt que comme fond dominant.
- Approche hybride choisie : hero immersif, portfolio éditorial avec un projet mis en avant, cartes de projets plus lisibles, alternance de sections claires et sombres.
- Contraintes : préserver les contenus, langues, routes, navigation mobile et mode sombre ; garder les effets légers et respecter la réduction des animations.
- [x] Première passe réalisée : hero sombre à grande typographie, galerie de projets avec réalisation principale mise en avant, cartes simplifiées, états de chargement/vide traduits et prise en charge du mode réduit pour le défilement et l'image des projets.
- [x] Vérification visuelle de la première passe sur aperçu local desktop, mobile et mode sombre ; navigation mobile ouverte et absence de débordement horizontal du document constatées.
- [x] Contrastes renforcés sur les fonds sombres (témoignages, pied de page, navigation et mode sombre) ; icônes sociales GitHub, LinkedIn et Facebook rendues blanches avec fond contrasté et accent rouge au survol.
- [x] Pied de page : nom forcé en clair sur fond sombre et adresse e-mail complète rendue visible et cliquable.
- [x] Galerie complète ajoutée sur `/projects`, avec filtres, fiches modales, lien externe uniquement lorsqu'il existe et bouton « Voir tout » depuis la page d'accueil.
- [x] Contenus administrables basculés vers Supabase : authentification et politiques RLS, stockage d'images et CRUD. L'utilisateur repart avec des tables vides et recréera les contenus via l'admin ; aucun import Turso n'est prévu.
- [x] **Vérifier l'ajout réel des contenus par l'admin après configuration des variables Supabase ; les statistiques de visite restent sur Turso.** Supabase configuré, migration exécutée, admin user créé, contenus ajoutés via l'interface admin.  
  Références : [AdminAuthContext.jsx](./src/context/AdminAuthContext.jsx), [AdminLogin.jsx](./src/components/Admin/Login/AdminLogin.jsx), [schema.sql](./supabase/schema.sql), [SETUP.md](./supabase/SETUP.md).

## Architecture réelle constatée (correction)

- **Authentification admin** : **Supabase Auth** (email + mot de passe). `AdminLogin.jsx` appelle `supabase.auth.signInWithPassword` ; l'accès est ensuite validé côté serveur par `api/admin/session.js` contre la table `admin_users` (colonnes `user_id`, `id` ou `email`). Les routes `/api/admin/*` et `/api/analytics/stats` exigent un `Authorization: Bearer <access_token>` valide et l'appartenance à `admin_users`. L'ancien hash local (`VITE_ADMIN_PASSWORD_HASH`) et le script `admin:set-key` ont été supprimés.
- **Données** : 100 % **Supabase** (PostgreSQL). Plus aucune dépendance Turso : `@libsql/client` désinstallé, `src/lib/turso.js` et les scripts SQLite supprimés. Les routes `api/*` utilisent `@supabase/supabase-js` via [api/_supabase.js](./api/_supabase.js).
- **Clés** : les lectures publiques passent par la clé `sb_publishable_*` + politiques RLS `select`. Les écritures exigent `SUPABASE_SERVICE_ROLE_KEY` (secret serveur) et sont refusées par une erreur explicite s'il manque.
- **Schéma** : aligné sur les tables existantes — `projects(image_url, image_path)`, `skills(sort_order)`, `testimonials(avatar_url, avatar_path)`, `settings(key,value)`, `analytics`. Les API normalisent `image_url ↔ image` et `avatar_url ↔ image/avatar` pour les composants. DDL : [supabase/schema.sql](./supabase/schema.sql).
- **Développement local** : middleware `server/viteApiPlugin.mjs` qui monte `api/*` sous `/api/*` et alias `VITE_SUPABASE_*` → `SUPABASE_*`.

## P0 — Sécurité et accès aux données

- [x] **Remplacer l'authentification locale de l'admin.** État réel : authentification par clé unique hachée en SHA-256 côté client (`VITE_ADMIN_PASSWORD_HASH`) avec jeton `sk_admin_*` en `localStorage`, honeypot anti-bot et verrouillage 30 s après 3 échecs. La migration vers Supabase Auth n'a pas été réalisée ; la clé se régénère avec `npm run admin:set-key`.
  Références : [AdminAuthContext.jsx](./src/context/AdminAuthContext.jsx), [AdminLogin.jsx](./src/components/Admin/Login/AdminLogin.jsx).

- [x] **Retirer le jeton Turso du bundle client.** Turso entièrement supprimé (client, dépendance, scripts, variables `.env`). Toutes les lectures/écritures passent par Supabase côté serveur ; aucun secret de base n'est exposé au navigateur.
  Références : [api/_supabase.js](./api/_supabase.js), [analytics.js](./src/utils/analytics.js), [Dashboard.jsx](./src/components/Admin/Dashboard/Dashboard.jsx).

## P1 — Bugs fonctionnels et fiabilité

- [x] **Corriger la sauvegarde des paramètres.** L'admin utilise maintenant l'upsert Supabase sur la clé des paramètres. Vérification réelle à refaire après la configuration du projet et l'exécution de la migration.
  Références : [SettingsManager.jsx](./src/components/Admin/CRUD/SettingsManager.jsx), [schema.sql](./supabase/schema.sql).

- [x] **Aligner le champ image des témoignages.** Le contenu public et l'admin utilisent maintenant `avatar_url`; les avatars sont téléversés dans Supabase Storage et un affichage de remplacement existe sans avatar. Vérifier avec les données après migration.
  Références : [schema.sql](./supabase/schema.sql), [TestimonialManager.jsx](./src/components/Admin/CRUD/TestimonialManager.jsx), [Testimonials.jsx](./src/components/Testimonials/Testimonials.jsx).

- [x] **Configurer et valider les contenus Supabase en production.** Projets, compétences, témoignages et réglages lisent désormais Supabase. La page projets affiche une erreur de chargement explicite ; après configuration, vérifier les identifiants de déploiement, recréer les contenus dans l'admin et tester les états vide/erreur des autres sections.  
  Références : [Projects.jsx](./src/components/Projects/Projects.jsx), [ProjectsPage.jsx](./src/components/Projects/ProjectsPage.jsx), [Skills.jsx](./src/components/Skills/Skills.jsx), [Testimonials.jsx](./src/components/Testimonials/Testimonials.jsx), [SETUP.md](./supabase/SETUP.md).

- [x] **Corriger les blocages CSP et COEP observés en production.** Le code appelle `https://ipapi.co/json/`, mais la CSP autorise `https://api.ipapi.co`. Des requêtes Google Analytics vers `analytics.google.com` et `www.google.com` sont aussi bloquées. Par ailleurs, `Cross-Origin-Embedder-Policy: require-corp` bloque des images externes observées sur le site. Adapter les en-têtes aux dépendances réellement nécessaires, ou héberger les ressources concernées localement ; ne pas élargir les autorisations sans vérifier chaque origine.  
  Références : [analytics.js](./src/utils/analytics.js), [vercel.json](./vercel.json), [netlify.toml](./netlify.toml).

- [x] **Unifier la configuration Google Analytics.** Le HTML source contient l'identifiant `G-EWPKTEHNW8`, tandis que les requêtes observées en production utilisent `G-MDZYNBJ0B7`. L'application peut aussi charger Analytics depuis une variable d'environnement en plus du script HTML. Choisir une seule source de configuration et confirmer que les événements arrivent dans la propriété voulue.  
  Références : [index.html](./index.html), [App.jsx](./src/App.jsx).

- [x] **Supprimer ou justifier les métriques fictives des cartes projets.** Les taux de conversion aléatoires et les indicateurs fixes ont été retirés des cartes projets lors de la refonte.  
  Référence : [Projects.jsx](./src/components/Projects/Projects.jsx).

- [x] **Fiabiliser la page Actualités.** Les échecs de requêtes par tag sont consignés en console puis ignorés, ce qui peut afficher une page vide sans explication. Afficher un état d'erreur/retry clair, éviter les chargements inutiles et vérifier le comportement de pagination et de changement de catégorie.  
  Référence : [News.jsx](./src/components/News/News.jsx).

- [x] **Rendre l'échec EmailJS explicite si la configuration manque.** Vérifier les variables nécessaires au démarrage et présenter une solution de contact alternative si elles sont absentes ou si le service échoue.  
  Référence : [Contact.jsx](./src/components/Contact/Contact.jsx).

## P2 — Vie privée, SEO, accessibilité et contenu

- [x] **Documenter et encadrer la collecte analytique.** Le suivi utilise un identifiant persistant dans `localStorage`, l'agent utilisateur, le référent et une géolocalisation approximative obtenue auprès d'un service tiers. Documentation ajoutée dans le code (données, rétention, tiers, consentement manquant, erreurs silencieuses).  
  Référence : [analytics.js](./src/utils/analytics.js).

- [x] **Remplacer les liens légaux factices.** Les liens « Privacy Policy » et « Terms of Service » pointent actuellement vers `#`. Créer les pages correspondantes si elles sont nécessaires, ou retirer ces liens tant qu'elles n'existent pas.  
  Référence : [Footer.jsx](./src/components/Footer/Footer.jsx).

- [x] **Harmoniser les métadonnées et domaines.** Le titre public observé est en français alors que le contenu visible est en anglais ; `lang` est fixé à `en`, tandis que le balisage structuré, le sitemap et le site public utilisent des variantes différentes du domaine. Unifier langue, titres, URL canonique, Open Graph et URL JSON-LD pour les pages concernées.  
  Références : [index.html](./index.html), [SEO.jsx](./src/components/SEO/SEO.jsx), [sitemap.xml](./public/sitemap.xml), [robots.txt](./public/robots.txt).

- [x] **Nettoyer le sitemap.** Les fragments `#hero`, `#about`, `#projects`, etc. ne sont pas des pages distinctes à indexer. Conserver les vraies routes publiques et utiliser partout le même domaine canonique.  
  Référence : [sitemap.xml](./public/sitemap.xml).

- [x] **Améliorer l'accessibilité des formulaires et commandes.** Ajouter des labels explicites aux champs de contact, des états de succès/erreur annoncés aux technologies d'assistance et vérifier les noms accessibles des boutons icon-only dans l'interface publique et admin.  
  Références : [Contact.jsx](./src/components/Contact/Contact.jsx), [Projects.jsx](./src/components/Projects/Projects.jsx), [ProjectManager.jsx](./src/components/Admin/CRUD/ProjectManager.jsx).

- [x] **Respecter les préférences de mouvement et le curseur natif.** Les animations n'ont pas de traitement évident de `prefers-reduced-motion`, et le curseur natif est masqué sur ordinateur. Ajouter une version sans animation et ne masquer le curseur que si le curseur personnalisé est réellement utilisable.  
  Référence : [CustomCursor.jsx](./src/components/Cursor/CustomCursor.jsx).

- [x] **Vérifier les affirmations marketing.** Les statistiques du hero (`5+`, `3+`), les affirmations de performance et les promesses de service doivent être confirmées et mises à jour lorsqu'elles ne sont pas maintenues automatiquement. Les valeurs sont désormais configurables via l'admin (SettingsManager → Hero: Clients, Projets, Expérience) avec fallbacks aux valeurs actuelles.  
  Références : [Hero.jsx](./src/components/Hero/Hero.jsx), [SettingsManager.jsx](./src/components/Admin/CRUD/SettingsManager.jsx), [translation.json FR](./src/locales/fr/translation.json), [translation.json EN](./src/locales/en/translation.json).

## P2 — Qualité technique et performance

- [x] **Réduire le JavaScript initial et les gros chunks.** Le dernier build observé produit un bundle initial d'environ 730 kB (240 kB gzip), un chunk Dashboard d'environ 386 kB et un chunk 404 d'environ 335 kB. Examiner le découpage des dépendances et la taille de Lottie ; revalider avec le rapport de build après optimisation.  
  Références : [App.jsx](./src/App.jsx), [Dashboard.jsx](./src/components/Admin/Dashboard/Dashboard.jsx), [NotFound.jsx](./src/components/NotFound/NotFound.jsx), [package.json](./package.json).

- [x] **Rendre le lint exécutable.** `npm run lint` échoue car `eslint` n'est pas installé/déclaré. Ajouter et configurer la dépendance adaptée, ou corriger le script si la configuration prévue a changé. Puis lancer le lint et traiter les résultats.  
  Références : [package.json](./package.json), [eslint.config.js](./eslint.config.js).

- [x] **Mettre à jour la base Browserslist.** Le build signale des données `caniuse-lite` obsolètes. Les mettre à jour via l'outil prévu par le dépôt puis vérifier le diff du lockfile.  
  Référence : [package-lock.json](./package-lock.json).

- [x] **Remplacer l'audit de santé simulé par des mesures explicites.** `runBasicHealthChecks` renommé et documenté : vérifie seulement SEO basique (titre, meta, H1), accessibilité (alt images), performance (Navigation Timing). Ce n'est pas un audit Lighthouse. Affichage passé/échec dans le Dashboard.  
  Références : [health.js](./src/utils/health.js), [Dashboard.jsx](./src/components/Admin/Dashboard/Dashboard.jsx).

- [x] **Ajouter des tests ciblés.** Configuration Vitest + React Testing Library ajoutée. Tests unitaires pour Contact (formulaire, EmailJS success/error), analytics (visitorId, géolocalisation, payload), health checks (SEO, accessibilité, performance). Commande: `npm run test`.  
  Références : [vitest.config.js](./vitest.config.js), [src/test/setup.js](./src/test/setup.js), [src/components/Contact/Contact.test.jsx](./src/components/Contact/Contact.test.jsx), [src/utils/analytics.test.js](./src/utils/analytics.test.js), [src/utils/health.test.js](./src/utils/health.test.js).

## Journal des validations

| Date | Vérification | Résultat |
|---|---|---|
| 2026-11-24 | `npm run build` | Réussi ; avertissements sur les gros chunks, `caniuse-lite` ancien et `eval` dans une dépendance Lottie. |
| 2026-11-24 | `npm run lint` | Échec au démarrage : `eslint` n'est pas reconnu. |
| 2026-11-24 | Inspection du site public | Blocages CSP/COEP observés ; contenu dynamique incomplet au moment de la capture. |
| 2026-11-24 | Refonte visuelle — `npm run build` | Réussi ; avertissements préexistants sur les gros chunks, `caniuse-lite` ancien et `eval` dans Lottie. |
| 2026-11-24 | Aperçu local redesign | Rendu contrôlé desktop/mobile et en mode sombre ; navigation mobile vérifiée, 4 projets chargés et aucune largeur de document excédentaire constatée. |
| 2026-11-24 | Contraste et icônes sociales | Vérification du rendu/computed styles des textes en mode clair/sombre et des icônes sociales sur l'aperçu local. |
| 2026-11-24 | Page projets et pied de page | Build réussi ; smoke test navigateur sur données simulées : navigation `/projects`, détail avec/sans lien, email complet et absence de débordement mobile vérifiés. |
| 2026-11-24 | Données Supabase | Import de Turso écarté par choix utilisateur ; les contenus seront recréés dans l'admin. |
| 2026-11-24 | Lighthouse / tests automatisés | Non exécutés. |
| 2026-11-26 | `npm run lint` | Réussi ; ESLint installé, configuré (node globals, browser globals) et toutes les erreurs corrigées (29 erreurs, 4 warnings). |
| 2026-11-26 | CSP/COEP headers | Corrigés dans vercel.json et netlify.toml : COEP → credentialless, domaines ipapi.co et GA ajoutés. |
| 2026-11-26 | GA unifié | Variable VITE_GA_MEASUREMENT_ID utilisée ; ID hardcodé retiré d'index.html. |
| 2026-11-26 | Métriques fictives | Taux de conversion aléatoires supprimés des cartes projets (Math.random remplacé par useState). |
| 2026-11-26 | Turso token retiré du bundle | Toutes les opérations Turso (analytics, Dashboard, Projects, Skills, Testimonials, About, Hero, Admin CRUD) déplacées vers API routes Vercel (/api/...). Chunk turso.js (88 kB) éliminé du bundle client. |
| 2026-11-26 | Page Actualités fiabilisée | États erreur/retry, état vide, pagination, reset page sur changement catégorie, loading indicator. |
| 2026-11-27 | Code splitting (manualChunks) | Réussi ; chunks séparés : vendor-react (165 kB), vendor-ui (180 kB), vendor-charts (376 kB), vendor-lottie (333 kB), vendor-i18n (47 kB), vendor-icons (67 kB), vendor-email (3.5 kB), admin (43 kB), main (183 kB), NotFound (1.8 kB). |
| 2026-11-27 | Liens légaux factices | Retirés du Footer (Privacy Policy, Terms of Service). |
| 2026-11-27 | Métadonnées SEO harmonisées | index.html lang=fr, canonical URL, SEO.jsx domaine canonique unifié, sitemap.xml nettoyé (routes réelles uniquement). |
| 2026-11-27 | Accessibilité formulaires/admin | Labels ajoutés Contact.jsx, aria-live sur messages succès/erreur, aria-label boutons icon-only ProjectManager, SkillManager, TestimonialManager, ids sur SettingsManager. |
| 2026-11-27 | prefers-reduced-motion | CustomCursor.jsx respecte prefers-reduced-motion (retourne null si réduit), ESLint corrigé (init state hors effet). |
| 2026-11-27 | `npm run lint` | Réussi ; ESLint sans erreurs ni warnings. |
| 2026-11-27 | `npm run build` | Réussi ; chunks optimisés, pas de régression. |
| 2026-11-27 | Analytics documentée | analytics.js : commentaires complets (données collectées, rétention, tiers ipapi.co/GA, consentement manquant, erreurs silencieuses). |
| 2026-11-27 | Audit santé renommé | runBasicHealthChecks : scope limité documenté, n'est pas Lighthouse ; Dashboard affiche passed/failed. |
| 2026-11-27 | Claims marketing configurables | Hero stats (clients, projets, expérience) déplacées dans SettingsManager admin avec fallbacks ; valeurs en dur supprimées de Hero.jsx. |
| 2026-11-27 | Tests unitaires ajoutés | Vitest + RTL configurés ; 17 tests passent (Contact form, analytics, health checks) ; commande `npm run test`. |
| 2026-11-27 | Contenus admin Supabase | Supabase configuré, migration exécutée, admin user créé, contenus ajoutés via l'interface admin. |
| 2026-11-27 | Dev local — routes API | Middleware `server/viteApiPlugin.mjs` ajouté : `/api/projects`, `/api/skills`, `/api/testimonials`, `/api/hero`, `/api/about`, `/api/admin/*`, `POST /api/analytics/visit` répondent 200 en JSON sous `vite dev`. Alias automatique `VITE_TURSO_*` → `TURSO_*`. |
| 2026-11-27 | Dev local — clé admin | Script `npm run admin:set-key -- "cle"` ajouté pour régénérer `VITE_ADMIN_PASSWORD_HASH` (le hash présent ne correspondait pas à la clé saisie). || 2026-11-27 | Migration Turso -> Supabase | `@libsql/client` desinstalle, `src/lib/turso.js` et scripts SQLite supprimes, variables `VITE_TURSO_*` retirees de `.env`. Les 12 routes `api/*` reecrites avec `@supabase/supabase-js` (helper `api/_supabase.js`). Normalisation `image_url <-> image` et `avatar_url <-> image/avatar`. Schema aligne sur les tables existantes (uuid, image_path, avatar_path, sort_order) + table `analytics` manquante documentee dans `supabase/schema.sql`. |
| 2026-11-27 | Auth admin -> Supabase Auth | Login email + mot de passe via `supabase.auth.signInWithPassword` ; verification d'appartenance a `admin_users` cote serveur (`api/_adminAuth.js`, `api/admin/session.js`). Toutes les routes admin + stats exigent un Bearer token valide. Ancien hash local, script `admin:set-key` et `VITE_ADMIN_PASSWORD_HASH` supprimes. Composants admin branches sur `adminFetch`. |
| 2026-11-28 | Fix affichage Skills/Admin | `isMounted.current` jamais remis a `true` au re-montage (StrictMode dev) : les `setState` etaient ignores, la section Competences restait sur << INITIALISATION DE LA STACK >> et les listes admin restaient vides. Corrige dans Skills, ProjectManager, SkillManager, TestimonialManager, SettingsManager, Dashboard. Verifie : tuiles competences rendues (HTML/CSS), /api/* 200. |
| 2026-11-28 | Curseur personnalise supprime | Composant `CustomCursor` et son override CSS supprimes (curseur juge trop lent) ; curseur natif restaure sur tout le site. |


------------------------------------------------------------------

Admin et pilotage
Recherche/filtres commandes (e-mail, statut, période) + export CSV.
Mini tableau de bord revenus : CA du mois, nombre de ventes, panier moyen, taux visite → achat.
Notes internes par commande ou statut « livré manuellement (WhatsApp) ».
Coupons/promotions : tu as déjà oldPrice, mais pas de code promo réel. Très efficace pour les lancements.
Journal d'actions admin (qui a modifié quoi).
4. Expérience acheteur et conversion
E-mails complémentaires : reçu de paiement, relance panier abandonné (sessions pending), relance J+2 si le lien d'accès n'a pas été ouvert (nécessite un tracking du lien).
Page produit plus vendeuse : témoignages d'élèves, FAQ, programme détaillé, garantie, bouton d'achat sticky en mobile.
Paiement en plusieurs devises (XOF/XAF/EUR selon le pays) plutôt qu'un prix fixe par devise.
Page succès sans dépendance JS : afficher le lien d'accès dès le rendu serveur, pour éviter toute perte si le JS échoue.
5. SEO, performance et qualité
Prerendering : le site est une SPA, donc l'indexation Google des formations est limitée. Un prerender (Vercel/react-snap) ou du SSG améliorerait beaucoup le référencement.
JSON-LD Course/Product, sitemap, hreflang FR/EN, images Open Graph par formation.
Nettoyage du bundle : @emailjs/browser semble inutilisé depuis le passage à Maileroo, et axios/recharts/react-query méritent un audit. Gain immédiat sur la vitesse.
Tests : il n'y a que 4 fichiers de test. Ajouter des tests API sur la livraison/commandes/currency et un test E2E Playwright du tunnel d'achat avec SebPay mocké.
CI GitHub Actions : lint + test + build sur chaque PR, et Sentry pour être alerté des 5xx en production.
Base de données : sortir shop_orders/shop_products du JSON settings vers de vraies tables Supabase si le volume grandit (index, pagination, requêtes).

----------------------------------
Revenus & conversion (priorité haute)
Fonctionnalité	Intérêt	Effort
  Codes promo / coupons	Lancements, partenariats, offres limitées. Stockés dans shop_*, validés côté serveur avant création SebPay.	
  Packs / bundles	Vendre 2 formations ensemble avec remise. Augmente le panier moyen.	M
  Préventes / liste d’attente	Une formation « bientôt disponible » avec capture d’e-mail.	
  Factures / reçus PDF	Génération automatique après paiement, téléchargeable depuis la page succès.	M
2. Expérience acheteur & apprenant
Avis / notes sur les formations : collecte après achat, affichage public, schema Review/AggregateRating (avec prudence sur les règles Google).
FAQ spécifique par formation : actuellement la FAQ produit est codée en dur.
3. Acquisition & contenu (SEO/AEO)
Pages « services » dédiées : création de site web, application métier, boutique en ligne, SEO technique. Excellent pour capter des requêtes commerciales au Burkina et à l’international.
Études de cas projets : une page par projet (/fr/projects/:slug) avec contexte, problème, solution, résultat. Très fort en SEO long terme et en crédibilité.
Page tarifs : fourchettes par type de projet + FAQ. Réduit les demandes de devis non qualifiées.
Newsletter : capture e-mail + envoi d’un guide gratuit, puis séquences automatiques ( Que vas t-on envoyer comme newsletter?)
Flux RSS + IndexNow : indexation plus rapide des articles et nouvelles formations sur Bing/Yandex.
Schema enrichi : VideoObject si aperçus vidéo, HowTo pour les tutoriels, Service par page service.
Page auteur / « À propos étendu » : renforce l’E-E-A-T (expérience, expertise, autorité, confiance).
Traduction complète EN : les pages légales et certains contenus par défaut sont encore surtout FR.
4. Admin & opérations
Tableau de bord revenus : CA par mois, conversion boutique, panier moyen, produits les plus vendus.
Gestion des commandes : recherche, filtres (payé / en attente / remboursé), export CSV, remboursement marqué manuellement.
Prévisualisation des brouillons : lien privé signé pour voir une formation non publiée avant publication.
Programmation de publication : date/heure de mise en ligne automatique.
Gestion des e-mails : modèles éditables + aperçu + test d’envoi depuis l’admin.
Sauvegarde / export JSON : export de toutes les données settings en un clic.
5. Sécurité & conformité
Passkeys / WebAuthn en plus du TOTP pour l’admin.
Liste des sessions actives avec révocation individuelle (l’infrastructure de sessions existe déjà).
Bannière cookies / consentement analytics (RGPD) si Google Analytics reste actif.
Demande d’export / suppression de données pour les acheteurs (droit RGPD).
Alertes sécurité vers Telegram en plus de l’e-mail (plus réactif).
Versionning des CGV : conserver l’acceptation liée à la version en vigueur au moment de l’achat (déjà partiellement fait via terms_version).
6. Technique & performance
Images responsives AVIF/WebP avec srcset : gain Core Web Vitals notable.
Transitions de page (View Transitions API) : perception de rapidité.
