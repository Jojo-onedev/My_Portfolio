import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isSupportedLang } from '../../utils/i18nRouting';
import { SITE } from '../../seo/siteConfig';

/**
 * Visible FAQ. Its content is the exact source of the FAQPage JSON-LD emitted
 * by <SEO> and by the Edge middleware, as required by Google.
 */
const FAQ = () => {
  const { i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang)
    ? routeLang
    : i18n.language?.startsWith('en')
      ? 'en'
      : 'fr';
  const isEnglish = lang === 'en';

  return (
    <section
      id="faq"
      className="border-t py-20"
      style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
      aria-labelledby="faq-title"
    >
      <div className="portfolio-container max-w-3xl">
        <p className="mb-3 text-center text-[11px] font-bold uppercase tracking-[0.35em] [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
          {isEnglish ? 'FAQ' : 'Questions fréquentes'}
        </p>
        <h2
          id="faq-title"
          className="text-center text-3xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-4xl"
        >
          {isEnglish ? 'Answers before we start' : 'Les réponses avant de démarrer'}
        </h2>

        <div className="mt-10 space-y-3">
          {SITE.faq[lang].map((item) => (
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
                <span
                  aria-hidden="true"
                  className="text-lg leading-none text-[var(--pf-red)] transition-transform group-open:rotate-45"
                >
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
  );
};

export default FAQ;
