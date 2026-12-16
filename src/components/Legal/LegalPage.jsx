import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import SEO from '../SEO/SEO';
import { getLegalDoc, LEGAL_ENTITY, TERMS_VERSION } from '../../data/legal';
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
const EMPTY_PRIVACY_FORM = {
  type: 'export',
  email: '',
  orderRef: '',
  message: '',
};

const LegalPage = ({ doc }) => {
  const { i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const location = useLocation();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');
  const english = lang === 'en';

  const [privacyForm, setPrivacyForm] = useState(EMPTY_PRIVACY_FORM);
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [privacyFeedback, setPrivacyFeedback] = useState(null);

  useEffect(() => {
    if (location.hash !== '#mes-droits') return;
    const timer = setTimeout(() => {
      document.getElementById('mes-droits')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => clearTimeout(timer);
  }, [doc, location.hash]);

  const content = getLegalDoc(doc, lang);
  const labels = {
    back: english ? 'Back to the shop' : 'Retour à la boutique',
    updated: english ? 'Last updated' : 'Dernière mise à jour',
    legalNav: english ? 'Legal' : 'Informations légales',
    termsVersion: english ? 'Terms version' : 'Version des CGV',
    rightsTitle: english ? 'Exercise your rights' : 'Exercer vos droits',
    rightsIntro: english
      ? 'Request a copy of your personal data or their deletion. We will reply to the email address provided.'
      : 'Demandez une copie de vos données personnelles ou leur suppression. Une réponse sera apportée à l’adresse e-mail indiquée.',
    typeLabel: english ? 'Request type' : 'Type de demande',
    typeExport: english ? 'Access / export my data' : 'Accès / export de mes données',
    typeDelete: english ? 'Delete my data' : 'Suppression de mes données',
    emailLabel: english ? 'Email address used for the purchase' : 'Adresse e-mail utilisée pour l’achat',
    orderRefLabel: english ? 'Order reference (optional)' : 'Référence de commande (optionnel)',
    messageLabel: english ? 'Message (optional)' : 'Message (optionnel)',
    submit: english ? 'Send request' : 'Envoyer la demande',
    sending: english ? 'Sending…' : 'Envoi…',
    statusOk: english
      ? 'Your request has been recorded. Keep this reference:'
      : 'Votre demande a bien été enregistrée. Conservez cette référence :',
    docs: {
      cgv: english ? 'Terms of sale' : 'Conditions générales de vente',
      mentions: english ? 'Legal notice' : 'Mentions légales',
      privacy: english ? 'Privacy policy' : 'Politique de confidentialité',
    },
  };

  const handlePrivacySubmit = async (event) => {
    event.preventDefault();
    setPrivacyFeedback(null);
    setPrivacyBusy(true);

    try {
      const response = await fetch('/api/privacy/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...privacyForm, lang }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setPrivacyFeedback({
          type: 'error',
          message: data.message || (english ? 'Unable to send the request.' : 'Impossible d’envoyer la demande.'),
        });
        return;
      }
      setPrivacyFeedback({
        type: 'success',
        message: data.message || labels.statusOk,
        reference: data.request?.id || '',
      });
      setPrivacyForm(EMPTY_PRIVACY_FORM);
    } catch {
      setPrivacyFeedback({
        type: 'error',
        message: english ? 'Server unreachable. Please try again.' : 'Serveur inaccessible. Réessayez.',
      });
    } finally {
      setPrivacyBusy(false);
    }
  };

  if (!content) {
    return null;
  }

  return (
    <>
      <SEO />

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

          {doc === 'privacy' && (
            <section
              id="mes-droits"
              className="mt-12 scroll-mt-24 rounded-[24px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6"
            >
              <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                {labels.rightsTitle}
              </h2>
              <p className="mt-2 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {labels.rightsIntro}
              </p>

              <form onSubmit={handlePrivacySubmit} className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="privacy-type"
                      className="mb-2 block text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]"
                    >
                      {labels.typeLabel}
                    </label>
                    <select
                      id="privacy-type"
                      value={privacyForm.type}
                      onChange={(event) =>
                        setPrivacyForm((previous) => ({ ...previous, type: event.target.value }))
                      }
                      disabled={privacyBusy}
                      className="w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none focus:border-[var(--pf-red)]"
                    >
                      <option value="export">{labels.typeExport}</option>
                      <option value="deletion">{labels.typeDelete}</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="privacy-email"
                      className="mb-2 block text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]"
                    >
                      {labels.emailLabel}
                    </label>
                    <input
                      id="privacy-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={privacyForm.email}
                      onChange={(event) =>
                        setPrivacyForm((previous) => ({ ...previous, email: event.target.value }))
                      }
                      disabled={privacyBusy}
                      className="w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none focus:border-[var(--pf-red)]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="privacy-order"
                    className="mb-2 block text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]"
                  >
                    {labels.orderRefLabel}
                  </label>
                  <input
                    id="privacy-order"
                    type="text"
                    maxLength={120}
                    value={privacyForm.orderRef}
                    onChange={(event) =>
                      setPrivacyForm((previous) => ({ ...previous, orderRef: event.target.value }))
                    }
                    disabled={privacyBusy}
                    className="w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none focus:border-[var(--pf-red)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="privacy-message"
                    className="mb-2 block text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]"
                  >
                    {labels.messageLabel}
                  </label>
                  <textarea
                    id="privacy-message"
                    rows={3}
                    maxLength={1000}
                    value={privacyForm.message}
                    onChange={(event) =>
                      setPrivacyForm((previous) => ({ ...previous, message: event.target.value }))
                    }
                    disabled={privacyBusy}
                    className="w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none focus:border-[var(--pf-red)]"
                  />
                </div>

                {privacyFeedback && (
                  <p
                    role="status"
                    className={`rounded-xl border px-4 py-3 text-xs leading-relaxed [font-family:var(--pf-font-body)] ${
                      privacyFeedback.type === 'success'
                        ? 'border-[var(--pf-status-good)]/40 text-[var(--pf-status-good)]'
                        : 'border-[var(--pf-status-bad)]/40 text-[var(--pf-status-bad)]'
                    }`}
                  >
                    {privacyFeedback.type === 'success' ? `${labels.statusOk} ` : ''}
                    {privacyFeedback.message}
                    {privacyFeedback.reference && (
                      <code className="mt-1 block break-all text-[10px]">
                        {privacyFeedback.reference}
                      </code>
                    )}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={privacyBusy}
                  className="rounded-full bg-[var(--pf-red)] px-6 py-3 text-[10px] font-black uppercase tracking-widest text-[var(--pf-on-red)] transition-all hover:bg-[var(--pf-coral)] hover:text-[var(--pf-ink)] disabled:opacity-50 [font-family:var(--pf-font-body)]"
                >
                  {privacyBusy ? labels.sending : labels.submit}
                </button>
              </form>
            </section>
          )}

          <div className="mt-12 border-t border-[var(--pf-line)] pt-6">
            <p className="text-[11px] uppercase tracking-[0.18em] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              {labels.updated} : {LEGAL_ENTITY.updatedAt[english ? 'en' : 'fr']}
            </p>
            {doc === 'cgv' && (
              <p className="mt-2 text-[11px] uppercase tracking-[0.18em] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {labels.termsVersion} : {TERMS_VERSION}
              </p>
            )}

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
