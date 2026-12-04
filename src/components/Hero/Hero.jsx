import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import SEO from '../SEO/SEO';
import ParticleWord from '../ParticleWord/ParticleWord';

const Hero = () => {
  const [settings, setSettings] = useState({});
  const reduceMotion = useReducedMotion();
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.language?.startsWith('en');
  const particleWord = isEnglish ? 'CONVERT' : 'CONVERTIR';
  const particleWordSlotRef = useRef(null);
  const subtitle = isEnglish
    ? t('home.hero.subtitle')
    : settings.hero_subtitle || t('home.hero.subtitle');

  useEffect(() => {
    let active = true;

    const fetchSettings = async () => {
      try {
        const response = await fetch('/api/hero');
        if (!response.ok) throw new Error(`Hero settings request failed: ${response.status}`);
        const data = await response.json();
        if (active) setSettings(data.settings || {});
      } catch (error) {
        console.error('Unable to load hero settings:', error);
      }
    };

    fetchSettings();
    return () => { active = false; };
  }, []);

  const clients = settings.hero_clients || '—';
  const projects = settings.hero_projects || '—';
  const experience = settings.hero_experience || '—';

  return (
    <section id="hero" className="portfolio-hero">
      <SEO
        description={subtitle}
        keywords="Jonathan BATIONO, développeur web, designer, portfolio, react, developpement web"
      />
      <ParticleWord
        word={particleWord}
        className="portfolio-hero-field"
        variant="hero"
        anchorRef={particleWordSlotRef}
      />
      <motion.div
        className="portfolio-container portfolio-hero-content"
        initial={reduceMotion ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.7, ease: 'easeOut' }}
      >
        <p className="portfolio-hero-status">{t('home.hero.availability')}</p>
        <h1>
          {t('home.hero.title')} <span className="sr-only">{t('home.hero.headline')}</span>
        </h1>
        <div ref={particleWordSlotRef} className="portfolio-hero-word-slot" aria-hidden="true">
          <span>{particleWord}</span>
        </div>

        <div className="portfolio-hero-bottom">
          <p>{subtitle}</p>

          <div className="portfolio-hero-stats">
            <span className="portfolio-hero-stat">
              <span className="portfolio-hero-stat-value">{clients}</span>
              <span className="portfolio-hero-stat-label">{t('home.hero.clientsLabel')}</span>
            </span>
            <span className="portfolio-hero-stat">
              <span className="portfolio-hero-stat-value">{projects}</span>
              <span className="portfolio-hero-stat-label">{t('home.hero.projectsLabel')}</span>
            </span>
            <span className="portfolio-hero-stat">
              <span className="portfolio-hero-stat-value">{experience}</span>
              <span className="portfolio-hero-stat-label">{t('home.hero.experienceLabel')}</span>
            </span>
          </div>

          <div className="portfolio-hero-actions">
            <a className="portfolio-button portfolio-button--solid" href="#contact">
              {t('home.hero.contact')}
            </a>
            <a className="portfolio-button portfolio-button--outline" href="#projects">
              {t('home.hero.projects')}
            </a>
          </div>
        </div>
      </motion.div>
    </section>
  );
};

export default Hero;
