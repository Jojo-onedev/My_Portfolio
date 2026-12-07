import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { getLangFromPath, localizePath, stripLangPrefix } from '../../utils/i18nRouting';

const LanguageSwitcher = () => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const reduceMotion = useReducedMotion();
  const { i18n, t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const pathLang = getLangFromPath(location.pathname);
  const currentLang = (pathLang || i18n.language)?.startsWith('en') ? 'EN' : 'FR';

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const changeLanguage = (language) => {
    i18n.changeLanguage(language);
    setIsOpen(false);
    if (getLangFromPath(location.pathname)) {
      const target = localizePath(stripLangPrefix(location.pathname), language);
      navigate(`${target}${location.search}${location.hash}`);
    }
  };

  return (
    <div className="portfolio-language" ref={dropdownRef}>
      <button
        type="button"
        aria-label={t('header.language')}
        aria-expanded={isOpen}
        aria-controls="portfolio-language-menu"
        onClick={() => setIsOpen((open) => !open)}
      >
        {currentLang}<span aria-hidden="true">⌄</span>
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="portfolio-language-menu"
            className="portfolio-language-menu"
            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 6 }}
          >
            <button type="button" onClick={() => changeLanguage('fr')} aria-pressed={currentLang === 'FR'}>
              Français
            </button>
            <button type="button" onClick={() => changeLanguage('en')} aria-pressed={currentLang === 'EN'}>
              English
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LanguageSwitcher;
