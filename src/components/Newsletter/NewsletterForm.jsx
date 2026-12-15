import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

export default function NewsletterForm({ source = 'footer', compact = false }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'fr';
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | success | active | error
  const [message, setMessage] = useState('');

  const copy = useMemo(() => ({
    title: t('newsletter.title', { defaultValue: lang === 'en' ? 'Monthly newsletter' : 'Newsletter mensuelle' }),
    desc: t('newsletter.description', { defaultValue: lang === 'en'
      ? 'One email per month: project behind-the-scenes and practical web/SEO tips for SMEs. Bonus: a 10-point SEO checklist.'
      : 'Un e-mail par mois : coulisses de projets et conseils web/SEO concrets pour PME. Bonus : une checklist SEO en 10 points.' }),
    placeholder: t('newsletter.placeholder', { defaultValue: lang === 'en' ? 'Your email address' : 'Votre adresse e-mail' }),
    cta: t('newsletter.cta', { defaultValue: lang === 'en' ? 'Get the checklist' : 'Recevoir la checklist' }),
    sending: t('newsletter.sending', { defaultValue: lang === 'en' ? 'Sending...' : 'Envoi...' }),
    consent: t('newsletter.consent', { defaultValue: lang === 'en' ? 'No spam. Unsubscribe in one click.' : 'Pas de spam. Désinscription en un clic.' }),
    invalid: t('newsletter.invalid', { defaultValue: lang === 'en' ? 'Please enter a valid email.' : 'Veuillez entrer un e-mail valide.' }),
    success: t('newsletter.success', { defaultValue: lang === 'en' ? 'Check your inbox to confirm your subscription.' : 'Vérifiez votre boîte mail pour confirmer votre inscription.' }),
    active: t('newsletter.active', { defaultValue: lang === 'en' ? 'You are already subscribed.' : 'Vous êtes déjà inscrit.' }),
    error: t('newsletter.error', { defaultValue: lang === 'en' ? 'Something went wrong. Please try again.' : 'Une erreur est survenue. Réessayez.' }),
  }), [t, lang]);

  const onSubmit = async (e) => {
    e.preventDefault();
    const value = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
      setStatus('error');
      setMessage(copy.invalid);
      return;
    }

    setStatus('loading');
    setMessage('');
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: value, lang, source }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || data?.error || 'newsletter_error');
      if (data?.status === 'active') {
        setStatus('active');
        setMessage(copy.active);
      } else {
        setStatus('success');
        setMessage(copy.success);
        setEmail('');
      }
    } catch {
      setStatus('error');
      setMessage(copy.error);
    }
  };

  return (
    <div className={compact ? '' : 'mt-8'}>
      <p className="text-[10px] uppercase tracking-[0.24em] mb-3 [font-family:var(--pf-font-mono)] text-[var(--pf-text-soft)]">
        {copy.title}
      </p>
      {!compact && (
        <p className="mb-4 text-[12px] leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)] max-w-sm">
          {copy.desc}
        </p>
      )}
      <form onSubmit={onSubmit} className="flex flex-col sm:flex-row gap-2" aria-label={copy.title}>
        <label className="sr-only" htmlFor={`newsletter-email-${source}`}>{copy.placeholder}</label>
        <input
          id={`newsletter-email-${source}`}
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={copy.placeholder}
          className="min-w-0 flex-1 rounded-full border px-4 py-3 text-[13px] [font-family:var(--pf-font-body)] bg-transparent outline-none transition-colors"
          style={{ borderColor: 'var(--pf-line)', color: 'var(--pf-text)' }}
          disabled={status === 'loading'}
        />
        <button
          type="submit"
          disabled={status === 'loading'}
          className="rounded-full px-5 py-3 text-[11px] uppercase tracking-[0.18em] [font-family:var(--pf-font-mono)] text-white disabled:opacity-60"
          style={{ background: 'var(--pf-red)' }}
        >
          {status === 'loading' ? copy.sending : copy.cta}
        </button>
      </form>
      <p className="mt-2 text-[11px] leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
        {copy.consent}
      </p>
      {message && (
        <p
          className="mt-2 text-[12px] leading-relaxed [font-family:var(--pf-font-body)]"
          style={{ color: status === 'error' ? '#b91c1c' : 'var(--pf-text)' }}
          role="status"
          aria-live="polite"
        >
          {message}
        </p>
      )}
    </div>
  );
}
