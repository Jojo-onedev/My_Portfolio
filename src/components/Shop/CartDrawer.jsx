import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faArrowRight,
  faBagShopping,
  faLock,
  faTrashCan,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { formatPrice } from '../../utils/currency';
import { isSupportedLang, localizePath } from '../../utils/i18nRouting';
import { useCart } from '../../context/CartContext';

const CartDrawer = () => {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const { items, count, subtotal, isOpen, removeItem, closeCart } = useCart();
  const drawerRef = useRef(null);
  const closeButtonRef = useRef(null);

  const routeSegment = location.pathname.split('/')[1];
  const lang = isSupportedLang(routeSegment)
    ? routeSegment
    : i18n.language?.startsWith('en')
      ? 'en'
      : 'fr';
  const currency = items[0]?.currency || 'XOF';

  // Close the drawer whenever the visitor navigates to another page.
  useEffect(() => {
    closeCart();
  }, [location.pathname, closeCart]);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return undefined;

    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        closeCart();
        return;
      }
      if (event.key !== 'Tab') return;
      const drawer = drawerRef.current;
      if (!drawer) return;
      const focusable = drawer.querySelectorAll(
        'a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 60);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [isOpen, closeCart]);

  const panelMotion = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { x: '100%' },
        animate: { x: 0 },
        exit: { x: '100%' },
      };

  const panelTransition = reduceMotion
    ? { duration: 0.15 }
    : { type: 'spring', stiffness: 330, damping: 36, mass: 0.9 };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="portfolio-cart-drawer-root">
          <motion.div
            className="portfolio-cart-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.12 : 0.28, ease: 'easeOut' }}
            onClick={closeCart}
            aria-hidden="true"
          />

          <motion.aside
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-drawer-title"
            className="portfolio-cart-drawer"
            initial={panelMotion.initial}
            animate={panelMotion.animate}
            exit={panelMotion.exit}
            transition={panelTransition}
          >
            <header className="portfolio-cart-drawer-head">
              <div className="min-w-0">
                <p className="portfolio-cart-drawer-kicker">{t('shop.cart.kicker')}</p>
                <h2 id="cart-drawer-title" className="portfolio-cart-drawer-title">
                  {t('shop.cart.drawerTitle')}
                </h2>
                <p className="portfolio-cart-drawer-count">
                  {t('shop.cart.itemsCount', { count })}
                </p>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={closeCart}
                className="portfolio-cart-drawer-close"
                aria-label={t('shop.cart.close')}
                title={t('shop.cart.close')}
              >
                <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
              </button>
            </header>

            {items.length === 0 ? (
              <div className="portfolio-cart-drawer-empty">
                <span className="portfolio-cart-drawer-empty-icon" aria-hidden="true">
                  <FontAwesomeIcon icon={faBagShopping} />
                </span>
                <p className="portfolio-cart-drawer-empty-text">{t('shop.cart.empty')}</p>
                <Link
                  to={localizePath('/boutique', lang)}
                  onClick={closeCart}
                  className="portfolio-cart-drawer-cta"
                >
                  <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
                  {t('shop.cart.continue')}
                </Link>
              </div>
            ) : (
              <>
                <ul className="portfolio-cart-drawer-items">
                  <AnimatePresence initial={false}>
                    {items.map((item, index) => {
                      const isBundle = item.type === 'bundle';
                      const detailPath = localizePath(`/boutique/${item.slug || item.id}`, lang);
                      return (
                        <motion.li
                          key={item.id}
                          layout={!reduceMotion}
                          initial={reduceMotion ? false : { opacity: 0, x: 28 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={
                            reduceMotion
                              ? { opacity: 0 }
                              : { opacity: 0, x: 36, transition: { duration: 0.18 } }
                          }
                          transition={{
                            delay: reduceMotion ? 0 : Math.min(index * 0.055, 0.28),
                            duration: reduceMotion ? 0 : 0.32,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="portfolio-cart-drawer-item"
                        >
                          <Link
                            to={detailPath}
                            onClick={closeCart}
                            className="portfolio-cart-drawer-thumb"
                            tabIndex={-1}
                            aria-hidden="true"
                          >
                            {item.image ? (
                              <img src={item.image} alt="" loading="lazy" />
                            ) : (
                              <FontAwesomeIcon icon={faBagShopping} />
                            )}
                          </Link>

                          <div className="portfolio-cart-drawer-item-body">
                            <p className="portfolio-cart-drawer-item-kind">
                              {isBundle ? t('shop.cart.bundle') : t('shop.cart.item')}
                            </p>
                            <Link
                              to={detailPath}
                              onClick={closeCart}
                              className="portfolio-cart-drawer-item-title"
                            >
                              {item.title}
                            </Link>
                            <p className="portfolio-cart-drawer-item-price">
                              {formatPrice(item.price, item.currency, lang)}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            className="portfolio-cart-drawer-remove"
                            aria-label={t('shop.cart.removeLabel', { title: item.title })}
                            title={t('shop.cart.remove')}
                          >
                            <FontAwesomeIcon icon={faTrashCan} aria-hidden="true" />
                          </button>
                        </motion.li>
                      );
                    })}
                  </AnimatePresence>
                </ul>

                <footer className="portfolio-cart-drawer-foot">
                  <div className="portfolio-cart-drawer-total">
                    <span>{t('shop.cart.subtotal')}</span>
                    <strong>{formatPrice(subtotal, currency, lang)}</strong>
                  </div>
                  <p className="portfolio-cart-drawer-note">{t('shop.cart.serverNote')}</p>

                  <Link
                    to={`${localizePath('/panier', lang)}?checkout=1`}
                    onClick={closeCart}
                    className="portfolio-cart-drawer-cta"
                  >
                    {t('shop.cart.checkoutCta')}
                    <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
                  </Link>
                  <Link
                    to={localizePath('/panier', lang)}
                    onClick={closeCart}
                    className="portfolio-cart-drawer-link"
                  >
                    {t('shop.cart.viewCart')}
                  </Link>

                  <p className="portfolio-cart-drawer-secure">
                    <FontAwesomeIcon icon={faLock} aria-hidden="true" />
                    {t('shop.checkout.securedBy')}
                  </p>
                </footer>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};

export default CartDrawer;
