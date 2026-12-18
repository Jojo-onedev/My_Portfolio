import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRightIcon,
  ExclamationCircleIcon,
  SearchIcon,
  XIcon,
} from '@heroicons/react/outline';
import SEO from '../SEO/SEO';
import { isSupportedLang, localizePath } from '../../utils/i18nRouting';

const COPY = {
  fr: {
    eyebrow: 'Recherche',
    title: 'Que cherchez-vous ?',
    description:
      'Trouvez un service, une formation, un projet ou une page du site en quelques lettres.',
    placeholder: 'Rechercher un service, une formation, un projet…',
    submit: 'Rechercher',
    clear: 'Effacer',
    loading: 'Recherche en cours…',
    results: (count, query) =>
      `${count} résultat${count > 1 ? 's' : ''} pour « ${query} »`,
    prompt: 'Saisissez au moins 2 caractères pour lancer la recherche.',
    emptyTitle: 'Aucun résultat',
    emptyText: 'Essayez un mot-clé plus court ou parcourez les services et la boutique.',
    error: 'La recherche a échoué. Réessayez dans un instant.',
    suggestions: 'Suggestions',
    suggestionList: ['site web', 'application', 'boutique', 'SEO', 'formation', 'React'],
    browseServices: 'Voir les services',
    browseShop: 'Voir la boutique',
    types: {
      page: 'Page',
      service: 'Service',
      product: 'Formation',
      bundle: 'Pack',
      project: 'Projet',
    },
  },
  en: {
    eyebrow: 'Search',
    title: 'What are you looking for?',
    description:
      'Find a service, a course, a project or a page of the site in a few letters.',
    placeholder: 'Search for a service, a course, a project…',
    submit: 'Search',
    clear: 'Clear',
    loading: 'Searching…',
    results: (count, query) =>
      `${count} result${count > 1 ? 's' : ''} for “${query}”`,
    prompt: 'Type at least 2 characters to start searching.',
    emptyTitle: 'No results',
    emptyText: 'Try a shorter keyword or browse the services and the shop.',
    error: 'Search failed. Please try again in a moment.',
    suggestions: 'Suggestions',
    suggestionList: ['website', 'application', 'shop', 'SEO', 'course', 'React'],
    browseServices: 'Browse services',
    browseShop: 'Browse shop',
    types: {
      page: 'Page',
      service: 'Service',
      product: 'Course',
      bundle: 'Bundle',
      project: 'Project',
    },
  },
};

const TYPE_STYLES = {
  service: { background: 'var(--pf-red)', color: 'var(--pf-on-red)' },
  product: { background: 'var(--pf-soft)', color: 'var(--pf-text)' },
  bundle: { background: 'var(--pf-soft)', color: 'var(--pf-text)' },
  project: { background: 'var(--pf-soft)', color: 'var(--pf-text)' },
  page: { background: 'var(--pf-soft)', color: 'var(--pf-text-soft)' },
};

const SearchPage = () => {
  const { i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang)
    ? routeLang
    : i18n.language?.startsWith('en')
      ? 'en'
      : 'fr';
  const copy = COPY[lang];

  const [searchParams, setSearchParams] = useSearchParams();
  const urlQuery = searchParams.get('q') || '';
  const query = urlQuery.trim();

  const [draft, setDraft] = useState(urlQuery);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const requestRef = useRef(0);

  useEffect(() => {
    setDraft(urlQuery);
  }, [urlQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = draft.trim();
      if (next === urlQuery) return;
      if (next.length >= 2) {
        setSearchParams({ q: next }, { replace: true });
      } else if (!next && urlQuery) {
        setSearchParams({}, { replace: true });
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [draft, urlQuery, setSearchParams]);

  useEffect(() => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;

    if (query.length < 2) {
      setResults([]);
      setError('');
      setLoading(false);
      setSearched(false);
      return undefined;
    }

    const controller = new AbortController();
    setLoading(true);
    setError('');
    setSearched(true);

    fetch(`/api/search?q=${encodeURIComponent(query)}&lang=${lang}`, {
      headers: { accept: 'application/json' },
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'search_failed');
        return data;
      })
      .then((data) => {
        if (requestRef.current !== requestId) return;
        setResults(Array.isArray(data.results) ? data.results : []);
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        if (requestRef.current !== requestId) return;
        setResults([]);
        setError(copy.error);
      })
      .finally(() => {
        if (requestRef.current !== requestId) return;
        setLoading(false);
      });

    return () => controller.abort();
  }, [query, lang, copy.error]);

  const formatter = useMemo(
    () => new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'fr-FR'),
    [lang]
  );

  const submit = (event) => {
    event.preventDefault();
    const next = draft.trim();
    if (next.length >= 2) {
      setSearchParams({ q: next }, { replace: true });
    }
  };

  const clear = () => {
    setDraft('');
    setSearchParams({}, { replace: true });
  };

  const applySuggestion = (value) => {
    setDraft(value);
    setSearchParams({ q: value }, { replace: true });
  };

  return (
    <>
      <SEO noindex />
      <section className="portfolio-about py-20">
        <div className="portfolio-container">
          <div className="portfolio-section-intro mx-auto max-w-3xl text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-[var(--pf-red)] [font-family:var(--pf-font-body)]">
              {copy.eyebrow}
            </p>
            <h1 className="mt-4 text-4xl font-black uppercase tracking-tighter text-[var(--pf-text)] [font-family:var(--pf-font-display)] md:text-5xl">
              {copy.title}
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
              {copy.description}
            </p>

            <form onSubmit={submit} role="search" className="mx-auto mt-8 flex max-w-2xl gap-3">
              <label className="relative flex-1">
                <span className="sr-only">{copy.placeholder}</span>
                <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--pf-text-soft)]" />
                <input
                  type="search"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={copy.placeholder}
                  autoComplete="off"
                  className="w-full rounded-full border py-4 pl-12 pr-12 text-base text-[var(--pf-text)] placeholder:text-[var(--pf-text-soft)] focus:border-[var(--pf-red)] focus:outline-none [font-family:var(--pf-font-body)]"
                  style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
                />
                {draft && (
                  <button
                    type="button"
                    onClick={clear}
                    aria-label={copy.clear}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--pf-text-soft)] hover:text-[var(--pf-text)]"
                  >
                    <XIcon className="h-5 w-5" />
                  </button>
                )}
              </label>
              <button
                type="submit"
                className="rounded-full px-6 py-4 text-[11px] font-black uppercase tracking-widest [font-family:var(--pf-font-body)]"
                style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
              >
                {copy.submit}
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                {copy.suggestions}
              </span>
              {copy.suggestionList.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => applySuggestion(suggestion)}
                  className="rounded-full border px-4 py-2 text-xs font-medium text-[var(--pf-text-soft)] transition-colors hover:text-[var(--pf-text)] [font-family:var(--pf-font-body)]"
                  style={{ borderColor: 'var(--pf-line)' }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>

          <div className="mx-auto mt-14 max-w-4xl" aria-live="polite">
            {query.length < 2 ? (
              <div className="rounded-[28px] border p-8 text-center" style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}>
                <p className="text-sm text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                  {copy.prompt}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Link
                    to={localizePath('/services', lang)}
                    className="rounded-full border px-5 py-3 text-[11px] font-bold uppercase tracking-widest text-[var(--pf-text)] [font-family:var(--pf-font-body)]"
                    style={{ borderColor: 'var(--pf-line)' }}
                  >
                    {copy.browseServices}
                  </Link>
                  <Link
                    to={localizePath('/boutique', lang)}
                    className="rounded-full border px-5 py-3 text-[11px] font-bold uppercase tracking-widest text-[var(--pf-text)] [font-family:var(--pf-font-body)]"
                    style={{ borderColor: 'var(--pf-line)' }}
                  >
                    {copy.browseShop}
                  </Link>
                </div>
              </div>
            ) : loading ? (
              <p className="py-10 text-center text-xs font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                {copy.loading}
              </p>
            ) : error ? (
              <div
                role="alert"
                className="flex items-center gap-3 rounded-2xl border px-5 py-4 text-sm text-[var(--pf-status-bad)] [font-family:var(--pf-font-body)]"
                style={{ borderColor: 'rgba(185, 28, 28, 0.35)' }}
              >
                <ExclamationCircleIcon className="h-5 w-5 flex-shrink-0" />
                {error}
              </div>
            ) : results.length > 0 ? (
              <>
                <p className="mb-6 text-xs font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                  {copy.results(results.length, query)}
                </p>
                <ul className="grid gap-4 md:grid-cols-2">
                  {results.map((item) => {
                    const badge = copy.types[item.type] || copy.types.page;
                    return (
                      <li key={`${item.type}:${item.url}:${item.title}`}>
                        <Link
                          to={item.url}
                          className="group flex h-full flex-col gap-3 rounded-[24px] border p-6 transition-colors hover:border-[var(--pf-red)]"
                          style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span
                              className="rounded-full px-3 py-1 text-[9px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                              style={TYPE_STYLES[item.type] || TYPE_STYLES.page}
                            >
                              {badge}
                            </span>
                            {item.price > 0 && (
                              <span className="text-xs font-bold text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                                {formatter.format(item.price)} {item.currency}
                              </span>
                            )}
                          </div>
                          <h2 className="text-lg font-black leading-tight text-[var(--pf-text)] [font-family:var(--pf-font-display)]">
                            {item.title}
                          </h2>
                          {item.description && (
                            <p className="text-sm leading-relaxed text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                              {item.description}
                            </p>
                          )}
                          <span className="mt-auto inline-flex items-center gap-2 pt-2 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-red)] [font-family:var(--pf-font-body)]">
                            {copy.types[item.type] || copy.types.page}
                            <ArrowRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : searched ? (
              <div className="rounded-[28px] border p-8 text-center" style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}>
                <h2 className="text-xl font-black text-[var(--pf-text)] [font-family:var(--pf-font-display)]">
                  {copy.emptyTitle}
                </h2>
                <p className="mt-2 text-sm text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                  {copy.emptyText}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Link
                    to={localizePath('/services', lang)}
                    className="rounded-full border px-5 py-3 text-[11px] font-bold uppercase tracking-widest text-[var(--pf-text)] [font-family:var(--pf-font-body)]"
                    style={{ borderColor: 'var(--pf-line)' }}
                  >
                    {copy.browseServices}
                  </Link>
                  <Link
                    to={localizePath('/boutique', lang)}
                    className="rounded-full border px-5 py-3 text-[11px] font-bold uppercase tracking-widest text-[var(--pf-text)] [font-family:var(--pf-font-body)]"
                    style={{ borderColor: 'var(--pf-line)' }}
                  >
                    {copy.browseShop}
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </>
  );
};

export default SearchPage;
