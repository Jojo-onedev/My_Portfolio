import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isSupportedLang, localizePath } from '../../utils/i18nRouting';

const Arrow = () => (
  <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false">
    <path d="M2.4 9.6 9.6 2.4M3.8 2.4h5.8v5.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const NovuAbout = () => {
  const { t, i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');
  const isEnglish = lang === 'en';
  const [settings, setSettings] = useState({});

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch('/api/about');
        if (!response.ok) throw new Error(`About request failed: ${response.status}`);
        const data = await response.json();
        if (active) setSettings(data.settings || {});
      } catch (error) {
        console.error('Unable to load about settings:', error);
      }
    };
    load();
    return () => { active = false; };
  }, []);

  const titleLines = t('novu.sections.aboutTitle', { returnObjects: true });
  const pillars = t('home.about.pillars', { returnObjects: true });
  const frictionItems = t('home.friction.items', { returnObjects: true });
  const aboutTitle = isEnglish ? t('home.about.title') : settings.about_title || t('home.about.title');
  const aboutDescription = isEnglish
    ? t('home.about.description')
    : settings.about_description || t('home.about.description');

  return (
    <section id="about" className="nv-section nv-about">
      <div className="nv-section-head">
        <p className="nv-kicker">{t('novu.sections.aboutLabel')}</p>
        <h2 className="nv-section-title">
          {(Array.isArray(titleLines) ? titleLines : []).map((line) => (
            <span key={line}>{line}</span>
          ))}
        </h2>
      </div>

      <div className="nv-about-grid">
        <div className="nv-about-copy">
          <h3>{aboutTitle}</h3>
          <p className="nv-about-description">{aboutDescription}</p>
          <Link className="nv-button nv-button--solid" to={localizePath('/#contact', lang)}>
            {t('home.about.cta')} <Arrow />
          </Link>
          <ul className="nv-about-pillars">
            {(Array.isArray(pillars) ? pillars : []).map((pillar, index) => (
              <li key={pillar.title}>
                <span className="nv-about-pillar-number">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <h4>{pillar.title}</h4>
                  <p>{pillar.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="nv-about-portrait">
          <img
            src="/images/myimage.jpg"
            alt={t('home.about.portraitAlt')}
            width="450"
            height="560"
            loading="lazy"
          />
          <span className="nv-about-badge" aria-hidden="true">JB · 2026</span>
        </div>
      </div>

      <div className="nv-friction">
        <div className="nv-friction-head">
          <p className="nv-kicker">{t('novu.sections.frictionLabel')}</p>
          <h3>{t('home.friction.title')}</h3>
        </div>
        <div className="nv-friction-list">
          {(Array.isArray(frictionItems) ? frictionItems : []).map((item, index) => (
            <article key={item.title} className="nv-friction-item">
              <span>{String(index + 1).padStart(2, '0')}</span>
              <div>
                <h4>{item.title}</h4>
                <p>{item.description}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default NovuAbout;
