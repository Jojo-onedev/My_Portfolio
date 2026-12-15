import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowRight,
  faCartShopping,
  faCheck,
  faGlobe,
  faLayerGroup,
  faMagnifyingGlass,
} from '@fortawesome/free-solid-svg-icons';
import ParticleWord from '../ParticleWord/ParticleWord';
import SEO from '../SEO/SEO';
import { isSupportedLang, localizePath } from '../../utils/i18nRouting';
import { SERVICES } from '../../data/services';

const SERVICE_ICONS = {
  browser: faGlobe,
  layers: faLayerGroup,
  cart: faCartShopping,
  search: faMagnifyingGlass,
};

const ServicesPage = () => {
  const { i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang)
    ? routeLang
    : i18n.language?.startsWith('en')
      ? 'en'
      : 'fr';
  const isEnglish = lang === 'en';

  const labels = {
    eyebrow: isEnglish ? 'Services' : 'Services',
    title: isEnglish ? 'Build the right digital tool' : 'Construire le bon outil numérique',
    intro: isEnglish
      ? 'Websites, business applications, online stores and technical SEO. Clear scope, honest timelines and a maintainable result — for SMEs, organisations and independent professionals in Burkina Faso and abroad.'
      : "Sites web, applications métier, boutiques en ligne et SEO technique. Un périmètre clair, des délais honnêtes et un résultat maintenable — pour les PME, organisations et indépendants au Burkina Faso et à l'international.",
    quote: isEnglish ? 'Request a quote' : 'Demander un devis',
    pricing: isEnglish ? 'See pricing' : 'Voir les tarifs',
    what: isEnglish ? 'What I can build for you' : 'Ce que je peux construire pour vous',
    detail: isEnglish ? 'View service' : 'Voir le service',
    whyTitle: isEnglish ? 'How I work' : 'Ma façon de travailler',
    why: isEnglish
      ? [
          {
            title: 'Clear scope first',
            text: 'We agree on the problem, the pages and the features before writing code. No surprise invoices.',
          },
          {
            title: 'Fast by default',
            text: 'Lightweight pages, measured performance and mobile-first layouts, not heavy templates.',
          },
          {
            title: 'You stay in control',
            text: 'Documentation, admin access where useful and a codebase you can keep evolving.',
          },
        ]
      : [
          {
            title: 'Un périmètre clair',
            text: 'Nous validons le problème, les pages et les fonctionnalités avant de coder. Pas de facture surprise.',
          },
          {
            title: 'Rapide par défaut',
            text: 'Des pages légères, des performances mesurées et une approche mobile-first, pas de template lourd.',
          },
          {
            title: 'Vous gardez la main',
            text: 'Documentation, accès administrateur quand c’est utile et un code que vous pouvez faire évoluer.',
          },
        ],
    processTitle: isEnglish ? 'A simple process' : 'Un processus simple',
    process: isEnglish
      ? [
          { title: 'Discovery', text: 'Goals, audience, content and constraints.' },
          { title: 'Design', text: 'Structure, wireframes and visual direction.' },
          { title: 'Build', text: 'Development, SEO, tests and reviews.' },
          { title: 'Launch', text: 'Deployment, measurement and handover.' },
        ]
      : [
          { title: 'Cadrage', text: 'Objectifs, public, contenus et contraintes.' },
          { title: 'Conception', text: 'Structure, wireframes et direction visuelle.' },
          { title: 'Développement', text: 'Intégration, SEO, tests et validations.' },
          { title: 'Mise en ligne', text: 'Déploiement, mesure et prise en main.' },
        ],
    ctaTitle: isEnglish ? 'Not sure which service fits?' : 'Vous hésitez entre plusieurs services ?',
    ctaText: isEnglish
      ? 'Describe your project in two lines. I will tell you what is useful, what can wait, and give you a clear range.'
      : 'Décrivez votre projet en deux lignes. Je vous dirai ce qui est utile, ce qui peut attendre, et vous donnerai une fourchette claire.',
    ctaButton: isEnglish ? 'Talk about your project' : 'Parler de votre projet',
  };

  return (
    <>
      <SEO
        keywords={
          isEnglish
            ? 'web development Burkina Faso, business application, online store, technical SEO'
            : 'création site web Burkina Faso, application métier, boutique en ligne, SEO technique'
        }
      />

      <section className="portfolio-about py-20">
        <div className="portfolio-container">
          <div className="portfolio-section-intro mx-auto max-w-3xl text-center">
            <ParticleWord word={labels.eyebrow.toUpperCase()} className="portfolio-section-word mx-auto" />
            <h1 className="text-4xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-5xl">
              {labels.title}
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              {labels.intro}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                to={localizePath('/#contact', lang)}
                className="rounded-full px-6 py-3 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
              >
                {labels.quote}
              </Link>
              <Link
                to={localizePath('/tarifs', lang)}
                className="rounded-full border px-6 py-3 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                style={{ borderColor: 'var(--pf-line)', color: 'var(--pf-text)' }}
              >
                {labels.pricing}
              </Link>
            </div>
          </div>

          <h2 className="mt-20 text-center text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-3xl">
            {labels.what}
          </h2>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {SERVICES.map((service) => {
              const copy = service[lang] || service.fr;
              return (
                <article
                  key={service.slug}
                  className="group relative flex flex-col overflow-hidden rounded-[28px] border p-8 transition-transform duration-300 hover:-translate-y-1"
                  style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div
                      className="flex h-14 w-14 items-center justify-center rounded-[20px]"
                      style={{ background: 'var(--pf-accent-soft)', color: 'var(--pf-red)' }}
                    >
                      <FontAwesomeIcon icon={SERVICE_ICONS[service.icon] || faGlobe} className="text-xl" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-bold tracking-[0.3em] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      {service.number}
                    </span>
                  </div>

                  <h3 className="mt-6 text-2xl font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                    {copy.title}
                  </h3>
                  <p className="mt-2 text-sm font-bold [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
                    {copy.tagline}
                  </p>
                  <p className="mt-4 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                    {copy.description}
                  </p>

                  <ul className="mt-5 space-y-2">
                    {copy.deliverables.slice(0, 3).map((item) => (
                      <li
                        key={item}
                        className="flex gap-3 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                      >
                        <FontAwesomeIcon
                          icon={faCheck}
                          className="mt-1 shrink-0 text-xs"
                          style={{ color: 'var(--pf-red)' }}
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <Link
                    to={localizePath(`/services/${service.slug}`, lang)}
                    className="mt-6 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-red)]"
                  >
                    {labels.detail}
                    <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                  </Link>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-t py-20" style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}>
        <div className="portfolio-container">
          <h2 className="text-center text-3xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-4xl">
            {labels.whyTitle}
          </h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {labels.why.map((item, index) => (
              <div
                key={item.title}
                className="rounded-[28px] border p-7"
                style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-ink)' }}
              >
                <span className="text-xs font-bold tracking-[0.3em] [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="mt-4 text-lg font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="portfolio-container">
          <h2 className="text-center text-3xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-4xl">
            {labels.processTitle}
          </h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-4">
            {labels.process.map((step, index) => (
              <li
                key={step.title}
                className="rounded-[28px] border p-6"
                style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
              >
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold [font-family:var(--pf-font-body)]"
                  style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
                >
                  {index + 1}
                </span>
                <h3 className="mt-4 text-base font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                  {step.text}
                </p>
              </li>
            ))}
          </ol>

          <div
            className="mt-14 rounded-[32px] border p-8 text-center md:p-12"
            style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
          >
            <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-3xl">
              {labels.ctaTitle}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              {labels.ctaText}
            </p>
            <Link
              to={localizePath('/#contact', lang)}
              className="mt-6 inline-block rounded-full px-7 py-3 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
              style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
            >
              {labels.ctaButton}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
};

export default ServicesPage;
