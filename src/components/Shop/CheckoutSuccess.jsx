import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faArrowRight,
  faCircleCheck,
  faClock,
  faSpinner,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import SEO from '../SEO/SEO';
import { formatPrice } from '../../utils/currency';
import { isSupportedLang } from '../../utils/i18nRouting';

const STATE_VISUALS = {
  approved: {
    icon: faCircleCheck,
    color: '#15803d',
    bg: 'rgba(21, 128, 61, 0.10)',
    title: 'shop.success.title',
    message: 'shop.success.message',
  },
  pending: {
    icon: faClock,
    color: '#b45309',
    bg: 'rgba(180, 83, 9, 0.10)',
    title: 'shop.success.pendingTitle',
    message: 'shop.success.pendingMessage',
  },
  rejected: {
    icon: faTriangleExclamation,
    color: '#b91c1c',
    bg: 'rgba(185, 28, 28, 0.10)',
    title: 'shop.success.failedTitle',
    message: 'shop.success.failedMessage',
  },
  missing: {
    icon: faTriangleExclamation,
    color: '#b91c1c',
    bg: 'rgba(185, 28, 28, 0.10)',
    title: 'shop.success.missingTitle',
    message: 'shop.success.missingMessage',
  },
  error: {
    icon: faTriangleExclamation,
    color: '#b91c1c',
    bg: 'rgba(185, 28, 28, 0.10)',
    title: 'shop.success.missingTitle',
    message: 'shop.success.missingMessage',
  },
};

const CheckoutSuccess = () => {
  const { t, i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');

  const [state, setState] = useState('loading');
  const [session, setSession] = useState(null);

  useEffect(() => {
    let active = true;

    const verify = async () => {
      const params = new URLSearchParams(window.location.search);
      const sessionId = params.get('checkout_session_id') || params.get('session_id');

      if (!sessionId) {
        if (active) setState('missing');
        return;
      }

      try {
        const res = await fetch(`/api/checkout/verify?session_id=${encodeURIComponent(sessionId)}`);
        const data = await res.json().catch(() => ({}));

        if (!res.ok) throw new Error(data.message || 'Unable to verify payment');

        if (!active) return;
        setSession(data);

        if (data.transactionStatus === 'approved') {
          setState('approved');
        } else if (data.transactionStatus === 'pending' || data.status === 'open') {
          setState('pending');
        } else {
          setState('rejected');
        }
      } catch {
        if (active) setState('error');
      }
    };

    verify();
    return () => { active = false; };
  }, []);

  const visual = STATE_VISUALS[state];
  const amount = session ? formatPrice(session.amount, session.currency, lang) : '';

  return (
    <>
      <SEO title={t('shop.success.title')} description={t('shop.success.message')} noindex />

      <section className="portfolio-about py-20">
        <div className="portfolio-container">
          <div
            className="mx-auto max-w-2xl rounded-[32px] border p-10 text-center md:p-14"
            style={{
              borderColor: 'var(--pf-line)',
              background: 'var(--pf-panel)',
              boxShadow: '0 24px 60px var(--pf-card-shadow)',
            }}
          >
            {state === 'loading' ? (
              <>
                <FontAwesomeIcon
                  icon={faSpinner}
                  className="animate-spin text-4xl"
                  style={{ color: 'var(--pf-red)' }}
                  aria-hidden="true"
                />
                <p className="mt-6 text-sm font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                  {t('shop.success.verifying')}
                </p>
              </>
            ) : (
              <>
                <div
                  className="mx-auto flex h-20 w-20 items-center justify-center rounded-full"
                  style={{ background: visual.bg, color: visual.color }}
                >
                  <FontAwesomeIcon icon={visual.icon} className="text-4xl" aria-hidden="true" />
                </div>

                <h1 className="mt-8 text-3xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-4xl">
                  {t(visual.title)}
                </h1>
                <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                  {t(visual.message)}
                </p>

                {session && (
                  <div
                    className="mx-auto mt-8 max-w-md space-y-2 rounded-[24px] border p-6 text-left"
                    style={{ borderColor: 'var(--pf-line)' }}
                  >
                    {session.description && (
                      <p className="text-sm font-bold [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                        {session.description}
                      </p>
                    )}
                    {amount && (
                      <p className="flex items-center justify-between text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                        <span>{t('shop.success.amount')}</span>
                        <span className="font-bold text-[var(--pf-text)]">{amount}</span>
                      </p>
                    )}
                    {session.externalReference && (
                      <p className="flex items-center justify-between gap-4 text-[11px] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                        <span>{t('shop.success.reference')}</span>
                        <span className="truncate text-right">{session.externalReference}</span>
                      </p>
                    )}
                  </div>
                )}

                {state === 'approved' && (
                  session?.accessLink ? (
                    <div className="mx-auto mt-8 max-w-md">
                      <a
                        href={session.accessLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-3 rounded-full px-6 py-4 text-[11px] font-black uppercase tracking-widest transition-opacity hover:opacity-90 [font-family:var(--pf-font-body)]"
                        style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
                      >
                        {t('shop.success.access')}
                        <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
                      </a>
                      <p className="mt-3 text-[11px] leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                        {t('shop.success.accessHint')}
                      </p>
                    </div>
                  ) : (
                    <p className="mx-auto mt-6 max-w-md text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      {t('shop.success.manualAccess')}
                    </p>
                  )
                )}

                <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Link
                    to={`/${lang}/boutique`}
                    className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                    style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
                  >
                    <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
                    {t('shop.success.backToShop')}
                  </Link>
                  <Link
                    to={`/${lang}/#contact`}
                    className="inline-flex items-center gap-2 rounded-full border px-6 py-3 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text)]"
                    style={{ borderColor: 'var(--pf-line)' }}
                  >
                    {t('shop.success.contact')}
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
};

export default CheckoutSuccess;
