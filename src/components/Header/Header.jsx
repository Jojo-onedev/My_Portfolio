import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MenuIcon, XIcon } from '@heroicons/react/solid';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '../LanguageSwitcher/LanguageSwitcher';
import ThemeToggle from '../ThemeToggle/ThemeToggle';

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const { t } = useTranslation();
  const menuItems = [
    { href: '/#hero', text: t('header.home') },
    { href: '/about', text: t('header.about') },
    { href: '/#projects', text: t('header.projects') },
    { href: '/#contact', text: t('header.contact') }
  ];

  const closeMenu = () => setIsMenuOpen(false);

  return (
    <header className="portfolio-header">
      <nav className="portfolio-nav" aria-label={t('header.navigation')}>
        <Link to="/" className="portfolio-wordmark" onClick={closeMenu}>
          jonathan<span>.</span>
        </Link>

        <div className="portfolio-nav-links">
          {menuItems.map((item) => (
            <a key={item.href} href={item.href}>{item.text}</a>
          ))}
        </div>

        <div className="portfolio-nav-actions">
          <ThemeToggle />
          <LanguageSwitcher />
          <a className="portfolio-nav-cta" href="/#contact">{t('header.cta')}</a>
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
              <a key={item.href} href={item.href} onClick={closeMenu}>{item.text}</a>
            ))}
            <Link to="/news" onClick={closeMenu}>{t('header.news')}</Link>
            <div className="portfolio-mobile-actions">
              <ThemeToggle />
              <LanguageSwitcher />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};

export default Header;
