import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import ParticleWord from '../ParticleWord/ParticleWord';
import { ESTIMATE_DRAFT_KEY } from '../../data/estimator';

const WHATSAPP_NUMBER = '22664740266';
const DEFAULT_EMAIL = 'bationojonathan5@gmail.com';

const Contact = ({ sectionId = 'contact' }) => {
  const { t, i18n } = useTranslation();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    projectType: '',
    budget: '',
    message: ''
  });
  const [whatsAppUrl, setWhatsAppUrl] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [statusType, setStatusType] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copyError, setCopyError] = useState('');
  const [copiedValue, setCopiedValue] = useState('');
  const [settings, setSettings] = useState({});
  const [honeypot, setHoneypot] = useState('');
  const [turnstileSiteKey, setTurnstileSiteKey] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const turnstileContainerRef = useRef(null);
  const turnstileWidgetId = useRef(null);
  const projectTypes = t('home.contact.projectTypes', { returnObjects: true });
  const faqs = t('home.contact.faqs', { returnObjects: true });

  useEffect(() => {
    // Prefill from the project estimator (session-scoped, cleared right after).
    try {
      const raw = sessionStorage.getItem(ESTIMATE_DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (draft && typeof draft === 'object') {
        setFormData((current) => ({
          ...current,
          projectType: typeof draft.projectType === 'string' ? draft.projectType : current.projectType,
          budget: typeof draft.budget === 'string' ? draft.budget : current.budget,
          message: typeof draft.message === 'string' ? draft.message : current.message,
        }));
      }
      sessionStorage.removeItem(ESTIMATE_DRAFT_KEY);
    } catch {
      // Draft illisible ou stockage indisponible : formulaire vide par défaut.
    }
  }, []);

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

  useEffect(() => {
    let active = true;
    const loadContactConfig = async () => {
      try {
        const res = await fetch('/api/contact');
        if (!res.ok) return;
        const data = await res.json();
        if (active && data?.turnstileSiteKey) {
          setTurnstileSiteKey(String(data.turnstileSiteKey));
        }
      } catch {
        // Anti-spam optionnel : le formulaire reste utilisable sans Turnstile.
      }
    };
    loadContactConfig();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!turnstileSiteKey) return undefined;
    let cancelled = false;
    const existingScript = document.querySelector('script[data-turnstile="true"]');

    const renderWidget = () => {
      if (cancelled || !window.turnstile || !turnstileContainerRef.current) return;
      if (turnstileWidgetId.current != null) return;
      try {
        turnstileWidgetId.current = window.turnstile.render(turnstileContainerRef.current, {
          sitekey: turnstileSiteKey,
          callback: (token) => setTurnstileToken(token || ''),
          'expired-callback': () => setTurnstileToken(''),
          'error-callback': () => setTurnstileToken('')
        });
      } catch {
        // Widget indisponible : le serveur applique toujours rate limit + honeypot.
      }
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      let script = existingScript;
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.dataset.turnstile = 'true';
        document.head.appendChild(script);
      }
      script.addEventListener('load', renderWidget);
      return () => {
        cancelled = true;
        script.removeEventListener('load', renderWidget);
        if (window.turnstile && turnstileWidgetId.current != null) {
          try {
            window.turnstile.remove(turnstileWidgetId.current);
          } catch {
            // ignore
          }
          turnstileWidgetId.current = null;
        }
      };
    }

    return () => {
      cancelled = true;
      if (window.turnstile && turnstileWidgetId.current != null) {
        try {
          window.turnstile.remove(turnstileWidgetId.current);
        } catch {
          // ignore
        }
        turnstileWidgetId.current = null;
      }
    };
  }, [turnstileSiteKey]);

  const contactEmail = settings.contact_email || DEFAULT_EMAIL;
  const contactWhatsApp = settings.contact_whatsapp || WHATSAPP_NUMBER;
  const contactPhone = settings.contact_phone || WHATSAPP_NUMBER;

  const updateFormData = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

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
    setWhatsAppUrl(`https://wa.me/${contactWhatsApp}?text=${encodeURIComponent(message)}`);
    setStatusMessage('');
    setStatusType('');
    setCopyError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          projectType: formData.projectType,
          budget: formData.budget,
          message: formData.message,
          lang: i18n.language?.startsWith('en') ? 'en' : 'fr',
          website: honeypot,
          turnstileToken
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || t('home.contact.error'));
      }
      setStatusMessage(data?.message || t('home.contact.success'));
      setStatusType('success');
      setFormData({ name: '', email: '', projectType: '', budget: '', message: '' });
      setHoneypot('');
      setTurnstileToken('');
      if (window.turnstile && turnstileWidgetId.current != null) {
        try {
          window.turnstile.reset(turnstileWidgetId.current);
        } catch {
          // ignore
        }
      }
    } catch (error) {
      setStatusMessage(error?.message || t('home.contact.error'));
      setStatusType('error');
    } finally {
      setSubmitting(false);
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
    <section id={sectionId} className="portfolio-contact">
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
            <input
              type="text"
              name="website"
              value={honeypot}
              onChange={(event) => setHoneypot(event.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', opacity: 0 }}
            />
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
            {turnstileSiteKey && (
              <div ref={turnstileContainerRef} className="portfolio-contact-turnstile" />
            )}
            <button
              type="submit"
              className="portfolio-button portfolio-button--solid"
              disabled={submitting}
            >
              {submitting ? t('home.contact.sending') : t('home.contact.submit')}{' '}
              <span aria-hidden="true">↗</span>
            </button>
            <p className="portfolio-contact-hint">{t('home.contact.hint')}</p>
            {statusMessage && (
              <p
                className={statusType === 'error' ? 'portfolio-contact-error' : 'portfolio-contact-status'}
                role={statusType === 'error' ? 'alert' : 'status'}
              >
                {statusMessage}
              </p>
            )}
            {whatsAppUrl && (
              <a className="portfolio-contact-fallback" href={whatsAppUrl} target="_blank" rel="noopener noreferrer">
                {t('home.contact.whatsappFallback')}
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
