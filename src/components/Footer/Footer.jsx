import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEnvelope, faPhone, faMapMarkerAlt } from '@fortawesome/free-solid-svg-icons';
import { faGithub, faLinkedin, faFacebook } from '@fortawesome/free-brands-svg-icons';
import { useTranslation } from 'react-i18next';

const Footer = () => {
  const { t } = useTranslation();
  const currentYear = new Date().getFullYear();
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
            <a className="portfolio-footer-wordmark" href="/#hero">Jonathan<span>.</span></a>
            <p>{t('footer.desc')}</p>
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
            <a href="/#about">{t('header.about')}</a>
            <a href="/#projects">{t('header.projects')}</a>
            <a href="/projects">{t('home.projects.archiveTitle')}</a>
            <a href="/news">{t('header.news')}</a>
          </div>

          <div className="portfolio-footer-column portfolio-footer-contact">
            <h2>{t('footer.contact')}</h2>
            <a href="mailto:bationojonathan5@gmail.com">
              <FontAwesomeIcon icon={faEnvelope} aria-hidden="true" />
              <span>bationojonathan5@gmail.com</span>
            </a>
            <a href="https://wa.me/22664740266" target="_blank" rel="noopener noreferrer">
              <FontAwesomeIcon icon={faPhone} aria-hidden="true" />
              <span>+226 64 74 02 66</span>
            </a>
            <p>
              <FontAwesomeIcon icon={faMapMarkerAlt} aria-hidden="true" />
              <span>{t('footer.location')}</span>
            </p>
          </div>
        </div>
        <div className="portfolio-footer-bottom">
          <p>© {currentYear} Jonathan Bationo. {t('footer.copyright')}</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
