# Mémoire projet — Portfolio Jonathan Bationo

Ce fichier sert de mémoire persistante entre les sessions. Le tenir à jour quand un lot est terminé ou qu'une décision est prise.

## Règles de collaboration

- Branche de travail : `version-1.0.3` (ne pas changer sans demande).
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

### À faire — sécurité (suite)

- [ ] Vérifier en production que la CSP sans `'unsafe-eval'` ne casse rien (Lottie `404.json` analysé : aucune expression).
- [ ] Réduire `'unsafe-inline'` dans `script-src` (hash/nonce ou déplacement du JSON-LD) — attention au JSON-LD injecté par le middleware SEO.
- [ ] En production, faire passer par Upstash les throttles en mémoire : alertes Telegram (`_securityLog.js`), journal de sécurité, fallback du rate limiter.
- [ ] Activer `ADMIN_REQUIRE_2FA=true` en production ; ré-authentification/confirmation pour actions sensibles ; journaliser les connexions réussies depuis un nouveau pays/appareil (sans alerte Telegram).
- [ ] Ajouter une expiration aux tokens newsletter (confirmation/désinscription).
- [ ] Hygiène GitHub/CI : Dependabot, CodeQL, secret scanning + push protection, protection de branche, `npm audit --omit=dev --audit-level=high`.
- [ ] Vercel : protection des déploiements preview, séparation des variables dev/preview/prod.
- [ ] Sauvegardes Supabase documentées + test de restauration ; procédure de rotation des secrets.
- [ ] Monitoring : alertes sur pics `401/403/429` et rejets de signature webhook ; résumé quotidien du journal de sécurité dans le cron.
- [ ] (Option) `Cross-Origin-Resource-Policy`, resserrer `img-src` si des domaines externes ne servent plus.

## Backlog fonctionnalités

- [ ] Export CSV/JSON des commandes, abonnés, avis et statistiques analytics (sert aussi de sauvegarde).
- [ ] Journal d'audit filtrable avec détail avant/après des modifications sensibles.
- [ ] Centre d'actions enrichi : relances panier abandonné, avis en attente, demandes RGPD avec délais.
- [ ] Cache court des statistiques (ex. 60 s) pour alléger Supabase.
- [ ] Formulaire de contact avec anti-spam (Cloudflare Turnstile).
- [ ] Analytics avancés : pages d'entrée/sortie, entonnoir boutique (produit → checkout → paiement), objectifs de conversion, comparaison superposée.
- [ ] Newsletter : planification d'envois, segmentation par langue, statistiques d'ouverture si le fournisseur le permet.
- [ ] Boutique : codes promo avec limites d'utilisation/expiration, packs, relances automatiques.
- [ ] Images Open Graph dynamiques par projet/article.
- [ ] Tests E2E Playwright (login admin, achat test) et audit accessibilité automatisé.

## Repères techniques

- Analytics : géoloc serveur via headers Vercel ; rétention `ANALYTICS_RETENTION_DAYS` (730 par défaut) purgée par le cron quotidien.
- Allowlist settings : tenir synchronisés `api/_publicSettings.js` et la policy `settings_public_read` dans `supabase/security_hardening.sql`.
- Blocage IP : `isIpBlocked` dans `api/admin/_login.js` + contrôle routeur `api/index.js` pour la surface admin.
- Rate limits admin : `api/_adminAuth.js` (écritures), `api/admin/emails/_index.js` (tests), `api/admin/uploads/image/_index.js`.
- Variables d'environnement attendues en production : Supabase, SebPay + webhook secret, Maileroo, Telegram, WebAuthn, `PRIVACY_HASH_SECRET`, `ACCESS_LINK_SECRET`, `CRON_SECRET`, `ADMIN_REQUIRE_2FA`, Upstash (rate limiting distribué), `SITE_URL`.
