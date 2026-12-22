import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBagShopping } from '@fortawesome/free-solid-svg-icons';
import { useCart } from '../../context/CartContext';
import { isSupportedLang, localizePath } from '../../utils/i18nRouting';

const CartButton = ({ className = '' }) => {
  const { t, i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');
  const { count } = useCart();
  const label = count > 0 ? `${t('header.cart')} (${count})` : t('header.cart');

  return (
    <Link
      to={localizePath('/panier', lang)}
      className={`portfolio-nav-cart ${className}`.trim()}
      aria-label={label}
      title={label}
    >
      <FontAwesomeIcon icon={faBagShopping} aria-hidden="true" />
      {count > 0 && (
        <span className="portfolio-cart-count" aria-hidden="true">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
};

export default CartButton;
