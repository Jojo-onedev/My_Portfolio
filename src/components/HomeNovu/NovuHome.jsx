import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import SEO from '../SEO/SEO';
import Contact from '../Contact/Contact';
import NovuStage from './NovuStage';
import NovuProjects from './NovuProjects';
import NovuAbout from './NovuAbout';
import NovuMethod from './NovuMethod';
import NovuTestimonials from './NovuTestimonials';

const NovuHome = ({ settings = {}, settingsLoading = false }) => {
  const { t } = useTranslation();
  const { lang: routeLang } = useParams();
  const isEnglish = routeLang === 'en';
  const show = (key) => settingsLoading || settings[key] !== false;

  const keywords = isEnglish
    ? 'Jonathan BATIONO, digital problem solver, web developer, designer, portfolio, React, web development, Burkina Faso'
    : 'Jonathan BATIONO, digital problem solver, développeur web, designer, portfolio, React, développement web, Burkina Faso';

  return (
    <div className="nv-home">
      <SEO keywords={keywords} />
      <div className="nv-vignette" aria-hidden="true" />
      <div className="nv-grain" aria-hidden="true" />

      {show('show_hero') && <NovuStage />}
      {show('show_projects') && <NovuProjects />}
      {show('show_about') && <NovuAbout />}
      {show('show_skills') && <NovuMethod />}
      {show('show_testimonials') && <NovuTestimonials />}

      {show('show_contact') && (
        <section id="contact" className="nv-section nv-contact">
          <div className="nv-section-head nv-contact-head">
            <p className="nv-kicker">{t('novu.sections.contactLabel')}</p>
            <h2 className="nv-section-title">
              <span>{t('novu.contact.title')}</span>
              <span className="nv-title-accent">{t('novu.contact.titleAccent')}</span>
            </h2>
          </div>
          <div className="nv-contact-embed">
            <Contact sectionId={null} />
          </div>
        </section>
      )}
    </div>
  );
};

export default NovuHome;
