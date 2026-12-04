import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import ParticleWord from '../ParticleWord/ParticleWord';

const WHATSAPP_NUMBER = '22664740266';
const DEFAULT_EMAIL = 'bationojonathan5@gmail.com';

const Contact = () => {
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    projectType: '',
    budget: '',
    message: ''
  });
  const [whatsAppUrl, setWhatsAppUrl] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [copyError, setCopyError] = useState('');
  const [copiedValue, setCopiedValue] = useState('');
  const [settings, setSettings] = useState({});
  const projectTypes = t('home.contact.projectTypes', { returnObjects: true });
  const faqs = t('home.contact.faqs', { returnObjects: true });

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
  const contactWhatsApp = settings.contact_whatsapp || WHATSAPP_NUMBER;
  const contactPhone = settings.contact_phone || WHATSAPP_NUMBER;

  const updateFormData = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const selectedProjectType = Array.isArray(projectTypes)
      ? projectTypes.find((option) => option.value === formData.projectType)?.label || formData.projectType
      : formData.projectType;
    const message = [
      t('home.contact.whatsappGreeting'),
      `${t('home.contact.formName')}: ${formData.name}`,
      `${t('home.contact.formEmail')}: ${formData.email}`,
      `${t('home.contact.formType')}: ${selectedProjectType}`,
      formData.budget ? `${t('home.contact.formBudget')}: ${formData.budget}` : '',
      '',
      `${t('home.contact.formMessage')}: ${formData.message}`
    ].filter((line) => line !== '').join('\n');
    const url = `https://wa.me/${contactWhatsApp}?text=${encodeURIComponent(message)}`;

    setWhatsAppUrl(url);
    setStatusMessage(t('home.contact.prepared'));
    setCopyError('');
    try {
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      console.error('Unable to open WhatsApp:', error);
      setStatusMessage(t('home.contact.openError'));
    }
  };

  const copyToClipboard = async (value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedValue(value);
      setCopyError('');
    } catch (error) {
      console.error('Unable to copy contact information:', error);
      setCopyError(t('home.contact.copyError'));
    }
  };

  return (
    <section id="contact" className="portfolio-contact">
      <div className="portfolio-container">
        <ParticleWord word="CONTACT" className="portfolio-section-word" />
        <div className="portfolio-contact-layout">
          <div className="portfolio-contact-copy">
            <h2>{t('home.contact.title')}</h2>
            <p className="portfolio-contact-description">{t('home.contact.description')}</p>
            <div className="portfolio-contact-details">
              <div>
                <span>{t('home.contact.emailLabel')}</span>
                <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
                <button type="button" onClick={() => copyToClipboard(contactEmail)}>
                  {copiedValue === contactEmail ? t('home.contact.copied') : t('home.contact.copy')}
                </button>
              </div>
              <div>
                <span>{t('home.contact.whatsappLabel')}</span>
                <a href={`https://wa.me/${contactWhatsApp}`} target="_blank" rel="noopener noreferrer">
                  {contactPhone.replace(/\s/g, '') === contactWhatsApp ? `+226 64 74 02 66` : contactPhone}
                </a>
                <button type="button" onClick={() => copyToClipboard(contactPhone)}>
                  {copiedValue === contactPhone ? t('home.contact.copied') : t('home.contact.copy')}
                </button>
              </div>
              <p className="portfolio-contact-location">{t('home.contact.location')}</p>
            </div>
          </div>

          <form className="portfolio-contact-form" onSubmit={handleSubmit}>
            <label>
              <span>{t('home.contact.formName')}</span>
              <input
                type="text"
                name="name"
                autoComplete="name"
                value={formData.name}
                onChange={updateFormData}
                required
              />
            </label>
            <label>
              <span>{t('home.contact.formEmail')}</span>
              <input
                type="email"
                name="email"
                autoComplete="email"
                value={formData.email}
                onChange={updateFormData}
                required
              />
            </label>
            <label>
              <span>{t('home.contact.formType')}</span>
              <select name="projectType" value={formData.projectType} onChange={updateFormData} required>
                <option value="">{t('home.contact.typePlaceholder')}</option>
                {Array.isArray(projectTypes) && projectTypes.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <label>
              <span>{t('home.contact.formBudget')}</span>
              <input
                type="text"
                name="budget"
                value={formData.budget}
                onChange={updateFormData}
                placeholder={t('home.contact.budgetPlaceholder')}
              />
            </label>
            <label className="portfolio-contact-message">
              <span>{t('home.contact.formMessage')}</span>
              <textarea
                name="message"
                rows="4"
                value={formData.message}
                onChange={updateFormData}
                required
              />
            </label>
            <button type="submit" className="portfolio-button portfolio-button--solid">
              {t('home.contact.submit')} <span aria-hidden="true">↗</span>
            </button>
            <p className="portfolio-contact-hint">{t('home.contact.hint')}</p>
            {statusMessage && (
              <p className="portfolio-contact-status" role="status">{statusMessage}</p>
            )}
            {whatsAppUrl && (
              <a className="portfolio-contact-fallback" href={whatsAppUrl} target="_blank" rel="noopener noreferrer">
                {t('home.contact.openWhatsApp')}
              </a>
            )}
            {copyError && <p className="portfolio-contact-error" role="alert">{copyError}</p>}
            <span className="sr-only" aria-live="polite">
              {copiedValue ? t('home.contact.copied') : ''}
            </span>
          </form>
        </div>

        <div className="portfolio-faq">
          <h2>{t('home.contact.faqTitle')}</h2>
          <div>
            {Array.isArray(faqs) && faqs.map((faq) => (
              <details key={faq.question}>
                <summary>{faq.question}</summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Contact;
