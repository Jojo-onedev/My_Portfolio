import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBagShopping } from '@fortawesome/free-solid-svg-icons';
import { useCart } from '../../context/CartContext';

const CartButton = ({ className = '' }) => {
  const { t } = useTranslation();
  const { count, openCart } = useCart();
  const label = count > 0 ? `${t('header.cart')} (${count})` : t('header.cart');

  return (
    <button
      type="button"
      onClick={openCart}
      className={`portfolio-nav-cart ${className}`.trim()}
      aria-label={label}
      title={label}
      aria-haspopup="dialog"
    >
      <FontAwesomeIcon icon={faBagShopping} aria-hidden="true" />
      {count > 0 && (
        <span key={count} className="portfolio-cart-count" aria-hidden="true">
          {count}
        </span>
      )}
    </button>
  );
};

export default CartButton;
