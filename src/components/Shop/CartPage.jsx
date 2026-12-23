import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faArrowRight,
  faBagShopping,
  faEnvelope,
  faLock,
  faSpinner,
  faTag,
  faTrashCan,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import SEO from '../SEO/SEO';
import { formatPrice } from '../../utils/currency';
import { isSupportedLang, localizePath } from '../../utils/i18nRouting';
import { useCart } from '../../context/CartContext';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const CartPage = () => {
  const { t, i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');
  const { items, count, subtotal, removeItem, clearCart } = useCart();

  const [couponCode, setCouponCode] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [couponStatus, setCouponStatus] = useState('idle');
  const [couponError, setCouponError] = useState('');

  // The cart drawer links here with ?checkout=1 to jump straight to payment.
  const [checkoutOpen, setCheckoutOpen] = useState(
    () => searchParams.get('checkout') === '1' && items.length > 0
  );
  const [buyerName, setBuyerName] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [consent, setConsent] = useState(false);
  const [buying, setBuying] = useState(false);
  const [purchaseError, setPurchaseError] = useState('');

  const itemSignature = useMemo(() => items.map((item) => item.id).join(','), [items]);
  const currency = items[0]?.currency || 'XOF';
  const total = coupon && coupon.discountedPrice != null ? coupon.discountedPrice : subtotal;
  const discountAmount = coupon ? Math.max(0, subtotal - total) : 0;

  useEffect(() => {
    // Any cart change invalidates the previously checked promo code.
    setCoupon(null);
    setCouponCode('');
    setCouponStatus('idle');
    setCouponError('');
  }, [itemSignature]);

  useEffect(() => {
    if (!checkoutOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !buying) setCheckoutOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [checkoutOpen, buying]);

  const applyCoupon = async (event) => {
    event?.preventDefault?.();
    const code = couponCode.trim().toUpperCase();
    if (!code || couponStatus === 'checking' || items.length === 0) return;

    setCouponStatus('checking');
    setCouponError('');

    try {
      const res = await fetch('/api/checkout/coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, productIds: items.map((item) => item.id), lang }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        throw new Error(data.message || t('shop.coupon.invalid'));
      }
      setCoupon(data);
      setCouponCode(data.code || code);
      setCouponStatus('applied');
    } catch (err) {
      setCoupon(null);
      setCouponStatus('error');
      setCouponError(err.message || t('shop.coupon.invalid'));
    }
  };

  const closeCheckout = () => {
    if (buying) return;
    setCheckoutOpen(false);
    if (searchParams.has('checkout')) {
      const next = new URLSearchParams(searchParams);
      next.delete('checkout');
      setSearchParams(next, { replace: true });
    }
  };

  const removeCoupon = () => {
    setCoupon(null);
    setCouponCode('');
    setCouponStatus('idle');
    setCouponError('');
  };

  const handleCheckout = async (event) => {
    event?.preventDefault?.();
    if (buying || items.length === 0) return;

    const email = buyerEmail.trim();
    if (!EMAIL_PATTERN.test(email)) {
      setEmailError(t('shop.checkout.emailInvalid'));
      return;
    }

    if (!consent) {
      setPurchaseError(t('shop.checkout.consentRequired'));
      return;
    }

    setEmailError('');
    setPurchaseError('');
    setBuying(true);

    try {
      const res = await fetch('/api/checkout/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((item) => ({ id: item.id })),
          lang,
          buyerEmail: email,
          buyerName: buyerName.trim(),
          ...(coupon?.code ? { couponCode: coupon.code } : {}),
          consent: true,
        }),
      });

      let data = {};
      try { data = await res.json(); } catch { data = {}; }

      if (!res.ok || !data.checkoutUrl) {
        throw new Error(data.message || t('shop.checkoutError'));
      }

      window.location.assign(data.checkoutUrl);
    } catch (err) {
      setPurchaseError(err.message || t('shop.checkoutError'));
    } finally {
      setBuying(false);
    }
  };

  const cardStyle = {
    borderColor: 'var(--pf-line)',
    background: 'var(--pf-panel)',
  };

  return (
    <>
      <SEO />

      <section className="portfolio-about py-16 md:py-20">
        <div className="portfolio-container">
          <Link
            to={localizePath('/boutique', lang)}
            className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)] transition-colors hover:text-[var(--pf-red)]"
          >
            <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
            {t('shop.cart.continue')}
          </Link>

          <div className="mt-8">
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
              {t('shop.cart.kicker')}
            </p>
            <h1 className="mt-3 text-4xl font-black uppercase leading-[1.05] tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-5xl">
              {t('shop.cart.title')}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              {t('shop.cart.description')}
            </p>
          </div>

          {items.length === 0 ? (
            <div
              className="mx-auto mt-12 max-w-xl rounded-[28px] border p-10 text-center md:p-12"
              style={cardStyle}
            >
              <div
                className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-[22px]"
                style={{ background: 'var(--pf-accent-soft)', color: 'var(--pf-red)' }}
              >
                <FontAwesomeIcon icon={faBagShopping} className="text-2xl" aria-hidden="true" />
              </div>
              <p className="text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {t('shop.cart.empty')}
              </p>
              <Link
                to={localizePath('/boutique', lang)}
                className="mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
              >
                <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
                {t('shop.cart.continue')}
              </Link>
            </div>
          ) : (
            <div className="mt-12 grid gap-8 lg:grid-cols-[1.3fr_0.7fr] lg:items-start">
              <ul className="space-y-4">
                {items.map((item) => {
                  const isBundle = item.type === 'bundle';
                  const detailPath = localizePath(`/boutique/${item.slug || item.id}`, lang);
                  return (
                    <li
                      key={item.id}
                      className="flex flex-col gap-4 rounded-[24px] border p-4 sm:flex-row sm:items-center sm:p-5"
                      style={cardStyle}
                    >
                      <Link
                        to={detailPath}
                        className="block w-full flex-none overflow-hidden rounded-2xl sm:w-36"
                        style={{ background: 'var(--pf-ink)' }}
                      >
                        {item.image ? (
                          <img
                            src={item.image}
                            alt={item.title}
                            loading="lazy"
                            className="aspect-[16/10] h-full w-full object-cover sm:aspect-[4/3]"
                          />
                        ) : (
                          <div
                            className="flex aspect-[16/10] w-full items-center justify-center sm:aspect-[4/3]"
                            style={{ background: 'var(--pf-accent-soft)', color: 'var(--pf-red)' }}
                          >
                            <FontAwesomeIcon icon={faBagShopping} aria-hidden="true" />
                          </div>
                        )}
                      </Link>

                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
                          {isBundle ? t('shop.cart.bundle') : t('shop.cart.item')}
                        </p>
                        <Link
                          to={detailPath}
                          className="mt-1 block text-lg font-black leading-tight [font-family:var(--pf-font-display)] text-[var(--pf-text)] transition-colors hover:text-[var(--pf-red)]"
                        >
                          {item.title}
                        </Link>
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                        <span className="text-xl font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                          {formatPrice(item.price, item.currency, lang)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={t('shop.cart.removeLabel', { title: item.title })}
                          className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)] transition-colors hover:border-[var(--pf-red)] hover:text-[var(--pf-red)]"
                          style={{ borderColor: 'var(--pf-line)' }}
                        >
                          <FontAwesomeIcon icon={faTrashCan} aria-hidden="true" />
                          {t('shop.cart.remove')}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <aside
                className="rounded-[28px] border p-6 md:p-8 lg:sticky lg:top-24"
                style={{
                  borderColor: 'var(--pf-accent-line)',
                  background: 'var(--pf-panel)',
                  boxShadow: '0 24px 60px var(--pf-card-shadow)',
                }}
              >
                <p className="text-[10px] font-bold uppercase tracking-[0.3em] [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
                  {t('shop.cart.summary')}
                </p>
                <p className="mt-2 text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                  {t('shop.cart.itemsCount', { count })}
                </p>

                <div className="mt-6 space-y-3 border-t pt-5" style={{ borderColor: 'var(--pf-line)' }}>
                  <p className="flex items-center justify-between text-sm [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                    <span>{t('shop.cart.subtotal')}</span>
                    <span>{formatPrice(subtotal, currency, lang)}</span>
                  </p>
                  {coupon && discountAmount > 0 && (
                    <p
                      className="flex items-center justify-between text-sm [font-family:var(--pf-font-body)]"
                      style={{ color: '#15803d' }}
                    >
                      <span>
                        {t('shop.cart.discount')} ({coupon.code})
                      </span>
                      <span>−{formatPrice(discountAmount, currency, lang)}</span>
                    </p>
                  )}
                  <p
                    className="flex items-center justify-between border-t pt-4 text-lg font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)]"
                    style={{ borderColor: 'var(--pf-line)' }}
                  >
                    <span>{t('shop.cart.total')}</span>
                    <span>{formatPrice(total, currency, lang)}</span>
                  </p>
                </div>

                <div className="mt-6">
                  <label
                    htmlFor="cart-coupon-code"
                    className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                  >
                    {t('shop.coupon.label')}
                  </label>
                  {couponStatus === 'applied' && coupon ? (
                    <div
                      className="mt-2 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3"
                      style={{ borderColor: 'rgba(21, 128, 61, 0.35)' }}
                    >
                      <span
                        className="flex items-center gap-2 text-xs font-bold [font-family:var(--pf-font-body)]"
                        style={{ color: '#15803d' }}
                      >
                        <FontAwesomeIcon icon={faTag} aria-hidden="true" />
                        {t('shop.coupon.applied', { code: coupon.code })}
                      </span>
                      <button
                        type="button"
                        onClick={removeCoupon}
                        className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)] hover:text-[var(--pf-red)]"
                      >
                        {t('shop.coupon.remove')}
                      </button>
                    </div>
                  ) : (
                    <div className="mt-2 flex gap-2">
                      <input
                        id="cart-coupon-code"
                        type="text"
                        autoComplete="off"
                        value={couponCode}
                        onChange={(event) => {
                          setCouponCode(event.target.value);
                          if (couponStatus === 'error') {
                            setCouponStatus('idle');
                            setCouponError('');
                          }
                        }}
                        placeholder={t('shop.coupon.placeholder')}
                        className="min-w-0 flex-1 rounded-2xl border bg-transparent px-4 py-3 text-sm uppercase [font-family:var(--pf-font-body)] text-[var(--pf-text)] outline-none transition-colors focus:border-[var(--pf-red)]"
                        style={{ borderColor: couponStatus === 'error' ? 'var(--pf-red)' : 'var(--pf-line)' }}
                      />
                      <button
                        type="button"
                        onClick={applyCoupon}
                        disabled={couponStatus === 'checking' || !couponCode.trim()}
                        className="rounded-2xl border px-4 py-3 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text)] transition-opacity hover:opacity-80 disabled:opacity-40"
                        style={{ borderColor: 'var(--pf-line)' }}
                      >
                        {couponStatus === 'checking' ? t('shop.coupon.applying') : t('shop.coupon.apply')}
                      </button>
                    </div>
                  )}
                  {couponStatus === 'error' && couponError && (
                    <p className="mt-2 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-red)]" role="alert">
                      {couponError}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPurchaseError('');
                    setCheckoutOpen(true);
                  }}
                  disabled={items.length === 0 || buying}
                  className="mt-6 flex w-full items-center justify-center gap-3 rounded-full px-6 py-4 text-[11px] font-black uppercase tracking-widest transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 [font-family:var(--pf-font-body)]"
                  style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
                >
                  {t('shop.checkout.submit')}
                  <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={clearCart}
                  className="mt-3 w-full rounded-full px-4 py-2 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)] transition-colors hover:text-[var(--pf-red)]"
                >
                  {t('shop.cart.clear')}
                </button>

                <p className="mt-5 border-t pt-5 text-[10px] leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]" style={{ borderColor: 'var(--pf-line)' }}>
                  {t('shop.cart.serverNote')}
                </p>
              </aside>
            </div>
          )}
        </div>
      </section>

      {checkoutOpen && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center p-0 sm:items-center sm:p-4">
          <div
            className="absolute inset-0"
            style={{ background: 'rgba(10, 10, 10, 0.55)', backdropFilter: 'blur(6px)' }}
            onClick={closeCheckout}
            aria-hidden="true"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-checkout-title"
            className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[28px] border p-7 sm:rounded-[28px] sm:p-8"
            style={{
              borderColor: 'var(--pf-line)',
              background: 'var(--pf-panel)',
              boxShadow: '0 24px 80px var(--pf-card-shadow)',
            }}
          >
            <button
              type="button"
              onClick={closeCheckout}
              disabled={buying}
              aria-label={t('shop.checkout.close')}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border transition-colors disabled:opacity-40"
              style={{ borderColor: 'var(--pf-line)', color: 'var(--pf-text-soft)' }}
            >
              <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
            </button>

            <p className="text-[10px] font-bold uppercase tracking-[0.3em] [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
              {t('shop.cart.summary')}
            </p>
            <h2
              id="cart-checkout-title"
              className="mt-3 pr-10 text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]"
            >
              {t('shop.cart.checkoutTitle')}
            </h2>
            <p className="mt-2 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              {t('shop.cart.checkoutSubtitle')}
            </p>

            <div
              className="mt-5 flex items-center justify-between rounded-2xl border px-4 py-3"
              style={{ borderColor: 'var(--pf-line)' }}
            >
              <span className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {t('shop.cart.total')}
              </span>
              <span className="text-lg font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                {formatPrice(total, currency, lang)}
              </span>
            </div>

            <form className="mt-5 space-y-4" onSubmit={handleCheckout} noValidate>
              <div>
                <label
                  htmlFor="cart-buyer-name"
                  className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                >
                  {t('shop.checkout.name')}
                </label>
                <input
                  id="cart-buyer-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  value={buyerName}
                  onChange={(event) => setBuyerName(event.target.value)}
                  placeholder={t('shop.checkout.namePlaceholder')}
                  className="mt-2 w-full rounded-2xl border bg-transparent px-4 py-3 text-sm [font-family:var(--pf-font-body)] text-[var(--pf-text)] outline-none transition-colors focus:border-[var(--pf-red)]"
                  style={{ borderColor: 'var(--pf-line)' }}
                />
              </div>

              <div>
                <label
                  htmlFor="cart-buyer-email"
                  className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                >
                  {t('shop.checkout.email')} *
                </label>
                <div className="relative mt-2">
                  <FontAwesomeIcon
                    icon={faEnvelope}
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xs"
                    style={{ color: 'var(--pf-text-soft)' }}
                    aria-hidden="true"
                  />
                  <input
                    id="cart-buyer-email"
                    name="email"
                    type="email"
                    required
                    autoFocus
                    autoComplete="email"
                    value={buyerEmail}
                    onChange={(event) => {
                      setBuyerEmail(event.target.value);
                      if (emailError) setEmailError('');
                    }}
                    placeholder={t('shop.checkout.emailPlaceholder')}
                    aria-invalid={Boolean(emailError)}
                    aria-describedby={emailError ? 'cart-buyer-email-error' : undefined}
                    className="w-full rounded-2xl border bg-transparent py-3 pl-11 pr-4 text-sm [font-family:var(--pf-font-body)] text-[var(--pf-text)] outline-none transition-colors focus:border-[var(--pf-red)]"
                    style={{ borderColor: emailError ? 'var(--pf-red)' : 'var(--pf-line)' }}
                  />
                </div>
                {emailError && (
                  <p
                    id="cart-buyer-email-error"
                    className="mt-2 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-red)]"
                    role="alert"
                  >
                    {emailError}
                  </p>
                )}
              </div>

              <div>
                <label className="flex items-start gap-3 text-[11px] leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(event) => {
                      setConsent(event.target.checked);
                      if (event.target.checked && purchaseError) setPurchaseError('');
                    }}
                    required
                    className="mt-0.5 h-4 w-4 flex-none rounded border-[var(--pf-line)] text-[var(--pf-red)] focus:ring-[var(--pf-red)]"
                  />
                  <span>
                    {t('shop.checkout.consentPrefix')}{' '}
                    <Link
                      to={`/${lang}/cgv`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-[var(--pf-line)] underline-offset-2 hover:text-[var(--pf-red)]"
                    >
                      {t('shop.checkout.consentTerms')}
                    </Link>{' '}
                    {t('shop.checkout.consentAnd')}{' '}
                    <Link
                      to={`/${lang}/confidentialite`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-[var(--pf-line)] underline-offset-2 hover:text-[var(--pf-red)]"
                    >
                      {t('shop.checkout.consentPrivacy')}
                    </Link>
                    .
                  </span>
                </label>
              </div>

              {purchaseError && (
                <p
                  className="text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-red)]"
                  role="alert"
                >
                  {purchaseError}
                </p>
              )}

              <button
                type="submit"
                disabled={buying}
                className="flex w-full items-center justify-center gap-3 rounded-full px-6 py-4 text-[11px] font-black uppercase tracking-widest transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 [font-family:var(--pf-font-body)]"
                style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
              >
                {buying && <FontAwesomeIcon icon={faSpinner} className="animate-spin" aria-hidden="true" />}
                {buying ? t('shop.buying') : t('shop.checkout.submit')}
              </button>

              <p className="flex items-start justify-center gap-2 text-center text-[10px] leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                <FontAwesomeIcon icon={faLock} className="mt-0.5" aria-hidden="true" />
                {t('shop.checkout.securedBy')}
              </p>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default CartPage;
