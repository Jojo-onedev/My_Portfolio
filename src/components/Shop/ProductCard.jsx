import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faClock, faGraduationCap, faLayerGroup } from '@fortawesome/free-solid-svg-icons';
import { formatPrice } from '../../utils/currency';

const ProductCard = ({ product, lang, t }) => {
  const price = formatPrice(product.price, product.currency, lang);
  const oldPrice = product.oldPrice ? formatPrice(product.oldPrice, product.currency, lang) : '';
  const detailPath = `/${lang}/boutique/${product.slug || product.id}`;

  return (
    <Link
      to={detailPath}
      className="group flex h-full flex-col overflow-hidden rounded-[28px] border transition-all duration-300 hover:-translate-y-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
      style={{
        borderColor: 'var(--pf-line)',
        background: 'var(--pf-panel)',
        boxShadow: '0 18px 40px var(--pf-card-shadow)',
        outlineColor: 'var(--pf-red)',
      }}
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
              icon={faGraduationCap}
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
          {t(`shop.levels.${product.level || 'all'}`)}
        </span>
        {product.featured && (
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

        <div className="mt-4 flex flex-wrap gap-4 text-xs font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
          {product.duration && (
            <span className="inline-flex items-center gap-2">
              <FontAwesomeIcon icon={faClock} aria-hidden="true" />
              {product.duration}
            </span>
          )}
          {product.modules ? (
            <span className="inline-flex items-center gap-2">
              <FontAwesomeIcon icon={faLayerGroup} aria-hidden="true" />
              {product.modules} {t('shop.modules')}
            </span>
          ) : null}
        </div>

        <div className="mt-auto flex items-end justify-between gap-4 pt-6">
          <div>
            {oldPrice && (
              <span className="block text-sm line-through [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {oldPrice}
              </span>
            )}
            <span className="block text-2xl font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
              {price || t('shop.comingSoon')}
            </span>
          </div>
          <span
            className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
            style={{ color: 'var(--pf-red)' }}
          >
            {t('shop.view')}
            <FontAwesomeIcon
              icon={faArrowRight}
              className="transition-transform duration-300 group-hover:translate-x-1"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </Link>
  );
};

export default ProductCard;
