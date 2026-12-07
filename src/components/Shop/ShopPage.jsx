import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGraduationCap } from '@fortawesome/free-solid-svg-icons';
import ParticleWord from '../ParticleWord/ParticleWord';
import SEO from '../SEO/SEO';
import ProductCard from './ProductCard';
import { isSupportedLang } from '../../utils/i18nRouting';

const LEVEL_ORDER = ['beginner', 'intermediate', 'advanced'];

const ShopPage = () => {
  const { t, i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');
  const isEnglish = lang === 'en';
  const reduceMotion = useReducedMotion();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [level, setLevel] = useState('all');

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

  const levels = useMemo(() => {
    const available = new Set(products.map((product) => product.level).filter(Boolean));
    return ['all', ...LEVEL_ORDER.filter((item) => available.has(item))];
  }, [products]);

  const visibleProducts = useMemo(() => {
    const filtered = level === 'all'
      ? products
      : products.filter((product) => product.level === level);

    // Featured courses first, then the admin-defined order.
    return [...filtered].sort(
      (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured))
    );
  }, [products, level]);

  const intro = (
    <div className="portfolio-section-intro mx-auto text-center">
      <ParticleWord
        word={isEnglish ? 'SHOP' : 'BOUTIQUE'}
        className="portfolio-section-word mx-auto"
      />
      <h1 className="text-4xl md:text-5xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
        {t('shop.heading')}
      </h1>
      <p className="mx-auto mt-4 max-w-2xl text-lg leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
        {t('shop.description')}
      </p>
    </div>
  );

  return (
    <>
      <SEO
        title={t('shop.title')}
        description={t('shop.description')}
        type="website"
      />

      <section className="portfolio-about py-20">
        <div className="portfolio-container">
          {intro}

          {levels.length > 1 && (
            <div className="mt-10 flex flex-wrap justify-center gap-3">
              {levels.map((item) => {
                const isActive = level === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setLevel(item)}
                    className="rounded-full px-5 py-2 text-[11px] font-bold uppercase tracking-widest transition-all [font-family:var(--pf-font-body)]"
                    style={{
                      background: isActive ? 'var(--pf-red)' : 'transparent',
                      color: isActive ? 'var(--pf-on-red)' : 'var(--pf-text-soft)',
                      border: `1px solid ${isActive ? 'var(--pf-red)' : 'var(--pf-line)'}`,
                    }}
                    aria-pressed={isActive}
                  >
                    {item === 'all' ? t('shop.all') : t(`shop.levels.${item}`)}
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-12">
            {loading ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((item) => (
                  <div
                    key={item}
                    className="h-[360px] animate-pulse rounded-[28px] border"
                    style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
                    aria-hidden="true"
                  />
                ))}
              </div>
            ) : error ? (
              <div
                className="mx-auto max-w-xl rounded-[28px] border p-10 text-center"
                style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
              >
                <p className="text-sm font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
                  {t('shop.loadError')}
                </p>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="mt-6 rounded-full px-6 py-3 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                  style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
                >
                  {t('shop.retry')}
                </button>
              </div>
            ) : visibleProducts.length === 0 ? (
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
                  {t('shop.empty')}
                </p>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {visibleProducts.map((product, index) => (
                  <motion.div
                    key={product.id || product.slug || index}
                    initial={reduceMotion ? false : { opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: reduceMotion ? 0 : 0.5, delay: reduceMotion ? 0 : index * 0.06 }}
                  >
                    <ProductCard product={product} lang={lang} t={t} />
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
};

export default ShopPage;
