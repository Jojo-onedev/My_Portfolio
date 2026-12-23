import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowRight,
  faBagShopping,
  faCheck,
  faClock,
  faGraduationCap,
  faLayerGroup,
  faTag,
} from '@fortawesome/free-solid-svg-icons';
import { formatPrice } from '../../utils/currency';
import { useCart } from '../../context/CartContext';
import RatingStars from './RatingStars';

const ProductCard = ({ product, lang, t }) => {
  const { addItem, hasItem, openCart } = useCart();
  const price = formatPrice(product.price, product.currency, lang);
  const oldPrice = product.oldPrice ? formatPrice(product.oldPrice, product.currency, lang) : '';
  const detailPath = `/${lang}/boutique/${product.slug || product.id}`;
  const isBundle = product.type === 'bundle';
  const isComingSoon = Boolean(product.comingSoon) || product.status === 'coming_soon';
  const includedCount = Array.isArray(product.includes) ? product.includes.length : 0;
  const inCart = hasItem(product.id);
  const rating =
    !isBundle && product.rating && Number(product.rating.count) > 0 && Number(product.rating.average) > 0
      ? product.rating
      : null;

  return (
    <article
      className="group flex h-full flex-col overflow-hidden rounded-[28px] border transition-all duration-300 hover:-translate-y-2"
      style={{
        borderColor: 'var(--pf-line)',
        background: 'var(--pf-panel)',
        boxShadow: '0 18px 40px var(--pf-card-shadow)',
      }}
    >
      <Link
        to={detailPath}
        className="flex flex-1 flex-col focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
        style={{ outlineColor: 'var(--pf-red)' }}
      >
        <div className="relative aspect-[16/10] overflow-hidden">
          {product.image ? (
            <img
              src={product.image}
              alt={product.title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center"
              style={{
                background: 'linear-gradient(135deg, var(--pf-accent-soft), transparent 70%), var(--pf-ink)',
              }}
            >
              <FontAwesomeIcon
                icon={isBundle ? faLayerGroup : faGraduationCap}
                className="text-5xl"
                style={{ color: 'var(--pf-red)' }}
                aria-hidden="true"
              />
            </div>
          )}
          <span
            className="absolute left-4 top-4 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-widest"
            style={{
              background: 'var(--pf-panel)',
              color: 'var(--pf-red)',
              border: '1px solid var(--pf-accent-line)',
            }}
          >
            {isComingSoon
              ? t('shop.comingSoonBadge')
              : isBundle
                ? t('shop.bundleBadge')
                : t(`shop.levels.${product.level || 'all'}`)}
          </span>
          {product.featured && !isComingSoon && (
            <span
              className="absolute right-4 top-4 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-widest"
              style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
            >
              {t('shop.featured')}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col p-6">
          <h3 className="text-xl font-black leading-tight [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
            {product.title}
          </h3>
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
            {product.subtitle || product.description}
          </p>

          {rating && (
            <div className="mt-3 flex items-center gap-2">
              <RatingStars rating={rating.average} />
              <span className="text-[10px] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {t('shop.reviews.average', { rating: rating.average })} ·{' '}
                {t('shop.reviews.count', { count: rating.count })}
              </span>
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-4 text-xs font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
            {isBundle && includedCount > 0 && (
              <span className="inline-flex items-center gap-2">
                <FontAwesomeIcon icon={faLayerGroup} aria-hidden="true" />
                {includedCount} {t('shop.includedCourses')}
              </span>
            )}
            {!isBundle && product.duration && (
              <span className="inline-flex items-center gap-2">
                <FontAwesomeIcon icon={faClock} aria-hidden="true" />
                {product.duration}
              </span>
            )}
            {!isBundle && product.modules ? (
              <span className="inline-flex items-center gap-2">
                <FontAwesomeIcon icon={faLayerGroup} aria-hidden="true" />
                {product.modules} {t('shop.modules')}
              </span>
            ) : null}
            {!isBundle && product.level ? (
              <span className="inline-flex items-center gap-2">
                <FontAwesomeIcon icon={faTag} aria-hidden="true" />
                {t(`shop.levels.${product.level}`)}
              </span>
            ) : null}
          </div>

          <div className="mt-auto flex items-end justify-between gap-4 pt-6">
            <div>
              {oldPrice && !isComingSoon && (
                <span className="block text-sm line-through [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                  {oldPrice}
                </span>
              )}
              <span className="block text-2xl font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                {isComingSoon ? t('shop.comingSoon') : price}
              </span>
            </div>
            <span
              className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
              style={{ color: 'var(--pf-red)' }}
            >
              {isComingSoon ? t('shop.waitlist.submit') : t('shop.view')}
              <FontAwesomeIcon
                icon={faArrowRight}
                className="transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </span>
          </div>
        </div>
      </Link>

      {!isComingSoon && (
        <div className="px-6 pb-6">
          <button
            type="button"
            onClick={() => {
              addItem(product);
              openCart();
            }}
            aria-label={`${inCart ? t('shop.cart.inCart') : t('shop.cart.add')} — ${product.title}`}
            className="flex w-full items-center justify-center gap-2 rounded-full border px-5 py-3 text-[10px] font-black uppercase tracking-widest transition-colors [font-family:var(--pf-font-body)]"
            style={{
              borderColor: inCart ? 'var(--pf-red)' : 'var(--pf-line)',
              background: inCart ? 'var(--pf-accent-soft)' : 'transparent',
              color: inCart ? 'var(--pf-red)' : 'var(--pf-text)',
            }}
          >
            <FontAwesomeIcon icon={inCart ? faCheck : faBagShopping} aria-hidden="true" />
            {inCart ? t('shop.cart.inCart') : t('shop.cart.add')}
          </button>
        </div>
      )}
    </article>
  );
};

export default ProductCard;
