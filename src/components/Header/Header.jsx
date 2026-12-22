import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MenuIcon, XIcon } from '@heroicons/react/solid';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '../LanguageSwitcher/LanguageSwitcher';
import ThemeToggle from '../ThemeToggle/ThemeToggle';
import CartButton from '../Shop/CartButton';
import { isSupportedLang, localizePath } from '../../utils/i18nRouting';
import { SearchIcon } from '@heroicons/react/outline';

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const { t, i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');

  const menuItems = [
    { to: localizePath('/#hero', lang), text: t('header.home') },
    { to: localizePath('/about', lang), text: t('header.about') },
    { to: localizePath('/services', lang), text: t('header.services') },
    { to: localizePath('/#projects', lang), text: t('header.projects') },
    { to: localizePath('/boutique', lang), text: t('header.shop') },
    { to: localizePath('/tarifs', lang), text: t('header.pricing') },
    { to: localizePath('/#contact', lang), text: t('header.contact') }
  ];

  const closeMenu = () => setIsMenuOpen(false);

  return (
    <header className="portfolio-header">
      <nav className="portfolio-nav" aria-label={t('header.navigation')}>
        <Link to={localizePath('/', lang)} className="portfolio-wordmark" onClick={closeMenu}>
          jonathan<span>.</span>
        </Link>

        <div className="portfolio-nav-links">
          {menuItems.map((item) => (
            <Link key={item.to} to={item.to}>{item.text}</Link>
          ))}
        </div>

        <div className="portfolio-nav-actions">
          <Link
            to={localizePath('/recherche', lang)}
            className="portfolio-nav-search"
            aria-label={t('header.search')}
            title={t('header.search')}
            onClick={closeMenu}
          >
            <SearchIcon aria-hidden="true" />
          </Link>
          <CartButton />
          <ThemeToggle />
          <LanguageSwitcher />
          <Link className="portfolio-nav-cta" to={localizePath('/#contact', lang)}>{t('header.cta')}</Link>
          <button
            type="button"
            className="portfolio-menu-toggle"
            aria-label={isMenuOpen ? t('header.closeMenu') : t('header.openMenu')}
            aria-expanded={isMenuOpen}
            aria-controls="portfolio-mobile-menu"
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            {isMenuOpen
              ? <XIcon aria-hidden="true" />
              : <MenuIcon aria-hidden="true" />}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            id="portfolio-mobile-menu"
            className="portfolio-mobile-menu"
            initial={reduceMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
          >
            {menuItems.map((item) => (
              <Link key={item.to} to={item.to} onClick={closeMenu}>{item.text}</Link>
            ))}
            <Link to={localizePath('/recherche', lang)} onClick={closeMenu}>{t('header.search')}</Link>
            <Link to={localizePath('/estimation', lang)} onClick={closeMenu}>{t('header.estimation')}</Link>
            <Link to={localizePath('/panier', lang)} onClick={closeMenu}>{t('header.cart')}</Link>
            <Link to={localizePath('/news', lang)} onClick={closeMenu}>{t('header.news')}</Link>
            <div className="portfolio-mobile-actions">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default Header;
