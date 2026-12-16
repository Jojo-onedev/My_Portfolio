import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEnvelope, faPhone, faMapMarkerAlt } from '@fortawesome/free-solid-svg-icons';
import { faGithub, faLinkedin, faFacebook } from '@fortawesome/free-brands-svg-icons';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useState, useEffect } from 'react';
import { isSupportedLang, localizePath } from '../../utils/i18nRouting';
import { openConsentBanner } from '../../utils/consent';
import NewsletterForm from '../Newsletter/NewsletterForm';

const DEFAULT_EMAIL = 'bationojonathan5@gmail.com';
const DEFAULT_WHATSAPP = '22664740266';
const DEFAULT_PHONE = '+226 64 74 02 66';

const Footer = () => {
  const { t, i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');
  const currentYear = new Date().getFullYear();
  const [settings, setSettings] = useState({});

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await fetch('/api/settings');
        if (!res.ok) throw new Error('Failed to load settings');
        const data = await res.json();
        setSettings(data.settings || {});
      } catch {
        // Silent fallback: valeurs par défaut en dur
      }
    };
    loadSettings();
  }, []);

  const contactEmail = settings.contact_email || DEFAULT_EMAIL;
  const contactWhatsApp = settings.contact_whatsapp || DEFAULT_WHATSAPP;
  const contactPhone = settings.contact_phone || DEFAULT_PHONE;
  const footerCopyright = settings.footer_copyright || `© ${currentYear} Jonathan Bationo. ${t('footer.copyright')}`;

  const socialLinks = [
    { name: 'GitHub', url: 'https://github.com/Jojo-onedev', icon: faGithub },
    { name: 'LinkedIn', url: 'https://www.linkedin.com/in/jonathan-bationo-7908b3348', icon: faLinkedin },
    { name: 'Facebook', url: 'https://www.facebook.com/jonathanba.bationo', icon: faFacebook }
  ];

  return (
    <footer className="portfolio-footer">
      <div className="portfolio-container">
        <div className="portfolio-footer-main">
          <div className="portfolio-footer-brand">
            <Link className="portfolio-footer-wordmark" to={localizePath('/#hero', lang)}>Jonathan<span>.</span></Link>
            <p>{t('footer.desc')}</p>
            <NewsletterForm source="footer" />
            <div className="portfolio-footer-socials">
              {socialLinks.map((link) => (
                <a key={link.name} href={link.url} target="_blank" rel="noopener noreferrer" aria-label={link.name}>
                  <FontAwesomeIcon icon={link.icon} aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          <div className="portfolio-footer-column">
            <h2>{t('footer.nav')}</h2>
            <Link to={localizePath('/#about', lang)}>{t('header.about')}</Link>
            <Link to={localizePath('/#projects', lang)}>{t('header.projects')}</Link>
            <Link to={localizePath('/projects', lang)}>{t('home.projects.archiveTitle')}</Link>
            <Link to={localizePath('/services', lang)}>{t('header.services')}</Link>
            <Link to={localizePath('/tarifs', lang)}>{t('header.pricing')}</Link>
            <Link to={localizePath('/boutique', lang)}>{t('header.shop')}</Link>
            <Link to={localizePath('/news', lang)}>{t('header.news')}</Link>
          </div>

          <div className="portfolio-footer-column portfolio-footer-contact">
            <h2>{t('footer.contact')}</h2>
            <a href={`mailto:${contactEmail}`}>
              <FontAwesomeIcon icon={faEnvelope} aria-hidden="true" />
              <span>{contactEmail}</span>
            </a>
            <a href={`https://wa.me/${contactWhatsApp}`} target="_blank" rel="noopener noreferrer">
              <FontAwesomeIcon icon={faPhone} aria-hidden="true" />
              <span>{contactPhone}</span>
            </a>
            <p>
              <FontAwesomeIcon icon={faMapMarkerAlt} aria-hidden="true" />
              <span>{t('footer.location')}</span>
            </p>
          </div>
        </div>
        <div className="portfolio-footer-bottom">
          <p>{footerCopyright}</p>
          <nav className="portfolio-footer-legal" aria-label={t('footer.legal')}>
            <Link to={localizePath('/mentions-legales', lang)}>{t('footer.legalNotice')}</Link>
            <Link to={localizePath('/cgv', lang)}>{t('footer.terms')}</Link>
            <Link to={localizePath('/confidentialite', lang)}>{t('footer.privacy')}</Link>
            <button
              type="button"
              onClick={openConsentBanner}
              className="pf-footer-cookie-button"
            >
              {t('footer.cookies')}
            </button>
          </nav>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
