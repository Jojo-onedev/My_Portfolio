import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  CONSENT_OPEN_EVENT,
  getAnalyticsConsent,
  setAnalyticsConsent,
  subscribeConsent,
} from '../../utils/consent';
import { getLangFromPath } from '../../utils/i18nRouting';

/**
 * Bilingual GDPR consent banner. Non-essential analytics stay disabled until
 * the visitor explicitly accepts; refusing removes existing analytics cookies
 * and visitor identifiers.
 */
const ConsentBanner = () => {
  const location = useLocation();
  const lang = getLangFromPath(location.pathname) || 'fr';
  const [open, setOpen] = useState(() => getAnalyticsConsent() === null);
  const [hasChoice, setHasChoice] = useState(() => getAnalyticsConsent() !== null);

  useEffect(() => {
    const unsubscribe = subscribeConsent((record) => {
      setHasChoice(Boolean(record?.analytics));
      if (record?.analytics) setOpen(false);
    });

    const handleOpen = () => {
      setHasChoice(getAnalyticsConsent() !== null);
      setOpen(true);
    };

    window.addEventListener(CONSENT_OPEN_EVENT, handleOpen);
    return () => {
      unsubscribe();
      window.removeEventListener(CONSENT_OPEN_EVENT, handleOpen);
    };
  }, []);

  if (!open) return null;

  const choose = (value) => {
    setAnalyticsConsent(value);
    setOpen(false);
  };

  const labels =
    lang === 'en'
      ? {
          title: 'Cookies & audience measurement',
          body: 'We use audience measurement tools (internal analytics, Vercel Analytics, Speed Insights and Google Analytics where configured) only with your consent, to improve the website. Nothing non-essential is loaded before you choose.',
          accept: 'Accept all',
          reject: 'Reject all',
          close: 'Close',
          privacy: 'Privacy policy',
          learnMore: 'Learn more',
        }
      : {
          title: 'Cookies et mesure d’audience',
          body: 'Nous utilisons des outils de mesure d’audience (mesure interne) uniquement avec votre accord, pour améliorer le site. Aucun outil non essentiel n’est chargé avant votre choix.',
          accept: 'Tout accepter',
          reject: 'Tout refuser',
          close: 'Fermer',
          privacy: 'Politique de confidentialité',
          learnMore: 'En savoir plus',
        };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-[10000] p-3 sm:p-5"
      role="dialog"
      aria-modal="false"
      aria-labelledby="consent-banner-title"
    >
      <div
        className="mx-auto flex max-w-4xl flex-col gap-4 rounded-[24px] border p-5 shadow-2xl sm:p-6 md:flex-row md:items-center md:justify-between"
        style={{
          borderColor: 'var(--pf-line)',
          background: 'var(--pf-panel)',
          color: 'var(--pf-text)',
          boxShadow: '0 24px 60px var(--pf-card-shadow)',
        }}
      >
        <div className="max-w-2xl">
          <h2
            id="consent-banner-title"
            className="text-sm font-black uppercase tracking-widest [font-family:var(--pf-font-body)]"
          >
            {labels.title}
          </h2>
          <p className="mt-2 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
            {labels.body}
          </p>
          <Link
            to={`/${lang}/confidentialite#mes-droits`}
            className="mt-2 inline-block text-[11px] font-bold uppercase tracking-widest underline decoration-[var(--pf-line)] underline-offset-4 transition-colors hover:text-[var(--pf-red)] [font-family:var(--pf-font-body)]"
          >
            {labels.privacy}
          </Link>
        </div>

        <div className="flex flex-shrink-0 flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => choose('denied')}
            className="rounded-full border px-5 py-3 text-[10px] font-bold uppercase tracking-widest transition-opacity hover:opacity-80 [font-family:var(--pf-font-body)]"
            style={{ borderColor: 'var(--pf-line)', color: 'var(--pf-text)' }}
          >
            {labels.reject}
          </button>
          <button
            type="button"
            onClick={() => choose('granted')}
            className="rounded-full px-5 py-3 text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-90 [font-family:var(--pf-font-body)]"
            style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
          >
            {labels.accept}
          </button>
          {hasChoice && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] underline underline-offset-4 [font-family:var(--pf-font-body)]"
            >
              {labels.close}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ConsentBanner;
