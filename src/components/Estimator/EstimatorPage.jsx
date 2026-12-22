import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faWhatsapp } from '@fortawesome/free-brands-svg-icons';
import {
  faArrowRight,
  faCalculator,
  faCheck,
  faClock,
  faCopy,
  faLock,
  faTag,
} from '@fortawesome/free-solid-svg-icons';
import SEO from '../SEO/SEO';
import { formatPrice } from '../../utils/currency';
import { isSupportedLang, localizePath } from '../../utils/i18nRouting';
import {
  ESTIMATE_DRAFT_KEY,
  ESTIMATOR_OPTIONS,
  ESTIMATOR_PAGES,
  ESTIMATOR_TYPES,
  ESTIMATOR_URGENCY,
  buildEstimateSummary,
  computeEstimate,
} from '../../data/estimator';

const WHATSAPP_NUMBER = '22664740266';

const EstimatorPage = () => {
  const { t, i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const [searchParams] = useSearchParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');

  const initialType = useMemo(() => {
    const requested = searchParams.get('type');
    if (ESTIMATOR_TYPES.some((item) => item.id === requested)) return requested;
    const project = searchParams.get('projet');
    if (project === 'dev') return 'application-web';
    if (project) return 'site-vitrine';
    return ESTIMATOR_TYPES[0].id;
  }, [searchParams]);

  const [typeId, setTypeId] = useState(initialType);
  const [pagesId, setPagesId] = useState(ESTIMATOR_PAGES[0].id);
  const [optionIds, setOptionIds] = useState([]);
  const [urgencyId, setUrgencyId] = useState(ESTIMATOR_URGENCY[0].id);
  const [copyStatus, setCopyStatus] = useState('idle');

  useEffect(() => {
    setTypeId(initialType);
  }, [initialType]);

  const estimate = useMemo(
    () => computeEstimate({ typeId, pagesId, optionIds, urgencyId }),
    [typeId, pagesId, optionIds, urgencyId]
  );
  const summary = useMemo(() => buildEstimateSummary(estimate, lang), [estimate, lang]);

  const toggleOption = (id) => {
    setOptionIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  };

  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    `${t('estimator.whatsappGreeting')}\n\n${summary.text}`
  )}`;

  const prepareRequest = () => {
    try {
      sessionStorage.setItem(
        ESTIMATE_DRAFT_KEY,
        JSON.stringify({
          projectType: estimate.type.contactType,
          budget: summary.budget,
          message: summary.text,
        })
      );
    } catch {
      // Storage unavailable: the visitor can still copy the summary.
    }
  };

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(summary.text);
      setCopyStatus('copied');
      setTimeout(() => setCopyStatus('idle'), 2500);
    } catch {
      setCopyStatus('error');
    }
  };

  const cardStyle = {
    borderColor: 'var(--pf-line)',
    background: 'var(--pf-panel)',
  };

  const optionButton = (active) => ({
    borderColor: active ? 'var(--pf-red)' : 'var(--pf-line)',
    background: active ? 'var(--pf-accent-soft)' : 'transparent',
    color: 'var(--pf-text)',
  });

  return (
    <>
      <SEO title={t('estimator.seoTitle')} description={t('estimator.seoDescription')} />

      <section className="portfolio-about py-16 md:py-20">
        <div className="portfolio-container">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
              {t('estimator.kicker')}
            </p>
            <h1 className="mt-4 text-4xl font-black uppercase leading-[1.05] tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-5xl">
              {t('estimator.title')}
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              {t('estimator.description')}
            </p>
          </div>

          <div className="mt-12 grid gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:items-start">
            <div className="space-y-6">
              <div className="rounded-[28px] border p-6 md:p-8" style={cardStyle}>
                <h2 className="text-xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                  <span className="mr-2 text-[var(--pf-red)]">01</span>
                  {t('estimator.typeTitle')}
                </h2>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {ESTIMATOR_TYPES.map((item) => {
                    const active = typeId === item.id;
                    const copy = item[lang] || item.fr;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTypeId(item.id)}
                        aria-pressed={active}
                        className="rounded-2xl border p-4 text-left transition-colors"
                        style={optionButton(active)}
                      >
                        <span className="flex items-center justify-between gap-2 text-sm font-bold [font-family:var(--pf-font-body)]">
                          {copy.label}
                          {active && (
                            <FontAwesomeIcon
                              icon={faCheck}
                              className="text-[10px]"
                              style={{ color: 'var(--pf-red)' }}
                              aria-hidden="true"
                            />
                          )}
                        </span>
                        <span className="mt-1.5 block text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                          {copy.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-[28px] border p-6 md:p-8" style={cardStyle}>
                <h2 className="text-xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                  <span className="mr-2 text-[var(--pf-red)]">02</span>
                  {t('estimator.pagesTitle')}
                </h2>
                <div className="mt-5 flex flex-wrap gap-3">
                  {ESTIMATOR_PAGES.map((item) => {
                    const active = pagesId === item.id;
                    const copy = item[lang] || item.fr;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setPagesId(item.id)}
                        aria-pressed={active}
                        className="rounded-full border px-5 py-2.5 text-xs font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] transition-colors"
                        style={optionButton(active)}
                      >
                        {copy.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-[28px] border p-6 md:p-8" style={cardStyle}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                    <span className="mr-2 text-[var(--pf-red)]">03</span>
                    {t('estimator.optionsTitle')}
                  </h2>
                  <span className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                    {t('estimator.optionsHint')}
                  </span>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {ESTIMATOR_OPTIONS.map((option) => {
                    const active = optionIds.includes(option.id);
                    const copy = option[lang] || option.fr;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => toggleOption(option.id)}
                        aria-pressed={active}
                        className="flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors"
                        style={optionButton(active)}
                      >
                        <span
                          className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-md border"
                          style={{
                            borderColor: active ? 'var(--pf-red)' : 'var(--pf-line)',
                            background: active ? 'var(--pf-red)' : 'transparent',
                            color: active ? 'var(--pf-on-red)' : 'transparent',
                          }}
                          aria-hidden="true"
                        >
                          <FontAwesomeIcon icon={faCheck} className="text-[9px]" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-bold [font-family:var(--pf-font-body)]">
                            {copy.label}
                          </span>
                          <span className="mt-1 block text-[11px] [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                            + {formatPrice(option.add, estimate.currency, lang)}
                            {option.recurring ? ` ${t('estimator.perMonth')}` : ''}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-[28px] border p-6 md:p-8" style={cardStyle}>
                <h2 className="text-xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                  <span className="mr-2 text-[var(--pf-red)]">04</span>
                  {t('estimator.urgencyTitle')}
                </h2>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {ESTIMATOR_URGENCY.map((item) => {
                    const active = urgencyId === item.id;
                    const copy = item[lang] || item.fr;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setUrgencyId(item.id)}
                        aria-pressed={active}
                        className="rounded-2xl border p-4 text-left transition-colors"
                        style={optionButton(active)}
                      >
                        <span className="block text-sm font-bold [font-family:var(--pf-font-body)]">
                          {copy.label}
                        </span>
                        <span className="mt-1 block text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                          {copy.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <aside
              className="rounded-[28px] border p-6 md:p-8 lg:sticky lg:top-24"
              style={{
                borderColor: 'var(--pf-accent-line)',
                background: 'var(--pf-panel)',
                boxShadow: '0 24px 60px var(--pf-card-shadow)',
              }}
              aria-live="polite"
            >
              <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.3em] [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
                <FontAwesomeIcon icon={faCalculator} aria-hidden="true" />
                {t('estimator.summaryKicker')}
              </p>
              <p className="mt-4 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {t('estimator.rangeLabel')}
              </p>
              <p className="mt-1 text-3xl font-black leading-tight [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                {formatPrice(estimate.rangeMin, estimate.currency, lang)}
                <span className="mx-1 text-[var(--pf-text-soft)]">–</span>
                {formatPrice(estimate.rangeMax, estimate.currency, lang)}
              </p>

              <p className="mt-5 flex items-center gap-2 text-sm font-bold [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                <FontAwesomeIcon
                  icon={faClock}
                  className="text-[var(--pf-text-soft)]"
                  aria-hidden="true"
                />
                {t('estimator.delayRange', { min: estimate.daysMin, max: estimate.daysMax })}
              </p>

              <ul className="mt-5 space-y-2 border-t pt-5 text-xs leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]" style={{ borderColor: 'var(--pf-line)' }}>
                <li className="flex items-start gap-2">
                  <FontAwesomeIcon icon={faCheck} className="mt-0.5 text-[var(--pf-red)]" aria-hidden="true" />
                  {summary.typeLabel}
                </li>
                <li className="flex items-start gap-2">
                  <FontAwesomeIcon icon={faCheck} className="mt-0.5 text-[var(--pf-red)]" aria-hidden="true" />
                  {summary.pagesLabel}
                </li>
                {summary.optionsLabels.map((label) => (
                  <li key={label} className="flex items-start gap-2">
                    <FontAwesomeIcon icon={faCheck} className="mt-0.5 text-[var(--pf-red)]" aria-hidden="true" />
                    {label}
                  </li>
                ))}
                <li className="flex items-start gap-2">
                  <FontAwesomeIcon icon={faCheck} className="mt-0.5 text-[var(--pf-red)]" aria-hidden="true" />
                  {summary.urgencyLabel}
                </li>
              </ul>

              {estimate.recurringMonthly > 0 && (
                <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                  <FontAwesomeIcon icon={faTag} className="mt-0.5" aria-hidden="true" />
                  {t('estimator.recurringNote', {
                    amount: formatPrice(estimate.recurringMonthly, estimate.currency, lang),
                  })}
                </p>
              )}

              <p className="mt-4 text-[11px] leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {t('estimator.indicativeNote')}
              </p>

              <div className="mt-6 space-y-3">
                <Link
                  to={`${localizePath('/', lang)}#contact`}
                  onClick={prepareRequest}
                  className="flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 text-[11px] font-black uppercase tracking-widest [font-family:var(--pf-font-body)] transition-transform hover:-translate-y-0.5"
                  style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
                >
                  {t('estimator.submit')}
                  <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
                </Link>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-full border px-6 py-4 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text)] transition-colors hover:border-[var(--pf-red)] hover:text-[var(--pf-red)]"
                  style={{ borderColor: 'var(--pf-line)' }}
                >
                  <FontAwesomeIcon icon={faWhatsapp} aria-hidden="true" />
                  {t('estimator.whatsapp')}
                </a>
                <button
                  type="button"
                  onClick={copySummary}
                  className="flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)] transition-colors hover:text-[var(--pf-red)]"
                >
                  <FontAwesomeIcon icon={faCopy} aria-hidden="true" />
                  {copyStatus === 'copied' ? t('estimator.copied') : t('estimator.copy')}
                </button>
                {copyStatus === 'error' && (
                  <p className="text-center text-[11px] leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-red)]" role="alert">
                    {t('estimator.copyError')}
                  </p>
                )}
              </div>

              <p className="mt-5 flex items-start gap-2 border-t pt-5 text-[10px] leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]" style={{ borderColor: 'var(--pf-line)' }}>
                <FontAwesomeIcon icon={faLock} className="mt-0.5" aria-hidden="true" />
                {t('estimator.privacyNote')}
              </p>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
};

export default EstimatorPage;
