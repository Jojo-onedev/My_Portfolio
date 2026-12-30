# Mémoire projet — Portfolio Jonathan Bationo

Ce fichier sert de mémoire persistante entre les sessions. Le tenir à jour quand un lot est terminé ou qu'une décision est prise.

## Règles de collaboration

- Branche de travail : `feature/accueil-novu` (ne pas changer sans demande).
- **Masquer le nouveau look jusqu'en 2027** (décision utilisateur du 2026-12-28) : ne pas merger/fusionner `feature/accueil-novu` ni `version-1.0.3` dans `main` avant 2027 ; `main` (ancien look) reste la branche de production. Les previews Vercel sont protégées par SSO (ne pas désactiver cette protection).
- **Ne jamais pousser** (`git push`), merger ou déployer sans demande explicite de l'utilisateur.
- Interface, messages et réponses en français.
- Contraintes Vercel Hobby : une seule fonction serverless (`api/index.js` + `api/_routes.js`, table `ROUTES`), URLs `/api/*` inchangées, cron dans `vercel.json`, middleware SEO et sitemap conservés.
- Webhook SebPay : vérifier la signature sur le corps brut (`req.rawBody` préparé dans `api/index.js`).
- Alertes de sécurité uniquement pour les tentatives non autorisées (pas d'alerte Telegram sur une connexion réussie).
- « Remboursé » reste un statut manuel ; aperçu brouillon admin uniquement via `?preview=1`.
- Valider chaque lot avec `npm test`, `npm run lint`, `npm run build`.
- Scripts SQL Supabase idempotents dans `supabase/` : après modification, demander à l'utilisateur de les réexécuter dans le SQL Editor.

## État actuel (2026-12-17)

- Dashboard admin : analytics (visites, uniques, pages, pays, villes, référents, appareils, navigateurs, systèmes), boutique, actions, filtres 7/30/90 j, RPC optionnelle `supabase/dashboard_analytics.sql` + fallback JS jusqu'à 50 000 visites.
- Uploads d'images admin (bucket public `portfolio-images`), sécurité (passkeys, sessions, RGPD, consentement, Telegram, versionnage CGV).
- Plusieurs commits locaux peuvent être en attente de push : vérifier `git status` / `git log origin/version-1.0.3..HEAD`.

## Refonte Novu — accueil (fusionnée dans `version-1.0.3` le 2026-12-30, non poussée)

- Accueil Novu : DA ivoire `#f4f4f6` / encre `#19050a` / bordeaux `#871a1a`, polices Archivo + Outfit locales (`public/fonts/`), Lenis bundlé, header/footer flottants, thème clair/sombre via variables CSS, traductions `novu.*` (FR/EN).
- Scène hero : maquette de tableau de bord en HTML/CSS/SVG (`src/components/HomeNovu/NovuMockup.jsx`, styles `.nv-mockup*` dans `src/styles/novu.css`) qui s'assemble au scroll (pièces dispersées → cadre pointillé « diagnostic » → assemblage → état « en ligne »). transforms/variables (`--dx/--dy`, `--r`, `--s`, `--draft`, `--solid`, `--grow`, `--draw`) pilotés dans la rAF de `NovuStage.jsx` ; **l'ancien canvas `novuScene.js` a été supprimé**. Repli statique sur mobile et `prefers-reduced-motion`.
- `/news` et flux RSS supprimés le 2026-12-30 (route, composant, liens header/footer, SEO/sitemap/llms, recherche, OG, API `/api/rss`, rewrite et headers `vercel.json`) ; Newsletter (`/admin/newsletter`, `/api/newsletter`) conservée.
- Typographie et rythme (2026-12-30) : hero aéré (blocs 19,5 px, sous-texte 17,5 px, boutons 52 px), section À propos rééquilibrée (portrait aligné sur la colonne texte, marges rétablies), sous-textes de toutes les sections remontés (~15 → 17,5 px), bouton CTA du footer resserré.
- Attention aux sélecteurs de titres/textes : `.portfolio-app h1/h2/h3` impose `Alata`/poids 400 et `.nv-home p/ul` remet `margin: 0` ; cibler `.nv-home .nv-...` (spécificité supérieure) pour les marges de paragraphes/listes et garder Archivo.
- Validation : `npm test` (41 fichiers / 231 tests), `npm run lint`, `npm run build` OK.

## Backlog sécurité (priorisé)

### Lot 6 — Durcissement API & analytics (fait le 2026-12-17)

- [x] `/api/analytics/visit` : rate limit 60/min/IP, validation/troncature des champs, rejet silencieux des routes `/admin`, `visitorId` filtré, géoloc dérivée uniquement des headers Vercel (`x-vercel-ip-country` → nom FR, `x-vercel-ip-city`), suppression de l'appel client ipapi.co.
- [x] Rétention analytics : purge cron des visites > `ANALYTICS_RETENTION_DAYS` (730 jours par défaut) via `api/_analyticsRetention.js`.
- [x] Blocage IP global sur la surface admin : routeur `api/index.js` pour `/api/admin/*` (sauf `/admin/login` qui garde son contrôle détaillé) et `/api/analytics/stats`.
- [x] Rate limiting des écritures admin : 120 requêtes/min dans `requireAdmin`, 10 tests d'e-mail/10 min, 20 uploads d'images/10 min.
- [x] `/api/settings` : allowlist explicite (`api/_publicSettings.js`) ; `/api/admin/settings` lecture/écriture limitées aux mêmes clés ; policy RLS alignée dans `supabase/security_hardening.sql`.
- [x] En-têtes : suppression de `'unsafe-eval'` et des domaines ipapi de la CSP, suppression de `X-XSS-Protection`, ajout de `Permissions-Policy` (Vercel + Netlify).
- [x] Politique de confidentialité mise à jour (rétention 24 mois, géoloc via en-têtes de l'hébergeur).
- [ ] **Côté utilisateur** : réexécuter `supabase/security_hardening.sql` dans Supabase (nouvelle policy allowlist) et redéployer pour appliquer `vercel.json`.

### Lot 7 — Monitoring, 2FA & hygiène (fait le 2026-12-17)

- [x] Throttles distribués Upstash : `throttleOnce` et `incrementCounter` dans `api/_rateLimit.js` (fallback mémoire) utilisés par `_securityLog.js` pour le journal, les alertes, les pics et le résumé quotidien.
- [x] Monitoring : détection de pics 401/403/429 et de rejets de signature/webhook (`sebpay_webhook_rejected`) avec alerte throttlée 1 h et événement `security_spike_detected` ; résumé quotidien du journal de sécurité envoyé par le cron (marqueur `security_digest_YYYY-MM-DD`, purge avec la rétention).
- [x] `ADMIN_REQUIRE_2FA` : mode strict activé par défaut en production (surchargeable avec `ADMIN_REQUIRE_2FA=false`) ; désactivation 2FA/passkey unique bloquée.
- [x] Connexions admin réussies depuis un nouveau pays/appareil : événement `admin_login_new_context` journalisé sans alerte Telegram/e-mail.
- [x] Newsletter : tokens horodatés signés, confirmation valide 7 jours, désinscription 365 jours, rotation du token de désinscription à la confirmation ; anciens tokens refusés.
- [x] Hygiène CI : `npm audit --omit=dev --audit-level=high` dans la CI, Dependabot (npm + GitHub Actions), workflow CodeQL ; dépendances mises à jour (`react-router-dom` v7, lockfile corrigé).
- [x] **Côté GitHub (fait le 2026-12-17)** : secret scanning + push protection actifs ; `dependabot_security_updates`, `secret_scanning_non_provider_patterns` et `secret_scanning_validity_checks` activés ; ruleset `Protect main and version-1.0.3` (suppression et force-push interdits, admins inclus) sur `main` et `version-1.0.3`.
- [x] **Côté Vercel (fait le 2026-12-17)** : variables serveur du `.env` importées en Production (Supabase, SebPay, Maileroo, Telegram, WebAuthn, secrets, Upstash…), `ADMIN_REQUIRE_2FA=true`, connexion Upstash testée (`PING`/`SET` OK). Anciennes variables `VITE_TURSO_*` / `VITE_ADMIN_PASSWORD_HASH` laissées en place (probablement legacy) ; **redéploiement nécessaire** pour appliquer les nouvelles variables et le code des lots 6/7.

### À faire — sécurité (suite)

- [ ] Vérifier en production que la CSP sans `'unsafe-eval'` ne casse rien (Lottie `404.json` analysé : aucune expression).
- [ ] Réduire `'unsafe-inline'` dans `script-src` (hash/nonce ou déplacement du JSON-LD) — attention au JSON-LD injecté par le middleware SEO.
- [ ] Ré-authentification/confirmation pour actions sensibles.
- [ ] Vercel : protection des déploiements preview, séparation des variables dev/preview/prod.
- [ ] Sauvegardes Supabase documentées + test de restauration ; procédure de rotation des secrets.
- [ ] (Option) `Cross-Origin-Resource-Policy`, resserrer `img-src` si des domaines externes ne servent plus.
- [x] `es-toolkit` (transitif via `recharts`) mis à jour 1.45.1 → 1.54.0 dans `package-lock.json` (2026-12-28) suite à l'avis high GHSA-mc5p-3gj7-h877 ; `npm audit --omit=dev --audit-level=high` repasse au vert.
- [ ] Surveiller les 3 vulnérabilités modérées restantes (`i18next`, `@tailwindcss/typography`/`postcss-selector-parser`) ; leurs corrections actuelles demandent des mises à jour majeures (`npm audit fix --force`), à planifier avec tests.
- [x] Alerte axios CVE-2026-139876 : concernait `main` uniquement (axios 1.15.0, absent de `version-1.0.3`) ; PR Dependabot #10 (`dependabot/npm_and_yarn/axios-1.22.0`) mergée sur `main` le 2026-12-28 (merge `27f8b36`, axios 1.22.0), production redéployée à l'identique (ancien look) ; plus d'alerte axios ouverte. 8 autres PR Dependabot restent ouvertes sur `main` (dépendances anciennes, sans impact sur le look).

### Lot 8 — Fonctionnalités publiques & admin (fait le 2026-12-18)

- [x] Formulaire de contact serveur : `POST /api/contact` (rate limit 5/10 min/IP, validation, honeypot, Turnstile optionnel via `TURNSTILE_SITE_KEY`/`TURNSTILE_SECRET_KEY`, notification e-mail Maileroo avec `replyTo` visiteur + Telegram, journalisation sans alerte) ; `Contact.jsx` envoie vers l'API et garde WhatsApp en secours ; CSP mise à jour pour `challenges.cloudflare.com`.
- [x] Admin Newsletter : page `/admin/newsletter` (liste, recherche, filtres statut/langue, export CSV, suppression) branchée sur `api/admin/newsletter/_index.js`.
- [x] Recherche globale : `GET /api/search` (services, pages, boutique, projets ; rate limit 60/min/IP) + page `/:lang/recherche` (noindex) + icône dans le header ; route `/search` redirigée.
- [x] Flux RSS : `/rss.xml` (rewrite Vercel vers `/api/rss`) agrégeant les articles dev.to (tags `javascript`, `react`, `webdev`), lien alternate dans le head et bouton RSS sur la page Actualités. **Supprimé le 2026-12-30 avec la page `/news`** (route, composant, liens header/footer, SEO/sitemap/llms, recherche, OG, API `/api/rss`, rewrite et headers `vercel.json`).
- [x] Images Open Graph dynamiques : `GET /api/og` (PNG 1200×630, `satori` + `@resvg/resvg-js`, polices Inter embarquées dans `api/_ogAssets/` via `includeFiles`) utilisée par `buildMeta`/`SEO.jsx`/middleware ; `index.html` régénéré par `npm run seo`.

### Lot 9 — Fonctionnalités publiques (fait le 2026-12-22)

- [x] Estimateur de projet : page `/:lang/estimation` (`src/data/estimator.js`, `src/components/Estimator/EstimatorPage.jsx`), préremplissage du formulaire de contact via `sessionStorage` (`pf-estimate-draft`), bouton WhatsApp et copie du récapitulatif, liens depuis Tarifs et le menu mobile.
- [x] Grille tarifaire alignée (2026-12-23) : site vitrine essentiel 150 000 – 250 000 FCFA (base estimateur 150 000), site pro/refonte 350 000 – 900 000 (base 350 000), boutique 600 000 – 1 800 000 (base 600 000), application métier 900 000 – 3 000 000 (base 900 000), maintenance 30 000 – 75 000/mois (option 30 000) ; fourchette estimateur `rangeMin = total` et test de cohérence `PRICING_PLANS` ↔ estimateur ; FAQ services mise à jour.
- [x] Études de cas : route `/:lang/projects/:slug` (`src/data/caseStudies.js`, `src/components/Projects/ProjectCaseStudy.jsx`), fallback générique pour les projets sans contenu curaté, liens depuis Projets et la recherche, sitemap dynamique.
- [x] Panier multi-produits : `CartContext` + `localStorage` (`pf-cart`), page `/:lang/panier`, boutons « Ajouter au panier » sur les cartes et fiches produit, `POST /api/checkout/cart` (re-tarification serveur, coupon, consentement), livraison multi-produits (`resolveSessionCatalogItem`), facture multi-lignes, `productType: 'cart'` dans `shop_orders`, vidage du panier après paiement confirmé.
- [x] Tiroir panier latéral animé : `CartDrawer.jsx` (framer-motion, glissement ressort, apparition en cascade, backdrop flouté, fermeture Échap/clic extérieur, focus piégé, `prefers-reduced-motion`), ouvert par `CartButton`, l'ajout depuis `ProductCard`/`ProductPage` et « Voir le panier » ; CTA vers `/panier?checkout=1` qui ouvre directement la modale de paiement.
- [x] Thème clair/sombre : `data-theme` sur `<html>`, `ThemeContext` + persistance `pf-theme`, script anti-flash dans `index.html`, toggle header desktop/mobile, overrides CSS sombres en fin de `src/portfolio.css`.
- [x] Tests : thème, panier (utils + tiroir), estimateur/cohérence tarifs, études de cas, catalogue panier, checkout panier, commandes, facture panier, routes, SEO/sitemap. Validation : `npm test` (38 fichiers / 230 tests), `npm run lint`, `npm run build`.
- [ ] **En attente (2027)** : merge `feature/accueil-novu` / `version-1.0.3` → `main` et redéploiement Vercel reportés à 2027 pour garder le nouveau look caché (décision utilisateur du 2026-12-28) ; ne pas merger avant demande explicite.

## Backlog fonctionnalités

- [ ] Export CSV/JSON étendu (commandes, avis, statistiques analytics) — l'export CSV des abonnés newsletter est disponible.
- [ ] Centre d'actions enrichi : relances panier abandonné, avis en attente, demandes RGPD avec délais.
- [ ] Cache court des statistiques (ex. 60 s) pour alléger Supabase.
- [ ] Analytics avancés : pages d'entrée/sortie, entonnoir boutique (produit → checkout → paiement), objectifs de conversion, comparaison superposée.
- [ ] Newsletter : planification d'envois, statistiques d'ouverture si le fournisseur le permet.
- [ ] Boutique : relances automatiques et limites d'utilisation des codes promo.
- [ ] Tests E2E Playwright (login admin, achat test) et audit accessibilité automatisé.

## Repères techniques

- Analytics : géoloc serveur via headers Vercel ; rétention `ANALYTICS_RETENTION_DAYS` (730 par défaut) purgée par le cron quotidien.
- Allowlist settings : tenir synchronisés `api/_publicSettings.js` et la policy `settings_public_read` dans `supabase/security_hardening.sql`.
- Blocage IP : `isIpBlocked` dans `api/admin/_login.js` + contrôle routeur `api/index.js` pour la surface admin.
- Rate limits admin : `api/_adminAuth.js` (écritures), `api/admin/emails/_index.js` (tests), `api/admin/uploads/image/_index.js`.
- Throttles distribués : `throttleOnce` / `incrementCounter` (`api/_rateLimit.js`) via Upstash REST ; utilisés par `api/_securityLog.js` (journal, alertes, pics, digest).
- 2FA : `adminTwoFactorRequired()` (`api/_adminAuth.js`) active le mode strict par défaut en production ; surcharge `ADMIN_REQUIRE_2FA=false`.
- Newsletter : tokens `<ms>.<nonce>.<sig>`, confirmation 7 j, désinscription 365 j (`api/_newsletter.js`) ; UI admin `/admin/newsletter`.
- Contact : `api/contact/_index.js` + `api/_contact.js` ; notification e-mail (`buildContactNotificationEmail`) + Telegram (`sendTelegramMessage`) ; variables optionnelles `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`.
- Recherche / OG : `api/_search.js`, `api/og/_index.js` ; assets OG dans `api/_ogAssets/` inclus via `vercel.json` (`includeFiles`) ; page `/news` et flux `/rss.xml` supprimés le 2026-12-30.
- CI : `.github/workflows/ci.yml` (lint/test/build + `npm audit --omit=dev --audit-level=high`), `.github/workflows/codeql.yml`, `.github/dependabot.yml`.
- Variables d'environnement attendues en production : Supabase, SebPay + webhook secret, Maileroo, Telegram, WebAuthn, `PRIVACY_HASH_SECRET`, `ACCESS_LINK_SECRET`, `CRON_SECRET`, `ADMIN_REQUIRE_2FA`, Upstash (rate limiting distribué), `SITE_URL` ; optionnelles `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`.
