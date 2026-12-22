import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheck, faArrowRight } from '@fortawesome/free-solid-svg-icons';
import ParticleWord from '../ParticleWord/ParticleWord';
import SEO from '../SEO/SEO';
import { isSupportedLang, localizePath } from '../../utils/i18nRouting';
import {
  PRICING_FAQ,
  PRICING_FACTORS,
  PRICING_GROUPS,
  PRICING_NOTES,
  PRICING_PLANS,
} from '../../data/pricing';

const PricingPage = () => {
  const { i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang)
    ? routeLang
    : i18n.language?.startsWith('en')
      ? 'en'
      : 'fr';
  const isEnglish = lang === 'en';
  const faq = PRICING_FAQ[lang] || PRICING_FAQ.fr;
  const factors = PRICING_FACTORS[lang] || PRICING_FACTORS.fr;

  const labels = {
    eyebrow: isEnglish ? 'Pricing' : 'Tarifs',
    title: isEnglish ? 'Clear ranges before we start' : 'Des fourchettes claires avant de démarrer',
    intro: isEnglish
      ? 'Every project is different, but you should not need a call to know whether the budget is realistic. These ranges cover the most common requests. The final quote is free and based on the exact scope.'
      : "Chaque projet est différent, mais vous ne devriez pas avoir besoin d'un appel pour savoir si le budget est réaliste. Ces fourchettes couvrent les demandes les plus courantes. Le devis final est gratuit et basé sur le périmètre exact.",
    quote: isEnglish ? 'Request a free quote' : 'Demander un devis gratuit',
    estimator: isEnglish ? 'Estimate my project' : 'Estimer mon projet',
    services: isEnglish ? 'Explore services' : 'Explorer les services',
    includes: isEnglish ? 'Included' : 'Inclus',
    options: isEnglish ? 'Useful options' : 'Options utiles',
    delay: isEnglish ? 'Typical timeline' : 'Délai indicatif',
    forWho: isEnglish ? 'Best for' : 'Pour qui',
    factorsTitle: isEnglish ? 'What changes the price' : 'Ce qui fait varier le prix',
    faqTitle: isEnglish ? 'Pricing questions' : 'Questions sur les tarifs',
    noteTitle: isEnglish ? 'How quotes work' : 'Comment fonctionnent les devis',
    ctaTitle: isEnglish ? 'Tell me what you need' : 'Dites-moi ce dont vous avez besoin',
    ctaText: isEnglish
      ? 'Describe the context, the pages or features you have in mind, and your target date. I will reply with a clear range and the next step.'
      : 'Décrivez le contexte, les pages ou fonctionnalités envisagées et votre échéance. Je réponds avec une fourchette claire et la prochaine étape.',
  };

  return (
    <>
      <SEO
        keywords={
          isEnglish
            ? 'website pricing Burkina Faso, web development quote, online store cost, SEO audit price'
            : 'tarif site web Burkina Faso, devis développement web, prix boutique en ligne, audit SEO'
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
                to={localizePath('/estimation', lang)}
                className="rounded-full border px-6 py-3 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                style={{ borderColor: 'var(--pf-red)', color: 'var(--pf-red)' }}
              >
                {labels.estimator}
              </Link>
              <Link
                to={localizePath('/services', lang)}
                className="rounded-full border px-6 py-3 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                style={{ borderColor: 'var(--pf-line)', color: 'var(--pf-text)' }}
              >
                {labels.services}
              </Link>
            </div>
          </div>

          <p
            className="mx-auto mt-10 max-w-3xl rounded-2xl border px-5 py-4 text-center text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
            style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
          >
            {PRICING_NOTES[lang] || PRICING_NOTES.fr}
          </p>

          {PRICING_GROUPS.map((group) => {
            const plans = PRICING_PLANS.filter((plan) => plan.group === group.id);
            if (!plans.length) return null;
            return (
              <div key={group.id} className="mt-16">
                <h2 className="text-center text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-3xl">
                  {group[lang] || group.fr}
                </h2>
                <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {plans.map((plan) => {
                    const copy = plan[lang] || plan.fr;
                    return (
                      <article
                        key={plan.id}
                        className="relative flex h-full flex-col rounded-[28px] border p-7"
                        style={{
                          borderColor: plan.featured ? 'var(--pf-red)' : 'var(--pf-line)',
                          background: plan.featured ? 'var(--pf-panel)' : 'var(--pf-ink)',
                          boxShadow: plan.featured ? '0 22px 50px var(--pf-card-shadow)' : 'none',
                        }}
                      >
                        {plan.featured && (
                          <span
                            className="absolute -top-3 left-6 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                            style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
                          >
                            {isEnglish ? 'Most requested' : 'Le plus demandé'}
                          </span>
                        )}
                        <h3 className="text-xl font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                          {copy.name}
                        </h3>
                        <p className="mt-3 text-lg font-black [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
                          {copy.price}
                        </p>
                        <p className="mt-1 text-xs uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                          {labels.delay} : {copy.delay}
                        </p>
                        <p className="mt-4 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                          <strong className="text-[var(--pf-text)]">{labels.forWho} :</strong> {copy.forWho}
                        </p>

                        <p className="mt-5 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                          {labels.includes}
                        </p>
                        <ul className="mt-3 space-y-2">
                          {copy.includes.map((item) => (
                            <li
                              key={item}
                              className="flex gap-2 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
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

                        {copy.options?.length > 0 && (
                          <>
                            <p className="mt-5 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                              {labels.options}
                            </p>
                            <p className="mt-2 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                              {copy.options.join(' · ')}
                            </p>
                          </>
                        )}

                        <Link
                          to={localizePath('/#contact', lang)}
                          className="mt-auto inline-flex items-center gap-2 pt-6 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-red)]"
                        >
                          {labels.quote}
                          <FontAwesomeIcon icon={faArrowRight} className="text-xs" aria-hidden="true" />
                        </Link>
                      </article>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="border-t py-20" style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}>
        <div className="portfolio-container grid gap-12 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-3xl">
              {labels.factorsTitle}
            </h2>
            <ul className="mt-6 space-y-3">
              {factors.map((item) => (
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
            <div
              className="mt-8 rounded-[24px] border p-6"
              style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-ink)' }}
            >
              <h3 className="text-sm font-black uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                {labels.noteTitle}
              </h3>
              <p className="mt-3 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {PRICING_NOTES[lang] || PRICING_NOTES.fr}
              </p>
            </div>
          </div>

          <div>
            <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-3xl">
              {labels.faqTitle}
            </h2>
            <div className="mt-6 space-y-3">
              {faq.map((item) => (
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
        </div>
      </section>

      <section className="py-20">
        <div className="portfolio-container">
          <div
            className="rounded-[32px] border p-8 text-center md:p-12"
            style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
          >
            <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-3xl">
              {labels.ctaTitle}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              {labels.ctaText}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to={localizePath('/estimation', lang)}
                className="inline-block rounded-full px-7 py-3 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
              >
                {labels.estimator}
              </Link>
              <Link
                to={localizePath('/#contact', lang)}
                className="inline-block rounded-full border px-7 py-3 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                style={{ borderColor: 'var(--pf-line)', color: 'var(--pf-text)' }}
              >
                {labels.quote}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};

export default PricingPage;
