import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faArrowRight,
  faCheck,
  faCircleCheck,
} from '@fortawesome/free-solid-svg-icons';
import ParticleWord from '../ParticleWord/ParticleWord';
import SEO from '../SEO/SEO';
import NotFound from '../NotFound/NotFound';
import { isSupportedLang, localizePath } from '../../utils/i18nRouting';
import { getService, SERVICES } from '../../data/services';

const ServicePage = () => {
  const { i18n } = useTranslation();
  const { lang: routeLang, slug } = useParams();
  const lang = isSupportedLang(routeLang)
    ? routeLang
    : i18n.language?.startsWith('en')
      ? 'en'
      : 'fr';
  const isEnglish = lang === 'en';
  const service = getService(slug);

  if (!service) return <NotFound />;

  const copy = service[lang] || service.fr;
  const others = SERVICES.filter((item) => item.slug !== service.slug);
  const labels = {
    allServices: isEnglish ? 'All services' : 'Tous les services',
    forWho: isEnglish ? 'Who it is for' : 'Pour qui ?',
    included: isEnglish ? 'What is included' : 'Ce qui est inclus',
    outcomes: isEnglish ? 'What you get' : 'Ce que vous obtenez',
    process: isEnglish ? 'How it works' : 'Comment ça se passe',
    faq: isEnglish ? 'Frequently asked questions' : 'Questions fréquentes',
    quote: isEnglish ? 'Request a quote' : 'Demander un devis',
    pricing: isEnglish ? 'See pricing' : 'Voir les tarifs',
    otherServices: isEnglish ? 'Other services' : 'Autres services',
    service: isEnglish ? 'Service' : 'Service',
    ctaTitle: isEnglish ? 'Let’s talk about your project' : 'Parlons de votre projet',
    ctaText: isEnglish
      ? 'Two lines about your context is enough to start. I will reply with useful questions and a clear next step.'
      : 'Deux lignes sur votre contexte suffisent pour démarrer. Je réponds avec les bonnes questions et une prochaine étape claire.',
  };

  return (
    <>
      <SEO
        title={copy.title}
        description={copy.tagline}
        keywords={`${copy.shortTitle}, ${isEnglish ? 'Burkina Faso, remote, web development' : 'Burkina Faso, à distance, développement web'}`}
      />

      <section className="portfolio-about py-16">
        <div className="portfolio-container">
          <Link
            to={localizePath('/services', lang)}
            className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
          >
            <FontAwesomeIcon icon={faArrowLeft} className="text-xs" aria-hidden="true" />
            {labels.allServices}
          </Link>

          <div className="mt-10 grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
            <div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold tracking-[0.35em] [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
                  {labels.service} {service.number}
                </span>
              </div>
              <ParticleWord word={copy.shortTitle.toUpperCase()} className="portfolio-section-word mt-6" />
              <h1 className="mt-2 text-4xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-5xl">
                {copy.title}
              </h1>
              <p className="mt-4 text-xl font-bold leading-snug [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
                {copy.tagline}
              </p>
              <p className="mt-6 text-base leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {copy.intro}
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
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

            <aside
              className="rounded-[28px] border p-7"
              style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
            >
              <h2 className="text-lg font-black uppercase tracking-tight [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                {labels.forWho}
              </h2>
              <ul className="mt-4 space-y-3">
                {copy.forWho.map((item) => (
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
              <p className="mt-6 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {isEnglish
                  ? 'Based in Réo, Burkina Faso. Available remotely for West Africa, Europe and beyond.'
                  : "Basé à Réo, Burkina Faso. Disponible à distance pour l'Afrique de l'Ouest, l'Europe et au-delà."}
              </p>
            </aside>
          </div>
        </div>
      </section>

      <section className="border-t py-16" style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}>
        <div className="portfolio-container grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-3xl">
              {labels.included}
            </h2>
            <ul className="mt-6 space-y-3">
              {copy.deliverables.map((item) => (
                <li
                  key={item}
                  className="flex gap-3 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                >
                  <FontAwesomeIcon
                    icon={faCircleCheck}
                    className="mt-1 shrink-0 text-sm"
                    style={{ color: 'var(--pf-red)' }}
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-3xl">
              {labels.outcomes}
            </h2>
            <ul className="mt-6 space-y-4">
              {copy.outcomes.map((item) => (
                <li
                  key={item}
                  className="rounded-2xl border p-5 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                  style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-ink)' }}
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="portfolio-container">
          <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-3xl">
            {labels.process}
          </h2>
          <ol className="mt-8 grid gap-5 md:grid-cols-4">
            {copy.process.map((step, index) => (
              <li
                key={step.title}
                className="rounded-[24px] border p-6"
                style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
              >
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold [font-family:var(--pf-font-body)]"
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
        </div>
      </section>

      <section className="border-t py-16" style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}>
        <div className="portfolio-container max-w-3xl">
          <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-3xl">
            {labels.faq}
          </h2>
          <div className="mt-8 space-y-3">
            {copy.faq.map((item) => (
              <details
                key={item.question}
                className="group rounded-2xl border px-5 py-4"
                style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-ink)' }}
              >
                <summary
                  className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold [font-family:var(--pf-font-body)] text-[var(--pf-text)]"
                  style={{ listStyle: 'none' }}
                >
                  <span>{item.question}</span>
                  <span aria-hidden="true" className="text-lg leading-none text-[var(--pf-red)] transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="portfolio-container">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-3xl">
              {labels.otherServices}
            </h2>
            <Link
              to={localizePath('/services', lang)}
              className="text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-red)]"
            >
              {labels.allServices}
            </Link>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {others.map((item) => {
              const otherCopy = item[lang] || item.fr;
              return (
                <Link
                  key={item.slug}
                  to={localizePath(`/services/${item.slug}`, lang)}
                  className="group rounded-[24px] border p-6 transition-transform duration-300 hover:-translate-y-1"
                  style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
                >
                  <span className="text-xs font-bold tracking-[0.3em] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                    {item.number}
                  </span>
                  <h3 className="mt-3 text-lg font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                    {otherCopy.shortTitle}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                    {otherCopy.tagline}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
                    {isEnglish ? 'Discover' : 'Découvrir'}
                    <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                  </span>
                </Link>
              );
            })}
          </div>

          <div
            className="mt-12 rounded-[28px] border p-8 text-center"
            style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
          >
            <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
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
              {labels.quote}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
};

export default ServicePage;
