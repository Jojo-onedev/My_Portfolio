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

const Arrow = () => (
  <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false">
    <path d="M2.4 9.6 9.6 2.4M3.8 2.4h5.8v5.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Footer = () => {
  const { t, i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');
  const currentYear = new Date().getFullYear();
  const [settings, setSettings] = useState({});

  useEffect(() => {
    let active = true;
    const loadSettings = async () => {
      try {
        const res = await fetch('/api/settings');
        if (!res.ok) throw new Error('Failed to load settings');
        const data = await res.json();
        if (active) setSettings(data.settings || {});
      } catch {
        // Silent fallback: valeurs par défaut en dur
      }
    };
    loadSettings();
    return () => { active = false; };
  }, []);

  const contactEmail = settings.contact_email || DEFAULT_EMAIL;
  const contactWhatsApp = settings.contact_whatsapp || DEFAULT_WHATSAPP;
  const contactPhone = settings.contact_phone || DEFAULT_PHONE;
  const footerCopyright = settings.footer_copyright || `© ${currentYear} Jonathan Bationo. ${t('footer.copyright')}`;

  const quoteLines = t('novu.footer.quote', { returnObjects: true });
  const connectLines = t('novu.footer.connect', { returnObjects: true });

  const socialLinks = [
    { name: 'GitHub', url: 'https://github.com/Jojo-onedev', icon: faGithub },
    { name: 'LinkedIn', url: 'https://www.linkedin.com/in/jonathan-bationo-7908b3348', icon: faLinkedin },
    { name: 'Facebook', url: 'https://www.facebook.com/jonathanba.bationo', icon: faFacebook }
  ];

  const exploreLinks = [
    { to: localizePath('/', lang), label: t('header.home') },
    { to: localizePath('/projects', lang), label: t('header.projects') },
    { to: localizePath('/services', lang), label: t('header.services') },
    { to: localizePath('/about', lang), label: t('header.about') },
    { to: localizePath('/estimation', lang), label: t('header.estimation') }
  ];

  const offerLinks = [
    { to: localizePath('/services', lang), label: t('header.services') },
    { to: localizePath('/boutique', lang), label: t('header.shop') },
    { to: localizePath('/tarifs', lang), label: t('header.pricing') },
    { to: localizePath('/panier', lang), label: t('header.cart') }
  ];

  return (
    <footer className="nv-footer">
      <div className="nv-footer-grid">
        <div className="nv-footer-brand">
          <p className="nv-footer-quote">
            {(Array.isArray(quoteLines) ? quoteLines : []).map((line) => (
              <span key={line}>{line}</span>
            ))}
          </p>
          <p className="nv-footer-manifest">{t('novu.footer.manifest')}</p>
        </div>

        <div className="nv-footer-cta">
          <p className="nv-footer-connect">
            {(Array.isArray(connectLines) ? connectLines : []).map((line) => (
              <span key={line}>{line}</span>
            ))}
          </p>
          <Link className="nv-button nv-button--solid" to={localizePath('/#contact', lang)}>
            {t('novu.hero.ctaPrimary')} <Arrow />
          </Link>
        </div>

        <nav className="nv-footer-col" aria-label={t('novu.footer.explore')}>
          <h2>{t('novu.footer.explore')}</h2>
          {exploreLinks.map((link) => (
            <Link key={link.to} to={link.to}>
              {link.label} <Arrow />
            </Link>
          ))}
        </nav>

        <nav className="nv-footer-col" aria-label={t('novu.footer.offers')}>
          <h2>{t('novu.footer.offers')}</h2>
          {offerLinks.map((link) => (
            <Link key={link.to} to={link.to}>
              {link.label} <Arrow />
            </Link>
          ))}
        </nav>

        <div className="nv-footer-stay">
          <h2>{t('novu.footer.stay')}</h2>
          <NewsletterForm source="footer" compact />
          <div className="nv-footer-socials">
            {socialLinks.map((link) => (
              <a key={link.name} href={link.url} target="_blank" rel="noopener noreferrer" aria-label={link.name}>
                <FontAwesomeIcon icon={link.icon} aria-hidden="true" />
              </a>
            ))}
          </div>
          <div className="nv-footer-contact">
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
      </div>

      <div className="nv-footer-legal">
        <p>{footerCopyright}</p>
        <nav className="nv-footer-legal-links" aria-label={t('footer.legal')}>
          <Link to={localizePath('/mentions-legales', lang)}>{t('footer.legalNotice')}</Link>
          <Link to={localizePath('/cgv', lang)}>{t('footer.terms')}</Link>
          <Link to={localizePath('/confidentialite', lang)}>{t('footer.privacy')}</Link>
          <button type="button" onClick={openConsentBanner} className="pf-footer-cookie-button">
            {t('footer.cookies')}
          </button>
        </nav>
        <div className="nv-dots nv-footer-dots" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((dot) => <i key={dot} style={{ '--d': dot }} />)}
        </div>
      </div>
    </footer>
  );
};

export default Footer;
