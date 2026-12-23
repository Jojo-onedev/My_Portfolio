import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { supabase } from '../../lib/supabaseClient';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faBagShopping,
  faCheck,
  faClock,
  faEnvelope,
  faGraduationCap,
  faLayerGroup,
  faLock,
  faSpinner,
  faTag,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import SEO from '../SEO/SEO';
import RatingStars from './RatingStars';
import { formatPrice } from '../../utils/currency';
import { isSupportedLang } from '../../utils/i18nRouting';
import { useCart } from '../../context/CartContext';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function formatReviewDate(value, lang) {
  try {
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'fr-FR', {
      dateStyle: 'medium',
    }).format(new Date(value));
  } catch {
    return '';
  }
}

const ProductPage = () => {
  const { t, i18n } = useTranslation();
  const { lang: routeLang, slug } = useParams();
  const [searchParams] = useSearchParams();
  const isPreview = searchParams.get('preview') === '1';
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');
  const { addItem, hasItem, openCart } = useCart();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [buying, setBuying] = useState(false);
  const [purchaseError, setPurchaseError] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [buyerName, setBuyerName] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [consent, setConsent] = useState(false);

  const [couponCode, setCouponCode] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [couponStatus, setCouponStatus] = useState('idle');
  const [couponError, setCouponError] = useState('');

  const [waitlistName, setWaitlistName] = useState('');
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [waitlistStatus, setWaitlistStatus] = useState('idle');
  const [waitlistMessage, setWaitlistMessage] = useState('');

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

  useEffect(() => {
    let active = true;

    const loadProducts = async () => {
      setLoading(true);
      setError(false);
      try {
        let list = [];
        if (isPreview) {
          const { data: sessionData } = await supabase.auth.getSession();
          const token = sessionData?.session?.access_token;
          if (token) {
            const res = await fetch('/api/admin/shop/products', {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
              const data = await res.json();
              list = Array.isArray(data.products) ? data.products : [];
            }
          }
        }
        if (!list.length) {
          const res = await fetch('/api/shop/products');
          if (!res.ok) throw new Error('Failed to load products');
          const data = await res.json();
          list = Array.isArray(data.products) ? data.products : [];
        }
        if (active) setProducts(list);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProducts();
    return () => { active = false; };
  }, [isPreview]);

  const product = products.find(
    (item) => item.slug === slug || String(item.id) === String(slug)
  );

  const isBundle = product?.type === 'bundle';
  const isComingSoon = Boolean(product?.comingSoon) || product?.status === 'coming_soon';
  const included = Array.isArray(product?.includes) ? product.includes : [];

  const basePrice = product ? formatPrice(product.price, product.currency, lang) : '';
  const discountedPrice =
    coupon && coupon.discountedPrice != null
      ? formatPrice(coupon.discountedPrice, coupon.currency || product?.currency, lang)
      : '';
  const price = discountedPrice || basePrice;
  const oldPrice = product?.oldPrice ? formatPrice(product.oldPrice, product.currency, lang) : '';
  const buyable = Boolean(product) && Number(product.price) > 0 && !isComingSoon;
  const inCart = product ? hasItem(product.id) : false;

  const applyCoupon = async (event) => {
    event?.preventDefault?.();
    const code = couponCode.trim().toUpperCase();
    if (!product || !code || couponStatus === 'checking') return;

    setCouponStatus('checking');
    setCouponError('');

    try {
      const res = await fetch('/api/checkout/coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, productId: product.id }),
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

  const removeCoupon = () => {
    setCoupon(null);
    setCouponCode('');
    setCouponStatus('idle');
    setCouponError('');
  };

  const handleBuy = async (event) => {
    event?.preventDefault?.();
    if (!product || buying) return;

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
      const res = await fetch('/api/checkout/sebpay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          bundleId: isBundle ? product.id : undefined,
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
        // A fallback payment link cannot apply a promo code, so only use it
        // when no coupon is active.
        if (product.paymentLink && !coupon?.code) {
          window.location.assign(product.paymentLink);
          return;
        }
        throw new Error(data.message || t('shop.checkoutError'));
      }

      window.location.assign(data.checkoutUrl);
    } catch (err) {
      if (product.paymentLink && !coupon?.code) {
        window.location.assign(product.paymentLink);
        return;
      }
      setPurchaseError(err.message || t('shop.checkoutError'));
    } finally {
      setBuying(false);
    }
  };

  const joinWaitlist = async (event) => {
    event?.preventDefault?.();
    const email = waitlistEmail.trim();
    if (!EMAIL_PATTERN.test(email)) {
      setWaitlistStatus('error');
      setWaitlistMessage(t('shop.checkout.emailInvalid'));
      return;
    }

    setWaitlistStatus('sending');
    setWaitlistMessage('');

    try {
      const res = await fetch('/api/shop/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          name: waitlistName.trim(),
          productId: product.id,
          lang,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || t('shop.waitlist.error'));
      setWaitlistStatus('success');
      setWaitlistMessage(
        data.alreadyRegistered ? t('shop.waitlist.already') : (data.message || t('shop.waitlist.success'))
      );
    } catch (err) {
      setWaitlistStatus('error');
      setWaitlistMessage(err.message || t('shop.waitlist.error'));
    }
  };

  if (loading) {
    return (
      <section className="portfolio-about py-20">
        <div className="portfolio-container">
          <div
            className="mx-auto h-[420px] max-w-5xl animate-pulse rounded-[32px] border"
            style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
            aria-hidden="true"
          />
        </div>
      </section>
    );
  }

  if (error || !product) {
    return (
      <section className="portfolio-about py-20">
        <SEO noindex />
        <div className="portfolio-container">
          <div
            className="mx-auto max-w-xl rounded-[28px] border p-12 text-center"
            style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
          >
            <div
              className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-[22px]"
              style={{ background: 'var(--pf-accent-soft)', color: 'var(--pf-red)' }}
            >
              <FontAwesomeIcon icon={faGraduationCap} className="text-2xl" aria-hidden="true" />
            </div>
            <p className="text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              {error ? t('shop.loadError') : t('shop.notFound')}
            </p>
            <Link
              to={`/${lang}/boutique`}
              className="mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
              style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
            >
              <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
              {t('shop.back')}
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const meta = [
    isBundle && included.length
      ? { icon: faLayerGroup, label: `${included.length} ${t('shop.includedCourses')}` }
      : null,
    !isBundle && product.level && { icon: faGraduationCap, label: t(`shop.levels.${product.level}`) },
    product.duration && { icon: faClock, label: product.duration },
    product.modules && { icon: faLayerGroup, label: `${product.modules} ${t('shop.modules')}` },
  ].filter(Boolean);
  const highlights = Array.isArray(product.highlights) ? product.highlights : [];
  const rating =
    product.rating && Number(product.rating.count) > 0 && Number(product.rating.average) > 0
      ? product.rating
      : null;
  const reviews = !isBundle && Array.isArray(product.reviews) ? product.reviews : [];
  const productFaq = Array.isArray(product.faq)
    ? product.faq.filter((item) => item?.question && item?.answer)
    : [];
  const faqItems =
    productFaq.length > 0
      ? productFaq
      : [
          { question: t('shop.faq.default.access.q'), answer: t('shop.faq.default.access.a') },
          { question: t('shop.faq.default.payment.q'), answer: t('shop.faq.default.payment.a') },
          { question: t('shop.faq.default.installments.q'), answer: t('shop.faq.default.installments.a') },
        ];

  return (
    <>
      <SEO
        title={product.title}
        description={product.subtitle || product.description || t('shop.description')}
        image={product.image || undefined}
        type="product"
        product={product}
        noindex={isPreview}
      />

      <section className="portfolio-about py-16 md:py-20">
        <div className="portfolio-container">
          {isPreview ? (
            <div className="mb-6 rounded-2xl border border-[rgba(180,83,9,0.35)] bg-[rgba(180,83,9,0.08)] px-4 py-3 text-xs font-bold uppercase tracking-widest text-[#b45309] [font-family:var(--pf-font-body)]">
              Aperçu admin — ce produit peut ne pas être public.
            </div>
          ) : null}
          <Link
            to={`/${lang}/boutique`}
            className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)] transition-colors hover:text-[var(--pf-red)]"
          >
            <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
            {t('shop.back')}
          </Link>

          <div className="mt-8 grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
            <div>
              <div
                className="relative overflow-hidden rounded-[32px] border"
                style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
              >
                {product.image ? (
                  <img
                    src={product.image}
                    alt={product.title}
                    className="aspect-[16/10] w-full object-cover"
                  />
                ) : (
                  <div
                    className="flex aspect-[16/10] w-full items-center justify-center"
                    style={{ background: 'linear-gradient(135deg, var(--pf-accent-soft), transparent 70%)' }}
                  >
                    <FontAwesomeIcon
                      icon={faGraduationCap}
                      className="text-6xl"
                      style={{ color: 'var(--pf-red)' }}
                      aria-hidden="true"
                    />
                  </div>
                )}
                {(isBundle || isComingSoon) && (
                  <span
                    className="absolute left-5 top-5 rounded-full px-4 py-2 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                    style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
                  >
                    {isComingSoon ? t('shop.comingSoonBadge') : t('shop.bundleBadge')}
                  </span>
                )}
              </div>

              <div className="mt-8 flex flex-wrap gap-3">
                {meta.map((item) => (
                  <span
                    key={item.label}
                    className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                    style={{ borderColor: 'var(--pf-line)' }}
                  >
                    <FontAwesomeIcon icon={item.icon} aria-hidden="true" />
                    {item.label}
                  </span>
                ))}
                {product.format && (
                  <span
                    className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                    style={{ borderColor: 'var(--pf-line)' }}
                  >
                    {product.format}
                  </span>
                )}
              </div>

              <h1 className="mt-8 text-4xl font-black uppercase leading-[1.05] tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-5xl">
                {product.title}
              </h1>

              {product.subtitle && (
                <p className="mt-4 text-xl leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
                  {product.subtitle}
                </p>
              )}

              {rating && (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <RatingStars rating={rating.average} count={rating.count} size="lg" />
                  <span className="text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                    {t('shop.reviews.average', { rating: rating.average })} ·{' '}
                    {t('shop.reviews.count', { count: rating.count })}
                  </span>
                </div>
              )}

              {product.description && (
                <p className="mt-6 whitespace-pre-line text-base leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                  {product.description}
                </p>
              )}

              {included.length > 0 && (
                <div className="mt-12">
                  <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                    {t('shop.includes')}
                  </h2>
                  <ul className="mt-6 space-y-3">
                    {included.map((item) => (
                      <li key={item.id || item.slug}>
                        <Link
                          to={`/${lang}/boutique/${item.slug || item.id}`}
                          className="flex items-center gap-4 rounded-2xl border p-4 text-sm font-bold [font-family:var(--pf-font-body)] text-[var(--pf-text)] transition-colors hover:border-[var(--pf-red)]"
                          style={{ borderColor: 'var(--pf-line)' }}
                        >
                          <span
                            className="flex h-8 w-8 flex-none items-center justify-center rounded-full"
                            style={{ background: 'var(--pf-accent-soft)', color: 'var(--pf-red)' }}
                            aria-hidden="true"
                          >
                            <FontAwesomeIcon icon={faCheck} className="text-[11px]" />
                          </span>
                          <span className="min-w-0 flex-1 truncate">{item.title}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {highlights.length > 0 && (
                <div className="mt-12">
                  <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                    {t('shop.program')}
                  </h2>
                  <ul className="mt-6 space-y-4">
                    {highlights.map((item, index) => (
                      <li
                        key={`${item}-${index}`}
                        className="flex items-start gap-4 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                      >
                        <span
                          className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full"
                          style={{ background: 'var(--pf-accent-soft)', color: 'var(--pf-red)' }}
                          aria-hidden="true"
                        >
                          <FontAwesomeIcon icon={faCheck} className="text-[10px]" />
                        </span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-12 rounded-[28px] border p-6" style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}>
                <h2 className="text-xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                  Garantie
                </h2>
                <p className="mt-3 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                  Satisfait ou remboursé sous 7 jours. Si la formation ne te convient pas, contacte-moi et je te rembourse intégralement.
                </p>
              </div>

              <div className="mt-12">
                <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                  {t('shop.faq.title')}
                </h2>
                <div className="mt-6 space-y-4">
                  {faqItems.map((item) => (
                    <details key={item.question} className="rounded-2xl border p-4" style={{ borderColor: 'var(--pf-line)' }}>
                      <summary className="cursor-pointer text-sm font-bold [font-family:var(--pf-font-body)] text-[var(--pf-text)]">{item.question}</summary>
                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">{item.answer}</p>
                    </details>
                  ))}
                </div>
              </div>

              {reviews.length > 0 && (
                <div className="mt-12">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                        {t('shop.reviews.title')}
                      </h2>
                      <p className="mt-2 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                        {t('shop.reviews.subtitle')}
                      </p>
                    </div>
                    {rating && (
                      <div className="flex items-center gap-2">
                        <RatingStars rating={rating.average} />
                        <span className="text-xs font-bold [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                          {t('shop.reviews.average', { rating: rating.average })}
                        </span>
                      </div>
                    )}
                  </div>

                  <ul className="mt-6 space-y-4">
                    {reviews.map((review) => (
                      <li
                        key={review.id}
                        className="rounded-2xl border p-5"
                        style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-ink)' }}
                      >
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <RatingStars rating={review.rating} />
                          <span className="text-sm font-bold [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                            {review.author || t('shop.reviews.verifiedBuyer')}
                          </span>
                          <span
                            className="rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                            style={{ background: 'rgba(21, 128, 61, 0.1)', color: '#15803d' }}
                          >
                            {t('shop.reviews.verified')}
                          </span>
                          {review.createdAt && (
                            <span className="text-[10px] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                              {formatReviewDate(review.createdAt, lang)}
                            </span>
                          )}
                        </div>
                        {review.comment && (
                          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                            {review.comment}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <aside
              className="rounded-[32px] border p-8 lg:sticky lg:top-24"
              style={{
                borderColor: 'var(--pf-line)',
                background: 'var(--pf-panel)',
                boxShadow: '0 24px 60px var(--pf-card-shadow)',
              }}
            >
              {isComingSoon ? (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.3em] [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
                    {t('shop.comingSoonBadge')}
                  </p>
                  <h2 className="mt-3 text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                    {t('shop.waitlist.title')}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                    {t('shop.waitlist.description')}
                  </p>

                  {waitlistStatus === 'success' ? (
                    <p
                      className="mt-6 rounded-2xl border px-4 py-3 text-sm leading-relaxed [font-family:var(--pf-font-body)]"
                      style={{ borderColor: 'rgba(21, 128, 61, 0.3)', color: '#15803d' }}
                      role="status"
                    >
                      {waitlistMessage || t('shop.waitlist.success')}
                    </p>
                  ) : (
                    <form className="mt-6 space-y-3" onSubmit={joinWaitlist} noValidate>
                      <input
                        type="text"
                        autoComplete="name"
                        value={waitlistName}
                        onChange={(event) => setWaitlistName(event.target.value)}
                        placeholder={t('shop.waitlist.name')}
                        className="w-full rounded-2xl border bg-transparent px-4 py-3 text-sm [font-family:var(--pf-font-body)] text-[var(--pf-text)] outline-none transition-colors focus:border-[var(--pf-red)]"
                        style={{ borderColor: 'var(--pf-line)' }}
                      />
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={waitlistEmail}
                        onChange={(event) => {
                          setWaitlistEmail(event.target.value);
                          if (waitlistStatus === 'error') {
                            setWaitlistStatus('idle');
                            setWaitlistMessage('');
                          }
                        }}
                        placeholder={t('shop.waitlist.email')}
                        className="w-full rounded-2xl border bg-transparent px-4 py-3 text-sm [font-family:var(--pf-font-body)] text-[var(--pf-text)] outline-none transition-colors focus:border-[var(--pf-red)]"
                        style={{ borderColor: waitlistStatus === 'error' ? 'var(--pf-red)' : 'var(--pf-line)' }}
                      />
                      <button
                        type="submit"
                        disabled={waitlistStatus === 'sending'}
                        className="flex w-full items-center justify-center gap-3 rounded-full px-6 py-4 text-[11px] font-black uppercase tracking-widest transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 [font-family:var(--pf-font-body)]"
                        style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
                      >
                        {waitlistStatus === 'sending' && (
                          <FontAwesomeIcon icon={faSpinner} className="animate-spin" aria-hidden="true" />
                        )}
                        {waitlistStatus === 'sending' ? t('shop.waitlist.sending') : t('shop.waitlist.submit')}
                      </button>
                      {waitlistStatus === 'error' && waitlistMessage && (
                        <p className="text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-red)]" role="alert">
                          {waitlistMessage}
                        </p>
                      )}
                    </form>
                  )}

                  <p className="mt-6 flex items-start gap-3 text-[11px] leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                    <FontAwesomeIcon icon={faEnvelope} className="mt-0.5" aria-hidden="true" />
                    {t('shop.waitlist.hint')}
                  </p>
                </div>
              ) : (
                <>
                  {rating && (
                    <div className="mb-4 flex items-center gap-2">
                      <RatingStars rating={rating.average} count={rating.count} />
                      <span className="text-[11px] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                        {t('shop.reviews.average', { rating: rating.average })} ·{' '}
                        {t('shop.reviews.count', { count: rating.count })}
                      </span>
                    </div>
                  )}

                  <p className="text-[10px] font-bold uppercase tracking-[0.3em] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                    {t('shop.price')}
                  </p>

                  <div className="mt-3 flex items-end gap-3">
                    <span className="text-4xl font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                      {price || t('shop.comingSoon')}
                    </span>
                    {(oldPrice || (coupon && !discountedPrice)) && !coupon && oldPrice && (
                      <span className="mb-1 text-lg line-through [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                        {oldPrice}
                      </span>
                    )}
                  </div>

                  {coupon && discountedPrice && (
                    <p className="mt-2 text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      <span className="line-through">{basePrice}</span>{' '}
                      <span className="font-bold" style={{ color: '#15803d' }}>
                        −{formatPrice(Math.round(product.price - coupon.discountedPrice), product.currency, lang)}
                      </span>
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setPurchaseError('');
                      setCheckoutOpen(true);
                    }}
                    disabled={!buyable || buying}
                    className="mt-8 flex w-full items-center justify-center gap-3 rounded-full px-6 py-4 text-[11px] font-black uppercase tracking-widest transition-all [font-family:var(--pf-font-body)] disabled:cursor-not-allowed disabled:opacity-50"
                    style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
                  >
                    {buying && <FontAwesomeIcon icon={faSpinner} className="animate-spin" aria-hidden="true" />}
                    {buying ? t('shop.buying') : t('shop.buy')}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      addItem(product);
                      openCart();
                    }}
                    disabled={!buyable}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border px-6 py-3.5 text-[10px] font-black uppercase tracking-widest transition-colors disabled:cursor-not-allowed disabled:opacity-50 [font-family:var(--pf-font-body)]"
                    style={{
                      borderColor: inCart ? 'var(--pf-red)' : 'var(--pf-line)',
                      background: inCart ? 'var(--pf-accent-soft)' : 'transparent',
                      color: inCart ? 'var(--pf-red)' : 'var(--pf-text)',
                    }}
                  >
                    <FontAwesomeIcon icon={inCart ? faCheck : faBagShopping} aria-hidden="true" />
                    {inCart ? t('shop.cart.inCart') : t('shop.cart.add')}
                  </button>

                  {inCart && (
                    <button
                      type="button"
                      onClick={openCart}
                      className="mt-3 block w-full text-center text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)] underline decoration-[var(--pf-line)] underline-offset-4 transition-colors hover:text-[var(--pf-red)]"
                    >
                      {t('shop.cart.viewCart')}
                    </button>
                  )}

                  {purchaseError && (
                    <p className="mt-4 text-center text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-red)]" role="alert">
                      {purchaseError}
                    </p>
                  )}

                  <div className="mt-6 space-y-3 border-t pt-6" style={{ borderColor: 'var(--pf-line)' }}>
                    <p className="flex items-start gap-3 text-[11px] leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      <FontAwesomeIcon icon={faLock} className="mt-0.5" aria-hidden="true" />
                      {t('shop.securePayment')}
                    </p>
                    <p className="flex items-start gap-3 text-[11px] leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                      <FontAwesomeIcon icon={faCheck} className="mt-0.5" aria-hidden="true" />
                      {t('shop.instantAccess')}
                    </p>
                  </div>
                </>
              )}
            </aside>
          </div>
        </div>
      </section>

      {/* Sticky mobile buy bar */}
      {buyable && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-[var(--pf-panel)] p-3 md:hidden" style={{ borderColor: 'var(--pf-line)' }}>
          <div className="flex items-center justify-between gap-3">
            <span className="text-lg font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)]">{price}</span>
            <button
              type="button"
              onClick={() => {
                addItem(product);
                openCart();
              }}
              aria-label={`${inCart ? t('shop.cart.inCart') : t('shop.cart.add')} — ${product.title}`}
              className="flex h-11 w-11 flex-none items-center justify-center rounded-full border"
              style={{
                borderColor: inCart ? 'var(--pf-red)' : 'var(--pf-line)',
                color: inCart ? 'var(--pf-red)' : 'var(--pf-text)',
              }}
            >
              <FontAwesomeIcon icon={inCart ? faCheck : faBagShopping} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => { setPurchaseError(''); setCheckoutOpen(true); }}
              disabled={buying}
              className="flex-1 rounded-full px-6 py-3 text-[11px] font-black uppercase tracking-widest [font-family:var(--pf-font-body)]"
              style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
            >
              {t('shop.buy')}
            </button>
          </div>
        </div>
      )}

      {checkoutOpen && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center p-0 sm:items-center sm:p-4">
          <div
            className="absolute inset-0"
            style={{ background: 'rgba(10, 10, 10, 0.55)', backdropFilter: 'blur(6px)' }}
            onClick={() => {
              if (!buying) setCheckoutOpen(false);
            }}
            aria-hidden="true"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="checkout-title"
            className="relative w-full max-w-md rounded-t-[28px] border p-7 sm:rounded-[28px] sm:p-8"
            style={{
              borderColor: 'var(--pf-line)',
              background: 'var(--pf-panel)',
              boxShadow: '0 24px 80px var(--pf-card-shadow)',
            }}
          >
            <button
              type="button"
              onClick={() => setCheckoutOpen(false)}
              disabled={buying}
              aria-label={t('shop.checkout.close')}
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border transition-colors disabled:opacity-40"
              style={{ borderColor: 'var(--pf-line)', color: 'var(--pf-text-soft)' }}
            >
              <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
            </button>

            <p className="text-[10px] font-bold uppercase tracking-[0.3em] [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
              {product.title}
            </p>
            <h2
              id="checkout-title"
              className="mt-3 pr-10 text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]"
            >
              {t('shop.checkout.title')}
            </h2>
            <p className="mt-2 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              {t('shop.checkout.subtitle')}
            </p>

            <div
              className="mt-5 flex items-center justify-between rounded-2xl border px-4 py-3"
              style={{ borderColor: 'var(--pf-line)' }}
            >
              <span className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {t('shop.price')}
              </span>
              <span className="text-right">
                {coupon && discountedPrice && (
                  <span className="mr-2 text-xs line-through [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                    {basePrice}
                  </span>
                )}
                <span className="text-lg font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                  {coupon && discountedPrice ? discountedPrice : price}
                </span>
              </span>
            </div>

            <form className="mt-5 space-y-4" onSubmit={handleBuy} noValidate>
              <div>
                <label
                  htmlFor="buyer-name"
                  className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                >
                  {t('shop.checkout.name')}
                </label>
                <input
                  id="buyer-name"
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
                  htmlFor="buyer-email"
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
                    id="buyer-email"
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
                    aria-describedby={emailError ? 'buyer-email-error' : undefined}
                    className="w-full rounded-2xl border bg-transparent py-3 pl-11 pr-4 text-sm [font-family:var(--pf-font-body)] text-[var(--pf-text)] outline-none transition-colors focus:border-[var(--pf-red)]"
                    style={{ borderColor: emailError ? 'var(--pf-red)' : 'var(--pf-line)' }}
                  />
                </div>
                {emailError && (
                  <p
                    id="buyer-email-error"
                    className="mt-2 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-red)]"
                    role="alert"
                  >
                    {emailError}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="coupon-code"
                  className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                >
                  {t('shop.coupon.label')}
                </label>

                {couponStatus === 'applied' && coupon ? (
                  <div
                    className="mt-2 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3"
                    style={{ borderColor: 'rgba(21, 128, 61, 0.35)' }}
                  >
                    <span className="flex items-center gap-2 text-xs font-bold [font-family:var(--pf-font-body)]" style={{ color: '#15803d' }}>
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
                    <div className="relative flex-1">
                      <FontAwesomeIcon
                        icon={faTag}
                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xs"
                        style={{ color: 'var(--pf-text-soft)' }}
                        aria-hidden="true"
                      />
                      <input
                        id="coupon-code"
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
                        className="w-full rounded-2xl border bg-transparent py-3 pl-11 pr-4 text-sm uppercase [font-family:var(--pf-font-body)] text-[var(--pf-text)] outline-none transition-colors focus:border-[var(--pf-red)]"
                        style={{ borderColor: couponStatus === 'error' ? 'var(--pf-red)' : 'var(--pf-line)' }}
                      />
                    </div>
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

export default ProductPage;
