import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import ParticleWord from '../ParticleWord/ParticleWord';

const About = () => {
  const [settings, setSettings] = useState({});
  const { t, i18n } = useTranslation();
  const reduceMotion = useReducedMotion();
  const isEnglish = i18n.language?.startsWith('en');
  const frictionItems = t('home.friction.items', { returnObjects: true });

  useEffect(() => {
    let active = true;

    const fetchSettings = async () => {
      try {
        const response = await fetch('/api/about');
        if (!response.ok) throw new Error(`About settings request failed: ${response.status}`);
        const data = await response.json();
        if (active) setSettings(data.settings || {});
      } catch (error) {
        console.error('Unable to load about settings:', error);
      }
    };

    fetchSettings();
    return () => { active = false; };
  }, []);

  const aboutTitle = isEnglish ? t('home.about.title') : settings.about_title || t('home.about.title');
  const aboutDescription = isEnglish
    ? t('home.about.description')
    : settings.about_description || t('home.about.description');

  return (
    <>
      <section className="portfolio-friction">
        <div className="portfolio-container">
          <ParticleWord word={isEnglish ? 'FRICTION' : 'FREINS'} className="portfolio-section-word" />
          <div className="portfolio-section-intro">
            <h2>{t('home.friction.title')}</h2>
          </div>
          <div className="portfolio-friction-grid">
            {Array.isArray(frictionItems) && frictionItems.map((item, index) => (
              <motion.article
                className="portfolio-friction-item"
                key={item.title}
                initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: reduceMotion ? 0 : 0.4, delay: reduceMotion ? 0 : index * 0.06 }}
              >
                <span className="portfolio-friction-number">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className="portfolio-about">
        <div className="portfolio-container portfolio-about-layout">
          <div className="portfolio-about-copy">
            <ParticleWord word={isEnglish ? 'GROWTH' : 'CROISSANCE'} className="portfolio-section-word" />
            <h2>{aboutTitle}</h2>
            <p className="portfolio-about-description">{aboutDescription}</p>
            <a className="portfolio-text-link" href="#contact">
              {t('home.about.cta')} <span aria-hidden="true">↗</span>
            </a>
          </div>
          <div className="portfolio-about-portrait">
            <img
              src="/images/myimage.jpg"
              alt={t('home.about.portraitAlt')}
              width="450"
              height="560"
              loading="lazy"
            />
          </div>
        </div>
        <div className="portfolio-container portfolio-about-values">
          {t('home.about.pillars', { returnObjects: true }).map((value) => (
            <article key={value.title}>
              <h3>{value.title}</h3>
              <p>{value.description}</p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
};

export default About;
