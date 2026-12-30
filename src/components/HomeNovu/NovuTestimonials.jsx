import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isSupportedLang } from '../../utils/i18nRouting';

const NovuTestimonials = () => {
  const { t, i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');
  const [testimonials, setTestimonials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch('/api/testimonials');
        if (!response.ok) throw new Error(`Testimonials request failed: ${response.status}`);
        const data = await response.json();
        const entries = Array.isArray(data.testimonials) ? data.testimonials : [];
        const valid = entries.filter(
          (entry) => typeof entry.quote === 'string' && entry.quote.trim().length > 0
        );
        if (active) setTestimonials(valid);
      } catch (err) {
        console.error('Unable to load testimonials:', err);
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, []);

  const titleLines = t('novu.sections.voicesTitle', { returnObjects: true });
  const trustItems = t('home.trust.items', { returnObjects: true });
  const isEnglish = lang === 'en';
  const visible = testimonials.slice(0, 6);

  return (
    <section id="temoignages" className="nv-section nv-voices">
      <div className="nv-section-head">
        <p className="nv-kicker">{t('novu.sections.voicesLabel')}</p>
        <h2 className="nv-section-title">
          {(Array.isArray(titleLines) ? titleLines : []).map((line) => (
            <span key={line}>{line}</span>
          ))}
        </h2>
        <p className="nv-section-lead">{t('home.testimonials.title')}</p>
      </div>

      {loading && (
        <div className="nv-voices-grid" aria-hidden="true">
          {[0, 1, 2].map((item) => (
            <div key={item} className="nv-voice-card nv-voice-card--skeleton">
              <span className="nv-skeleton nv-skeleton--lg" />
              <span className="nv-skeleton" />
              <span className="nv-skeleton nv-skeleton--short" />
            </div>
          ))}
        </div>
      )}

      {!loading && error && (
        <p className="nv-voices-message" role="alert">{t('home.testimonials.loadError')}</p>
      )}

      {!loading && !error && visible.length === 0 && (
        <p className="nv-voices-message">{t('home.testimonials.empty')}</p>
      )}

      {!loading && visible.length > 0 && (
        <div className="nv-voices-grid">
          {visible.map((item, index) => (
            <article key={item.id || item.name || index} className="nv-voice-card">
              <span className="nv-voice-mark" aria-hidden="true">“</span>
              <blockquote>{item.quote}</blockquote>
              <footer className="nv-voice-author">
                {item.image ? (
                  <img src={item.image} alt="" loading="lazy" decoding="async" />
                ) : (
                  <span className="nv-voice-initial" aria-hidden="true">
                    {String(item.name || '?').trim().charAt(0).toUpperCase()}
                  </span>
                )}
                <div>
                  <strong>{item.name}</strong>
                  {item.role && <span>{item.role}</span>}
                </div>
              </footer>
            </article>
          ))}
        </div>
      )}

      <div className="nv-trust">
        <div className="nv-trust-head">
          <div>
            <p className="nv-kicker">{isEnglish ? 'COMMITMENTS' : 'ENGAGEMENTS'}</p>
            <h3>{t('home.trust.title')}</h3>
            <p>{t('home.trust.description')}</p>
          </div>
          <a className="nv-button nv-button--solid" href="#contact">
            {t('home.trust.cta')}
          </a>
        </div>
        {Array.isArray(trustItems) && trustItems.length > 0 && (
          <ul className="nv-trust-grid">
            {trustItems.map((item) => (
              <li key={item.number || item.title}>
                <span>{item.number}</span>
                <h4>{item.title}</h4>
                <p>{item.description}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};

export default NovuTestimonials;
