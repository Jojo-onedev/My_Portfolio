import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import SEO from '../SEO/SEO';
import { getLegalDoc, LEGAL_ENTITY } from '../../data/legal';
import { isSupportedLang } from '../../utils/i18nRouting';

const LEGAL_ROUTES = {
  cgv: 'cgv',
  mentions: 'mentions-legales',
  privacy: 'confidentialite',
};

/**
 * Renders one of the legal documents (terms, legal notice, privacy policy).
 * Content lives in `src/data/legal.js` so it can be reviewed in one place.
 */
const LegalPage = ({ doc }) => {
  const { i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');

  const content = getLegalDoc(doc, lang);
  const labels = {
    back: lang === 'en' ? 'Back to the shop' : 'Retour à la boutique',
    updated: lang === 'en' ? 'Last updated' : 'Dernière mise à jour',
    legalNav: lang === 'en' ? 'Legal' : 'Informations légales',
    docs: {
      cgv: lang === 'en' ? 'Terms of sale' : 'Conditions générales de vente',
      mentions: lang === 'en' ? 'Legal notice' : 'Mentions légales',
      privacy: lang === 'en' ? 'Privacy policy' : 'Politique de confidentialité',
    },
  };

  if (!content) {
    return null;
  }

  return (
    <>
      <SEO
        title={content.title}
        description={content.description}
        type="article"
        noindex={false}
      />

      <section className="portfolio-about py-16 md:py-20">
        <div className="portfolio-container max-w-3xl">
          <div className="mb-10">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.35em] [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
              {labels.legalNav}
            </p>
            <h1 className="text-3xl md:text-4xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
              {content.title}
            </h1>
            <p className="mt-4 text-base leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              {content.intro}
            </p>
          </div>

          <article className="space-y-8">
            {content.sections.map((section) => (
              <div key={section.heading}>
                <h2 className="mb-3 text-sm font-bold uppercase tracking-[0.12em] [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                  {section.heading}
                </h2>
                <div className="space-y-2">
                  {section.paragraphs.map((paragraph, index) => (
                    <p
                      key={index}
                      className="text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </article>

          <div className="mt-12 border-t border-[var(--pf-line)] pt-6">
            <p className="text-[11px] uppercase tracking-[0.18em] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              {labels.updated} : {LEGAL_ENTITY.updatedAt[lang === 'en' ? 'en' : 'fr']}
            </p>

            <nav className="mt-5 flex flex-wrap gap-x-6 gap-y-2" aria-label={labels.legalNav}>
              {Object.entries(labels.docs).map(([key, label]) => (
                <Link
                  key={key}
                  to={`/${lang}/${LEGAL_ROUTES[key]}`}
                  className={`text-xs transition-colors hover:text-[var(--pf-red)] [font-family:var(--pf-font-body)] ${
                    key === doc
                      ? 'font-bold text-[var(--pf-text)]'
                      : 'text-[var(--pf-text-soft)]'
                  }`}
                  aria-current={key === doc ? 'page' : undefined}
                >
                  {label}
                </Link>
              ))}
            </nav>

            <Link
              to={`/${lang}/boutique`}
              className="mt-6 inline-flex rounded-full border border-[var(--pf-line)] px-6 py-3 text-[11px] font-bold uppercase tracking-[0.18em] transition-opacity hover:opacity-70 [font-family:var(--pf-font-body)] text-[var(--pf-text)]"
            >
              {labels.back}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
};

export default LegalPage;
