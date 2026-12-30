import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isSupportedLang, localizePath } from '../../utils/i18nRouting';

const Arrow = () => (
  <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false">
    <path d="M2.4 9.6 9.6 2.4M3.8 2.4h5.8v5.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const NovuMethod = () => {
  const { t, i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');
  const titleLines = t('novu.sections.expertiseTitle', { returnObjects: true });
  const services = t('novu.services', { returnObjects: true });
  const serviceList = Array.isArray(services) ? services : [];

  return (
    <section id="services" className="nv-section nv-method">
      <div className="nv-section-head">
        <p className="nv-kicker">{t('novu.sections.expertiseLabel')}</p>
        <h2 className="nv-section-title">
          {(Array.isArray(titleLines) ? titleLines : []).map((line) => (
            <span key={line}>{line}</span>
          ))}
        </h2>
      </div>

      <div className="nv-method-grid">
        {serviceList.map((service) => (
          <article key={service.number} className="nv-method-card">
            <span className="nv-method-number">{service.number}</span>
            <h3>{service.title}</h3>
            <p>{service.description}</p>
          </article>
        ))}
      </div>

      <div className="nv-method-footer">
        <Link className="nv-text-link" to={localizePath('/services', lang)}>
          {t('novu.sections.expertiseCta')} <Arrow />
        </Link>
        <Link className="nv-text-link nv-text-link--muted" to={localizePath('/estimation', lang)}>
          {t('header.estimation')} <Arrow />
        </Link>
      </div>
    </section>
  );
};

export default NovuMethod;
