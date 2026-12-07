import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faCheck,
  faClock,
  faGraduationCap,
  faLayerGroup,
  faLock,
  faSpinner,
} from '@fortawesome/free-solid-svg-icons';
import SEO from '../SEO/SEO';
import { formatPrice } from '../../utils/currency';
import { isSupportedLang } from '../../utils/i18nRouting';

const ProductPage = () => {
  const { t, i18n } = useTranslation();
  const { lang: routeLang, slug } = useParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [buying, setBuying] = useState(false);
  const [purchaseError, setPurchaseError] = useState('');

  useEffect(() => {
    let active = true;

    const loadProducts = async () => {
      setLoading(true);
      setError(false);
      try {
        const res = await fetch('/api/shop/products');
        if (!res.ok) throw new Error('Failed to load products');
        const data = await res.json();
        if (active) setProducts(Array.isArray(data.products) ? data.products : []);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProducts();
    return () => { active = false; };
  }, []);

  const product = products.find(
    (item) => item.slug === slug || String(item.id) === String(slug)
  );

  const price = product ? formatPrice(product.price, product.currency, lang) : '';
  const oldPrice = product?.oldPrice ? formatPrice(product.oldPrice, product.currency, lang) : '';
  const buyable = Boolean(product) && Number(product.price) > 0;

  const handleBuy = async () => {
    if (!product || buying) return;
    setPurchaseError('');
    setBuying(true);

    try {
      const res = await fetch('/api/checkout/sebpay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: product.id, lang }),
      });

      let data = {};
      try { data = await res.json(); } catch { data = {}; }

      if (!res.ok || !data.checkoutUrl) {
        if (product.paymentLink) {
          window.location.assign(product.paymentLink);
          return;
        }
        throw new Error(data.message || t('shop.checkoutError'));
      }

      window.location.assign(data.checkoutUrl);
    } catch (err) {
      if (product.paymentLink) {
        window.location.assign(product.paymentLink);
        return;
      }
      setPurchaseError(err.message || t('shop.checkoutError'));
    } finally {
      setBuying(false);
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
    product.level && { icon: faGraduationCap, label: t(`shop.levels.${product.level}`) },
    product.duration && { icon: faClock, label: product.duration },
    product.modules && { icon: faLayerGroup, label: `${product.modules} ${t('shop.modules')}` },
  ].filter(Boolean);
  const highlights = Array.isArray(product.highlights) ? product.highlights : [];

  return (
    <>
      <SEO
        title={product.title}
        description={product.subtitle || product.description || t('shop.description')}
        image={product.image || '/logo.png'}
        type="article"
      />

      <section className="portfolio-about py-16 md:py-20">
        <div className="portfolio-container">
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
                className="overflow-hidden rounded-[32px] border"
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

              {product.description && (
                <p className="mt-6 whitespace-pre-line text-base leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                  {product.description}
                </p>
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
            </div>

            <aside
              className="rounded-[32px] border p-8 lg:sticky lg:top-24"
              style={{
                borderColor: 'var(--pf-line)',
                background: 'var(--pf-panel)',
                boxShadow: '0 24px 60px var(--pf-card-shadow)',
              }}
            >
              <p className="text-[10px] font-bold uppercase tracking-[0.3em] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {t('shop.price')}
              </p>

              <div className="mt-3 flex items-end gap-3">
                <span className="text-4xl font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                  {price || t('shop.comingSoon')}
                </span>
                {oldPrice && (
                  <span className="mb-1 text-lg line-through [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                    {oldPrice}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleBuy}
                disabled={!buyable || buying}
                className="mt-8 flex w-full items-center justify-center gap-3 rounded-full px-6 py-4 text-[11px] font-black uppercase tracking-widest transition-all [font-family:var(--pf-font-body)] disabled:cursor-not-allowed disabled:opacity-50"
                style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
              >
                {buying && <FontAwesomeIcon icon={faSpinner} className="animate-spin" aria-hidden="true" />}
                {buying ? t('shop.buying') : t('shop.buy')}
              </button>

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
            </aside>
          </div>
        </div>
      </section>
    </>
  );
};

export default ProductPage;
