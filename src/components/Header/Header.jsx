import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SearchIcon } from '@heroicons/react/outline';
import LanguageSwitcher from '../LanguageSwitcher/LanguageSwitcher';
import ThemeToggle from '../ThemeToggle/ThemeToggle';
import CartButton from '../Shop/CartButton';
import { isSupportedLang, localizePath, stripLangPrefix } from '../../utils/i18nRouting';
import useNovuUnits from '../../hooks/useNovuUnits';

const ArrowGlyph = () => (
  <svg viewBox="0 0 10 10" aria-hidden="true" focusable="false">
    <path d="M2.2 8.4 8 2.6M3.6 2.6H8V7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const WorkGlyph = () => (
  <svg viewBox="0 0 10 10" aria-hidden="true" focusable="false">
    <path d="M2 3.2h6M2 6.8h6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const Header = () => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { t, i18n } = useTranslation();
  const { pathname, search, hash } = useLocation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');
  const isHome = stripLangPrefix(pathname) === '/';
  useNovuUnits();

  const closeMenu = useCallback(() => setIsMenuOpen(false), []);

  useEffect(() => {
    let rafId = 0;
    const update = () => {
      rafId = 0;
      const threshold = (window.innerHeight || 1) * 0.35;
      setScrolled((window.scrollY || 0) > threshold);
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  useEffect(() => {
    setIsMenuOpen(false);
  }, [pathname, search, hash]);

  useEffect(() => {
    document.body.classList.toggle('nv-menu-open', isMenuOpen);
    window.dispatchEvent(new CustomEvent('nv:menu', { detail: { open: isMenuOpen } }));
    if (!isMenuOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setIsMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMenuOpen]);

  useEffect(() => () => {
    document.body.classList.remove('nv-menu-open');
    window.dispatchEvent(new CustomEvent('nv:menu', { detail: { open: false } }));
  }, []);

  const menuItems = [
    { key: 'home', to: localizePath('/', lang), label: t('header.home') },
    { key: 'projects', to: localizePath('/projects', lang), label: t('header.projects') },
    { key: 'services', to: localizePath('/services', lang), label: t('header.services') },
    { key: 'about', to: localizePath('/about', lang), label: t('header.about') },
    { key: 'shop', to: localizePath('/boutique', lang), label: t('header.shop') },
    { key: 'pricing', to: localizePath('/tarifs', lang), label: t('header.pricing') },
    { key: 'estimation', to: localizePath('/estimation', lang), label: t('header.estimation') },
    { key: 'contact', to: localizePath('/#contact', lang), label: t('header.contact') },
  ];

  const startTarget = localizePath('/#contact', lang);
  const workTarget = localizePath(isHome ? '/#projects' : '/projects', lang);

  return (
    <>
      <header className={`nv-nav${scrolled ? ' is-scrolled' : ''}${isMenuOpen ? ' is-menu-open' : ''}`}>
        <Link className="nv-nav-mini" to={localizePath('/', lang)} onClick={closeMenu}>
          jonathan<span>.</span>
        </Link>

        <Link className="nv-nav-pill nv-nav-pill--left" to={startTarget} onClick={closeMenu}>
          <span>{t('header.startProject')}</span>
          <span className="nv-pill-circle" aria-hidden="true"><ArrowGlyph /></span>
        </Link>

        <p className="nv-nav-label">{t('header.menuRole')}</p>

        <Link className="nv-nav-pill nv-nav-pill--right" to={workTarget} onClick={closeMenu}>
          <span>{t('header.viewWork')}</span>
          <span className="nv-pill-circle" aria-hidden="true"><WorkGlyph /></span>
        </Link>

        <button
          type="button"
          className="nv-nav-menu-btn"
          aria-label={isMenuOpen ? t('header.closeMenu') : t('header.openMenu')}
          aria-expanded={isMenuOpen}
          aria-controls="nv-menu"
          onClick={() => setIsMenuOpen((open) => !open)}
        >
          <span className="nv-nav-bars" aria-hidden="true"><i /><i /><i /></span>
        </button>
      </header>

      <div id="nv-menu" className={`nv-menu${isMenuOpen ? ' is-open' : ''}`} aria-hidden={!isMenuOpen}>
        <div className="nv-menu-inner">
          <p className="nv-menu-role">{t('novu.role')}</p>
          <nav className="nv-menu-nav" aria-label={t('header.navigation')}>
            {menuItems.map((item, index) => (
              <Link
                key={item.key}
                to={item.to}
                className="nv-menu-link"
                style={{ '--i': index }}
                onClick={closeMenu}
                tabIndex={isMenuOpen ? 0 : -1}
              >
                <span className="nv-menu-num">{String(index + 1).padStart(2, '0')}</span>
                <span className="nv-menu-text">{item.label}</span>
              </Link>
            ))}
          </nav>
          <div className="nv-menu-tools">
            <Link
              to={localizePath('/recherche', lang)}
              className="nv-menu-search"
              aria-label={t('header.search')}
              title={t('header.search')}
              onClick={closeMenu}
              tabIndex={isMenuOpen ? 0 : -1}
            >
              <SearchIcon aria-hidden="true" />
              <span>{t('header.search')}</span>
            </Link>
            <span className="nv-menu-cart" onClick={closeMenu}>
              <CartButton />
            </span>
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </div>
      </div>
    </>
  );
};

export default Header;
