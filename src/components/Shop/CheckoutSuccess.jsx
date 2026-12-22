import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faArrowRight,
  faCircleCheck,
  faClock,
  faSpinner,
  faStar,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import SEO from '../SEO/SEO';
import { formatPrice } from '../../utils/currency';
import { isSupportedLang } from '../../utils/i18nRouting';
import { useCart } from '../../context/CartContext';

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

/**
 * Post-purchase review form. The API re-verifies the SebPay session and only
 * accepts reviews for products actually included in that payment.
 */
const ReviewForm = ({ sessionId, product, lang, defaultName = '', initiallyReviewed = false }) => {
  const { t } = useTranslation();
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState('');
  const [name, setName] = useState(defaultName);
  const [status, setStatus] = useState(initiallyReviewed ? 'already' : 'idle');
  const [message, setMessage] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    if (status === 'sending' || status === 'success' || status === 'already') return;
    if (!rating) {
      setStatus('error');
      setMessage(t('shop.reviews.ratingRequired'));
      return;
    }

    setStatus('sending');
    setMessage('');

    try {
      const res = await fetch('/api/shop/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          productId: product.id,
          rating,
          comment: comment.trim(),
          name: name.trim(),
          lang,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || t('shop.reviews.error'));

      setStatus(data.duplicate ? 'already' : 'success');
      setMessage(
        data.duplicate
          ? t('shop.reviews.already')
          : data.message || t('shop.reviews.success')
      );
    } catch (error) {
      setStatus('error');
      setMessage(error.message || t('shop.reviews.error'));
    }
  };

  return (
    <div
      className="rounded-[24px] border p-5 text-left"
      style={{ borderColor: 'var(--pf-line)' }}
    >
      <p className="text-sm font-bold [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
        {product.title}
      </p>

      {status === 'success' || status === 'already' ? (
        <p className="mt-2 text-xs leading-relaxed [font-family:var(--pf-font-body)]" style={{ color: '#15803d' }}>
          {message || t('shop.reviews.success')}
        </p>
      ) : (
        <form className="mt-3 space-y-3" onSubmit={submit}>
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              {t('shop.reviews.ratingLabel')}
            </span>
            <div className="mt-2 flex items-center gap-1" onMouseLeave={() => setHovered(0)}>
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setRating(value);
                    if (status === 'error') {
                      setStatus('idle');
                      setMessage('');
                    }
                  }}
                  onMouseEnter={() => setHovered(value)}
                  aria-label={t('shop.reviews.starLabel', { count: value })}
                  className="p-0.5"
                >
                  <FontAwesomeIcon
                    icon={faStar}
                    className="text-xl"
                    style={{
                      color:
                        value <= (hovered || rating) ? '#f59e0b' : 'var(--pf-line)',
                    }}
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            autoComplete="name"
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={t('shop.reviews.namePlaceholder')}
            className="w-full rounded-xl border bg-transparent px-3 py-2 text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text)] outline-none focus:border-[var(--pf-red)]"
            style={{ borderColor: 'var(--pf-line)' }}
          />

          <textarea
            rows={3}
            maxLength={1500}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder={t('shop.reviews.commentPlaceholder')}
            className="w-full rounded-xl border bg-transparent px-3 py-2 text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text)] outline-none focus:border-[var(--pf-red)]"
            style={{ borderColor: 'var(--pf-line)' }}
          />

          <button
            type="submit"
            disabled={status === 'sending'}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-[10px] font-black uppercase tracking-widest [font-family:var(--pf-font-body)] transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
          >
            {status === 'sending' && <FontAwesomeIcon icon={faSpinner} className="animate-spin" aria-hidden="true" />}
            {status === 'sending' ? t('shop.reviews.sending') : t('shop.reviews.submit')}
          </button>

          {status === 'error' && message && (
            <p className="text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-red)]" role="alert">
              {message}
            </p>
          )}
        </form>
      )}
    </div>
  );
};

const CheckoutSuccess = () => {
  const { t, i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');
  const { clearCart } = useCart();

  const [state, setState] = useState('loading');
  const [session, setSession] = useState(null);
  const [emailStatus, setEmailStatus] = useState('idle');
  const [emailError, setEmailError] = useState('');
  const emailAttempted = useRef(false);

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

  const sendAccessEmail = async (sessionToSend, { manual = false } = {}) => {
    const toEmail = String(sessionToSend?.buyerEmail || '').trim();
    if (!sessionToSend?.id || !toEmail || !sessionToSend?.accessLink) return false;

    const sentKey = `boutique-email-sent:${sessionToSend.id}`;
    if (!manual) {
      try {
        if (window.localStorage.getItem(sentKey) === 'sent') {
          setEmailStatus('sent');
          return true;
        }
      } catch {
        // localStorage unavailable: still allow one attempt per page load
      }
    }

    setEmailError('');
    setEmailStatus('sending');
    try {
      window.localStorage.setItem(sentKey, 'sending');
    } catch {
      // ignore storage failures
    }

    try {
      const response = await fetch('/api/checkout/deliver', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionToSend.id,
          ...(manual ? { force: true } : {}),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "L'e-mail n'a pas pu être envoyé.");
      }
      setEmailStatus('sent');
      try {
        window.localStorage.setItem(sentKey, 'sent');
      } catch {
        // ignore storage failures
      }
      return true;
    } catch (error) {
      console.error('Course access email error:', error?.message || error);
      setEmailError(error?.message || "L'e-mail n'a pas pu être envoyé.");
      setEmailStatus('failed');
      try {
        window.localStorage.removeItem(sentKey);
      } catch {
        // ignore storage failures
      }
      return false;
    }
  };

  useEffect(() => {
    if (state !== 'approved' || !session) return undefined;
    if (session.productType === 'cart') clearCart();
    if (emailAttempted.current) return undefined;

    const toEmail = String(session.buyerEmail || '').trim();
    if (!toEmail || !session.accessLink) return undefined;

    emailAttempted.current = true;
    Promise.resolve().then(() => {
      void sendAccessEmail(session);
    });

    return undefined;
  }, [state, session, clearCart]);

  const visual = STATE_VISUALS[state];
  const amount = session ? formatPrice(session.amount, session.currency, lang) : '';
  const accessLinks = Array.isArray(session?.accessLinks) ? session.accessLinks : [];
  const reviewProducts = Array.isArray(session?.reviewProducts) ? session.reviewProducts : [];
  const reviewedProductIds = Array.isArray(session?.reviewedProductIds)
    ? session.reviewedProductIds.map(String)
    : [];
  const isBundle = session?.productType === 'bundle';
  const accessLabel =
    session?.productType === 'cart'
      ? t('shop.success.accessCart')
      : isBundle
        ? t('shop.success.accessBundle')
        : t('shop.success.access');
  const hasDiscount = Boolean(session && Number(session.discountAmount) > 0);

  return (
    <>
      <SEO noindex />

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
                    {hasDiscount && session.subtotalAmount != null && (
                      <p className="flex items-center justify-between text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                        <span>{t('shop.success.subtotal')}</span>
                        <span>{formatPrice(session.subtotalAmount, session.currency, lang)}</span>
                      </p>
                    )}
                    {hasDiscount && (
                      <p className="flex items-center justify-between text-xs [font-family:var(--pf-font-body)]" style={{ color: '#15803d' }}>
                        <span>
                          {t('shop.success.discount')}
                          {session.couponCode ? ` (${session.couponCode})` : ''}
                        </span>
                        <span>
                          −{formatPrice(session.discountAmount, session.currency, lang)}
                        </span>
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
                  <>
                    {emailStatus === 'sending' && (
                      <p className="mx-auto mt-6 flex max-w-md items-center justify-center gap-2 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                        <FontAwesomeIcon icon={faSpinner} className="animate-spin" aria-hidden="true" />
                        {t('shop.success.emailSending')}
                      </p>
                    )}
                    {emailStatus === 'sent' && session?.buyerEmail && (
                      <div className="mx-auto mt-6 max-w-md space-y-3">
                        <p
                          className="text-xs leading-relaxed [font-family:var(--pf-font-body)]"
                          style={{ color: '#15803d' }}
                        >
                          {t('shop.success.emailSent', { email: session.buyerEmail })}
                        </p>
                        <button
                          type="button"
                          onClick={() => { emailAttempted.current = true; void sendAccessEmail(session, { manual: true }); }}
                          disabled={emailStatus === 'sending'}
                          className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] transition-opacity hover:opacity-80 disabled:opacity-50"
                          style={{ borderColor: 'var(--pf-line)', color: 'var(--pf-text)' }}
                        >
                          {t('shop.success.retryEmail')}
                        </button>
                      </div>
                    )}
                    {(emailStatus === 'idle' || emailStatus === 'sending') && session?.buyerEmail && session?.accessLink && (
                      <div className="mx-auto mt-6 max-w-md space-y-3">
                        {emailStatus !== 'sending' && (
                          <p className="text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                            {t('shop.success.emailNotReceived')}
                          </p>
                        )}
                        <button
                          type="button"
                          onClick={() => { emailAttempted.current = true; void sendAccessEmail(session, { manual: true }); }}
                          disabled={emailStatus === 'sending'}
                          className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] transition-opacity hover:opacity-80 disabled:opacity-50"
                          style={{ borderColor: 'var(--pf-line)', color: 'var(--pf-text)' }}
                        >
                          {t('shop.success.retryEmail')}
                        </button>
                      </div>
                    )}
                    {emailStatus === 'failed' && (
                      <div className="mx-auto mt-6 max-w-md space-y-3">
                        <p className="text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
                          {t('shop.success.emailFailed')}
                          {emailError ? ` (${emailError})` : ''}
                        </p>
                        <button
                          type="button"
                          onClick={() => { emailAttempted.current = true; void sendAccessEmail(session, { manual: true }); }}
                          className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] transition-opacity hover:opacity-80"
                          style={{ borderColor: 'var(--pf-line)', color: 'var(--pf-text)' }}
                        >
                          {t('shop.success.retryEmail')}
                        </button>
                      </div>
                    )}

                    {accessLinks.length > 0 ? (
                      <div className="mx-auto mt-8 max-w-md space-y-3">
                        {accessLinks.length > 1 && (
                          <p className="text-[10px] font-bold uppercase tracking-[0.3em] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                            {t('shop.success.accessList')}
                          </p>
                        )}
                        {accessLinks.map((link) => (
                          <a
                            key={`${link.productId}-${link.url}`}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex w-full items-center justify-center gap-3 rounded-full px-6 py-4 text-[11px] font-black uppercase tracking-widest transition-opacity hover:opacity-90 [font-family:var(--pf-font-body)]"
                            style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
                          >
                            {accessLinks.length > 1 && link.title ? link.title : accessLabel}
                            <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
                          </a>
                        ))}
                        <p className="text-[11px] leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                          {t('shop.success.accessHint')}
                        </p>
                      </div>
                    ) : (
                      <p className="mx-auto mt-6 max-w-md text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                        {t('shop.success.manualAccess')}
                      </p>
                    )}

                    {session?.invoiceAvailable && session?.invoiceUrl && (
                      <div className="mx-auto mt-4 max-w-md">
                        <a
                          href={session.invoiceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex w-full items-center justify-center gap-3 rounded-full border px-6 py-3.5 text-[10px] font-bold uppercase tracking-widest transition-opacity hover:opacity-80 [font-family:var(--pf-font-body)] text-[var(--pf-text)]"
                          style={{ borderColor: 'var(--pf-line)' }}
                        >
                          {t('shop.success.invoice')}
                        </a>
                        <p className="mt-2 text-center text-[10px] leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                          {t('shop.success.invoiceHint')}
                        </p>
                      </div>
                    )}

                    {reviewProducts.length > 0 && (
                      <div className="mx-auto mt-10 max-w-md space-y-3 border-t pt-8 text-left" style={{ borderColor: 'var(--pf-line)' }}>
                        <h2 className="text-lg font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                          {t('shop.reviews.title')}
                        </h2>
                        <p className="text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                          {t('shop.reviews.formHint')}
                        </p>
                        {reviewProducts.map((product) => (
                          <ReviewForm
                            key={product.id}
                            sessionId={session?.id}
                            product={product}
                            lang={lang}
                            defaultName={session?.buyerName || ''}
                            initiallyReviewed={reviewedProductIds.includes(String(product.id))}
                          />
                        ))}
                      </div>
                    )}
                  </>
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

                <p className="mt-6 text-center">
                  <Link
                    to={`/${lang}/confidentialite#mes-droits`}
                    className="text-[11px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] underline decoration-[var(--pf-line)] underline-offset-4 transition-colors hover:text-[var(--pf-red)] [font-family:var(--pf-font-body)]"
                  >
                    {t('shop.success.privacyLink')}
                  </Link>
                </p>
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
};

export default CheckoutSuccess;
