# 🚀 Jonathan Bationo - Professional Portfolio

A modern, highly performant, and fully responsive personal portfolio built to showcase my projects, skills, and professional journey. The application features a custom-built secure administration dashboard to manage content dynamically without touching the codebase.

## ✨ Key Features

- **⚡ Blazing Fast Performance:** Code-splitting with React Lazy, optimized assets, and edge-first architecture (score of 100/100 on Lighthouse).
- **🎨 Premium UI/UX:** Built with Tailwind CSS, utilizing Glassmorphism design, GSAP scroll animations, and Framer Motion page transitions.
- **🌍 Internationalization (i18n):** Native support for English and French languages.
- **☀️ Permanent Light Theme:** A single, consistent light design system (no dark mode) for a clean, readable experience.
- **📊 Custom Analytics Engine:** Integrated real-time dashboard capturing unique visitors, geolocations, page views, and traffic sources via Turso Database.
- **🛡️ Secure Admin Panel:** Protected routes to manage projects, testimonials, and SEO settings securely.
- **🛒 Shop & Courses:** A public shop (`/:lang/boutique`) with course pages, managed from the admin panel, and hosted checkout payments via SebPay.
- **📈 Advanced SEO:** Dynamic meta tags, auto-generated sitemap, and structured JSON-LD data.

## 🛠️ Technology Stack

**Frontend:**
- [React.js](https://reactjs.org/) (Vite)
- [Tailwind CSS](https://tailwindcss.com/)
- [Framer Motion](https://www.framer.com/motion/) & [GSAP](https://greensock.com/gsap/) for advanced animations
- [React Router DOM](https://reactrouter.com/) for SPA routing
- [React i18next](https://react.i18next.com/) for translations

**Backend & Database:**
- [Turso (LibSQL)](https://turso.tech/) for edge SQLite database
- [Maileroo](https://maileroo.com/) for transactional emails (course access)

**Hosting & Integration:**
- Deployed on [Vercel](https://vercel.com).
- Vercel Analytics + Speed Insights.

## 🚀 Getting Started

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed on your machine.

```bash
npm install
npm run dev      # développement (API Vercel émulée localement)
npm run build    # build de production
npm run seo      # régénère index.html, robots.txt, llms.txt et llms-full.txt
```

## 🔎 SEO, AEO et GEO

Le site est une SPA, mais les moteurs de recherche, les réseaux sociaux et les crawlers d'IA reçoivent du HTML enrichi **sans exécuter JavaScript** :

- `middleware.js` (Vercel Edge) injecte pour chaque route publique le `<title>`, la description, le canonical, les alternates `hreflang`, les balises Open Graph/Twitter et le JSON-LD correspondants.
- `index.html` contient un head de secours complet (page d'accueil, JSON-LD, liens, `<noscript>` lisible) généré par `npm run seo`.
- `src/seo/siteConfig.js` est la source unique des informations de l'entreprise, des services et de la FAQ ; `src/seo/meta.js` produit les métadonnées, le JSON-LD et le sitemap.
- `GET /sitemap.xml` est servi dynamiquement par `api/sitemap.js` (pages FR/EN + formations publiées, avec `hreflang`).
- `public/robots.txt` autorise explicitement les crawlers d'IA, exclut `/admin`, `/api` et `/boutique/succes`.
- `public/llms.txt` et `public/llms-full.txt` fournissent un résumé factuel du profil, des services et des pages aux moteurs de réponse.

Après une modification des services, de la FAQ ou des informations de contact, mettez à jour `src/seo/siteConfig.js`, puis lancez `npm run seo`.

## 🛒 Boutique & paiements SebPay

Les formations sont gérées depuis **Admin → Boutique** (`/admin/shop`) et stockées dans la table Supabase `settings` (clé `shop_products`). La page publique est disponible sur `/:lang/boutique` et chaque formation possède sa page `/:lang/boutique/:slug`.

Le paiement utilise le **Hosted Checkout** de SebPay :

1. `POST /api/checkout/sebpay` crée une session côté serveur et renvoie `checkoutUrl`.
2. Le client est redirigé vers la page SebPay (Mobile Money / carte).
3. Au retour, `/api/checkout/verify` relit la session : la commande n'est confirmée que si `transaction_status === "approved"`.

Variables d'environnement à définir (localement dans `.env`, et sur Vercel) :

```bash
SEBPAY_PUBLIC_KEY=pk_live_...
SEBPAY_SECRET_KEY=sk_live_...
SITE_URL=https://bationojonathan.me   # facultatif
```

Si SebPay n'est pas configuré, un lien de paiement de secours (`paymentLink`) renseigné sur la formation est utilisé. Sinon, la page affiche que le paiement est momentanément indisponible.

### Accès à la formation après paiement

Chaque formation possède un champ **« Lien d'accès à la formation (privé) »** dans l'admin (Google Drive, Notion, espace membre…). Ce lien :

- n'est **jamais** renvoyé par l'API publique de la boutique ;
- n'est jamais exposé par `/api/settings` (`shop_*` filtré) ;
- n'est révélé par `/api/checkout/verify` que si SebPay confirme `transaction_status === "approved"`.

L'e-mail d'accès contient un **lien signé propre à chaque acheteur** (`/api/access?token=…`) au lieu du lien brut. Le token est un HMAC-SHA256 qui embarque la session de paiement, la formation et l'e-mail de l'acheteur. Le serveur vérifie la signature, l'expiration et la révocation avant de rediriger vers le lien stocké en base — la destination n'est jamais fournie par le client (pas d'open redirect).

```bash
ACCESS_LINK_SECRET=...        # secret HMAC (voir .env.example)
ACCESS_LINK_TTL_DAYS=365      # durée de validité du lien
```

Depuis **Admin → Boutique**, le bouton **Révoquer** d'une commande invalide immédiatement le lien déjà envoyé (le bouton **Rétablir** le réactive).

Si aucun lien n'est renseigné, la page indique que l'accès sera envoyé manuellement par e-mail ou WhatsApp.

### Envoi automatique des accès par e-mail (Maileroo)

L'e-mail de l'acheteur est demandé **avant** le paiement, puis conservé dans les métadonnées de la session SebPay. Après confirmation du paiement, la page de succès appelle `POST /api/checkout/deliver` : le serveur relit la session chez SebPay et envoie l'accès via l'API Maileroo (`https://smtp.maileroo.com/api/v2/emails`).

Variables d'environnement (serveur uniquement, jamais exposées au navigateur) :

```bash
MAILEROO_API_KEY=...
MAILEROO_FROM_EMAIL=contact@bationojonathan.me
MAILEROO_FROM_NAME=Jonathan Bationo
MAILEROO_REPLY_TO=contact@bationojonathan.me   # facultatif
```

- Créez une **Sending Key** dans Maileroo (Account → Sending Keys).
- `MAILEROO_FROM_EMAIL` doit être une **adresse complète** (ex. `no-reply@mondomaine.com`), jamais un simple domaine : Maileroo refuse l'envoi avec `invalid email address in the 'from' field`.
- Vérifiez le domaine expéditeur (enregistrements DNS) ou l'adresse expéditrice avant le premier envoi.
- Le plan gratuit Maileroo inclut environ 3 000 e-mails par mois.

L'e-mail contient le titre de la formation, le montant, la référence et le bouton **« Accéder à la formation »**. En cas d'échec, la page de succès conserve ce bouton et propose **« Renvoyer l'e-mail »**. L'anti-doublon est assuré côté client (`localStorage`) et côté serveur (`shop_orders`, persistant).

### Suivi des paiements et renvoi manuel (admin)

Chaque paiement est enregistré dans Supabase (`settings` → clé `shop_orders`) avec l'acheteur, la formation, le montant, le statut du paiement et le statut de l'e-mail (`sent`, `failed`, `pending`).

Dans **Admin → Boutique**, le bloc **« Paiements & envois d'accès »** liste les commandes :

- **Actualiser les paiements** interroge SebPay pour les commandes encore en attente ou en échec.
- **Renvoyer** réexpédie l'accès à l'acheteur (utile quand un paiement est confirmé mais que l'e-mail a échoué).
- Le formulaire **« Renvoyer un accès »** accepte un `checkout_session_id` SebPay pour les anciens paiements qui n'ont pas encore été enregistrés, avec un e-mail de remplacement facultatif.

Le renvoi manuel (page succès ou admin) est limité à **1 fois toutes les 5 minutes** par commande.

### Webhook SebPay (livraison garantie)

À la création de chaque session, le serveur envoie `callback_url = <SITE_URL>/api/checkout/webhook`. SebPay appelle cette route dès que le paiement atteint un statut final, même si l'acheteur a fermé son navigateur.

```bash
SITE_URL=https://bationojonathan.me
SEBPAY_WEBHOOK_SECRET=whsec_...
```

- Générez le **Webhook signing secret** dans le dashboard SebPay (page API) et renseignez `SEBPAY_WEBHOOK_SECRET`.
- Le serveur vérifie la signature `X-SebPay-Webhook-Signature` (HMAC-SHA256 de `<timestamp>.<body brut>`, fenêtre de 5 minutes) avant tout traitement.
- Le webhook **revalide toujours** la session via `GET /checkout/sessions/{id}` avant d'envoyer l'accès.
- Il répond `2xx` en cas de succès ; en cas d'échec temporaire (SebPay/Maileroo), il répond `5xx` pour déclencher les retries SebPay (3 tentatives).
- En local (`http://`), `callback_url` n'est pas envoyé : seul le retour de la page succès déclenche l'envoi.

### Relance automatique (plan Vercel Hobby, sans Pro)

Le cron Vercel Hobby ne peut s'exécuter qu'une fois par jour. Pour conserver une relance toutes les 15 minutes sur un plan gratuit, le dépôt inclut un workflow **GitHub Actions** : `.github/workflows/cron-retry-deliveries.yml`.

- il appelle `POST /api/cron/retry-deliveries` avec `Authorization: Bearer $CRON_SECRET` ;
- `vercel.json` garde un cron **quotidien de secours** (`0 4 * * *`), autorisé sur Hobby ;
- dans GitHub → **Settings → Secrets and variables → Actions**, ajoutez le secret `CRON_SECRET` (le même que sur Vercel) et, si besoin, la variable `SITE_URL` (`https://votre-domaine`) ;
- le bouton **Relancer les livraisons** du panneau admin (`POST /api/admin/shop/retry-deliveries`) déclenche la même maintenance à la demande.

La maintenance :

- revérifie chez SebPay les commandes restées `pending` depuis plus de 10 minutes ;
- renvoie l'accès des commandes `approved` dont l'e-mail est `failed`, `pending` ou `sending` (5 tentatives maximum) ;
- envoie une relance panier abandonné (commande `pending` depuis plus d'1 heure, une seule fois) ;
- envoie un rappel **J+2** aux acheteurs dont le paiement est confirmé, l'accès livré, mais qui n'ont jamais ouvert leur lien (tracking dans `api/access`) ;
- est protégée par `Authorization: Bearer $CRON_SECRET` (obligatoire en production).

### Alertes admin

Après **2 échecs d'envoi**, une alerte est envoyée :

- par e-mail à `ADMIN_ALERT_EMAIL` (via Maileroo) ;
- et/ou via `ADMIN_ALERT_WEBHOOK_URL` (Slack, Discord, WhatsApp CallMeBot…), canal indépendant de Maileroo.

L'alerte n'est marquée comme envoyée dans la commande que si au moins un canal a réussi.

### Sécurité et conformité

**Limitation de débit (rate limiting)**

Les endpoints sensibles sont protégés par un limiteur partagé (`api/_rateLimit.js`), via **Upstash Redis** en production et un fallback mémoire en local :

| Endpoint | Limite |
| --- | --- |
| `POST /api/checkout/sebpay` | 15 requêtes / 10 min / IP |
| `POST /api/checkout/deliver` | 20 requêtes / 10 min / IP |
| `GET /api/checkout/verify` | 30 requêtes / 10 min / IP |
| `GET /api/access` | 30 requêtes / 10 min / IP |
| `POST /api/admin/login` | 10 / 10 min / IP et 5 / 10 min / e-mail |
| `POST /api/admin/login/verify` | 20 / 10 min / IP |
| `POST /api/admin/login/resend` | 4 / 10 min / IP |
| `POST /api/admin/login/passkey` | 30 / 10 min / IP |
| `POST /api/privacy/request` | 5 / 10 min / IP |
| `GET/POST /api/admin/security` | 120 / min / IP |
| `GET/POST /api/admin/security/two-factor` | 30 / min / IP |
| `GET/POST /api/admin/security/passkeys` | 30 / min / IP |
| `GET/DELETE /api/admin/security/sessions` | 60 / min / IP |
| `GET/POST /api/admin/privacy` | 60 / min / IP |
| `GET /api/admin/session` | 60 requêtes / min / IP |

```bash
UPSTASH_REDIS_REST_URL=https://...upstash.io
UPSTASH_REDIS_REST_TOKEN=...
```

Sans Upstash, la limite ne protège qu'une seule instance serverless (suffisant en local, insuffisant en production).

**Webhooks et doublons**

Le webhook SebPay vérifie la signature HMAC avant tout traitement, revalide la session via l'API, et ignore les événements déjà traités (`event_id` stocké dans `shop_webhook_events`).

**Supabase / RLS**

La clé publique (anon/publishable) est présente dans le bundle : tout ce que le rôle `anon` peut lire est public. Les commandes (`shop_orders`, e-mails des acheteurs), les liens d'accès privés (`shop_products`) et les révocations sont stockés dans `public.settings`. La politique `settings_public_read` est donc restreinte aux clés **hors `shop_*`, `security_*` et `admin_*`** et les écritures sont réservées au service role.

> Exécutez `supabase/security_hardening.sql` dans le SQL Editor Supabase (idempotent). Les routes API utilisent `SUPABASE_SERVICE_ROLE_KEY`, jamais la clé publique, et cette clé de service n'est jamais exposée au navigateur.

**Tableau de bord admin (`/admin/dashboard`)**

Le tableau de bord affiche l'audience publique (visites, visiteurs uniques, pages vues, pays, villes, sources de trafic, appareils, navigateurs et systèmes d'exploitation) sur 7, 30 ou 90 jours, avec comparaison à la période précédente, ainsi que l'activité boutique (chiffre d'affaires, commandes payées, panier moyen, conversion) et un centre d'actions (livraisons, avis, RGPD, sécurité). Les visites des routes `/admin/*` ne sont plus enregistrées et sont exclues des statistiques ; les chemins `/fr/...` et `/en/...` sont regroupés par page.

> Optionnel mais recommandé : exécutez `supabase/dashboard_analytics.sql` dans le SQL Editor Supabase pour des agrégats illimités en une requête. Sans ce script, l'API bascule automatiquement sur une lecture paginée fiable jusqu'à 50 000 visites.

**Journal de sécurité et double authentification (admin)**

La connexion admin passe désormais par `POST /api/admin/login` (serveur), plus directement par le navigateur. Cela permet de journaliser les échecs, appliquer le rate limiting et déclencher un second facteur. L'onglet **Admin → Sécurité** (`/admin/security`) affiche :

- les cartes 24 h (événements, échecs, blocages, IP uniques) ;
- le journal filtrable : date, type, résultat, e-mail masqué, IP, pays/ville, route, raison, navigateur ;
- la liste des blocages actifs et un formulaire pour bloquer/débloquer une IP ;
- l'export CSV ;
- la configuration 2FA (TOTP, code e-mail, codes de secours) et les passkeys WebAuthn ;
- la liste des sessions admin actives avec révocation individuelle ;
- le statut des canaux d'alerte (e-mail et Telegram) ;
- les demandes RGPD des acheteurs (export / suppression) reçues depuis la page de confidentialité.

Les événements sont stockés dans `settings` sous `security_evt_*` (une ligne par événement, pas de tableau JSON partagé), les blocages sous `security_block_*`, et les challenges de connexion sous `security_challenge_*` (chiffrés AES-256-GCM, supprimés après validation ou expiration). La rétention est de 90 jours par défaut (`SECURITY_LOG_RETENTION_DAYS`) et la purge est déclenchée par le tableau de bord et le cron de livraison.

**Double authentification.** Trois modes sont disponibles, activables depuis l'onglet Sécurité :

- **TOTP** (recommandé) : application d'authentification (Google Authenticator, Authy, 1Password…), secret affiché une seule fois, codes de secours générés à l'activation ;
- **code par e-mail** : code à 6 chiffres envoyé via Maileroo, valable 10 minutes, renvoi possible ;
- **passkey WebAuthn** : empreinte, reconnaissance faciale, code de l'appareil ou clé de sécurité. Enregistrable dans l'onglet Sécurité, elle sert de second facteur après le mot de passe (ou de facteur obligatoire si aucune autre 2FA n'est configurée). Les passkeys sont stockées chiffrées dans `settings.admin_passkeys` (`admin_*`, jamais exposé par `/api/settings`).

Après le mot de passe, le serveur crée un challenge de 10 minutes contenant la session Supabase **chiffrée** ; la session n'est renvoyée au navigateur qu'après validation du code ou de la passkey. Les codes de secours (`XXXXX-XXXXX`) fonctionnent une seule fois. En l'absence de 2FA active (et sans passkey), la connexion reste possible mais l'activation est fortement recommandée.

**Sessions actives.** `GET /api/admin/security/sessions` liste les sessions admises côté serveur (méthode, IP approximative, navigateur, expiration) sans exposer l'identifiant Supabase brut. `DELETE /api/admin/security/sessions?id=…` révoque une session précise ; l'action est journalisée.

Chaque session validée est aussi enregistrée côté serveur (`security_session_*`) et l'API admin refuse tout jeton Supabase qui n'a pas suivi ce flux. Concrètement, connaître le mot de passe ne suffit pas : appeler `supabase.auth.signInWithPassword` directement depuis le navigateur donne un jeton qui sera rejeté (403 `session_not_verified`), même si la 2FA n'est pas encore activée.

Variables d'environnement à ajouter dans Vercel et en local :

```bash
# Chiffre les secrets 2FA et signe les challenges de connexion
# node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
ADMIN_SECURITY_SECRET=
ADMIN_2FA_ISSUER=J.ADMIN
SECURITY_LOG_RETENTION_DAYS=90
# Durée de validité d'une session admin validée (défaut : 168 h)
ADMIN_SESSION_TTL_HOURS=168
# Mode strict : tant qu'aucune 2FA n'est active, la session ne peut atteindre
# que les routes d'activation (/api/admin/security/two-factor ou passkey).
ADMIN_REQUIRE_2FA=false
# WebAuthn : domaine et origine autorisés pour les passkeys. En production,
# définissez-les explicitement (sinon SITE_URL est utilisé).
WEBAUTHN_RP_ID=bationojonathan.me
WEBAUTHN_ORIGIN=https://bationojonathan.me
WEBAUTHN_RP_NAME=Portfolio Jonathan Bationo
```

Sans `ADMIN_SECURITY_SECRET`, le serveur retombe sur `ACCESS_LINK_SECRET` / `SEBPAY_WEBHOOK_SECRET` / `SUPABASE_SERVICE_ROLE_KEY`. Définissez-le explicitement en production. Si `ADMIN_ALERT_EMAIL` est renseigné, les tentatives de connexion non autorisées (mot de passe refusé, compte non admin, IP bloquée, second facteur invalide/verrouillé) et les blocages automatiques déclenchent une alerte e-mail (anti-spam : 15 minutes par IP/type). Les mêmes événements sont envoyés sur Telegram si `TELEGRAM_BOT_TOKEN` et `TELEGRAM_CHAT_ID` sont définis (throttle indépendant de 15 minutes par canal). Une connexion réussie n’envoie pas d’alerte.

Avec `ADMIN_REQUIRE_2FA=true`, un administrateur qui n'a pas encore activé la 2FA est redirigé vers **Admin → Sécurité** et ne peut plus utiliser le reste de l'interface tant qu'il n'a pas configuré TOTP, le code e-mail ou une passkey. La désactivation de la 2FA est alors refusée.

**Demandes RGPD des acheteurs.** La page `/:lang/confidentialite` contient le formulaire « Exercer vos droits » (`#mes-droits`). Il envoie `POST /api/privacy/request` (limité à 5 demandes / 10 min / IP) avec le type (`export` ou `deletion`), l'e-mail d'achat, une référence de commande facultative et un message. Les demandes sont stockées dans `settings.shop_privacy_requests` (clé privée `shop_*`). Dans **Admin → Sécurité**, l'admin :

- génère l'export JSON des données de l'acheteur (commandes, newsletter, avis) et le transmet après vérification ;
- exécute la suppression : les commandes sont anonymisées (nom, e-mail, notes et journaux de livraison effacés, montants conservés pour la comptabilité), l'abonnement newsletter est supprimé et les avis liés sont retirés ;
- peut refuser la demande avec un motif.

Une fois traitée ou refusée, la demande est pseudonymisée (e-mail remplacé par une empreinte HMAC) et conservée comme preuve de traitement.

**Version des CGV.** `TERMS_VERSION` dans `src/data/legal.js` identifie la version en vigueur. Chaque commande enregistre `termsVersion` et `termsAcceptedAt` au moment du paiement (métadonnées SebPay, webhook et commande admin/CSV). La page CGV affiche la version courante ; une modification ultérieure des CGV ne réécrit jamais l'acceptation passée.

**Cookies et mesure d'audience.** Le bandeau de consentement (`src/components/Consent/ConsentBanner.jsx`) bloque tout outil non essentiel (mesure d'audience interne, Vercel Analytics, Speed Insights, Google Analytics) jusqu'à un accord explicite stocké dans `localStorage` (`pf_cookie_consent`). Le bouton « Cookies » du pied de page permet de modifier le choix ; en cas de refus, les cookies de mesure d'audience sont supprimés.

**Pages légales et consentement**

- `/:lang/cgv` — conditions générales de vente
- `/:lang/mentions-legales` — mentions légales
- `/:lang/confidentialite` — politique de confidentialité

Les liens sont ajoutés au pied de page. Avant paiement, l'acheteur doit cocher une case acceptant les CGV et la politique de confidentialité ; le serveur refuse la création de session sans `consent: true` et horodate l'acceptation dans les métadonnées SebPay (`terms_accepted_at`, `terms_version`).

Le contenu éditable se trouve dans `src/data/legal.js`. Mettez à jour les coordonnées de l'éditeur (nom, adresse, e-mail, téléphone) si nécessaire.

**Montants minimums :**
- SebPay accepte une session à partir de **100 XOF**.
- Mais les opérateurs Mobile Money ont leur propre minimum : **Orange Money Burkina Faso refuse les paiements « Biens et services » en dessous de 500 FCFA**. La boutique bloque donc les prix inférieurs à **500 FCFA (XOF)** pour éviter un `PAYMENT_DECLINED` sur la page SebPay.
- Pour Orange BF, l'acheteur doit composer `*144*4*6*<montant>#` (le montant exact de la commande) pour obtenir l'OTP, puis le saisir sur la page SebPay.

## 🧑‍💻 Author

**Jonathan Bationo**
- 🌐 Website: [bationojonathan.me](https://bationojonathan.me)
- 💼 LinkedIn: [Jonathan Bationo](https://www.linkedin.com/in/jonathan-bationo-7908b3348)
- 🐙 GitHub: [@Jojo-onedev](https://github.com/Jojo-onedev)
