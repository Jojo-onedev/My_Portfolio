import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faArrowRight,
  faCheck,
  faClock,
  faLayerGroup,
  faUser,
  faCalendar,
  faUpRightFromSquare,
} from '@fortawesome/free-solid-svg-icons';
import SEO from '../SEO/SEO';
import { isSupportedLang, localizePath } from '../../utils/i18nRouting';
import { SITE } from '../../seo/siteConfig';
import { absoluteUrl } from '../../seo/meta';
import { buildCaseStudy, findProjectBySlug, getProjectSlug } from '../../data/caseStudies';

const getSafeProjectUrl = (value) => {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value, window.location.origin);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.href;
  } catch {
    return null;
  }
};

const ProjectCaseStudy = () => {
  const { t, i18n } = useTranslation();
  const { lang: routeLang, slug } = useParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError(false);
      try {
        const res = await fetch('/api/projects');
        if (!res.ok) throw new Error('Projects request failed');
        const data = await res.json();
        if (active) setProjects(Array.isArray(data.projects) ? data.projects : []);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => { active = false; };
  }, []);

  const project = useMemo(() => findProjectBySlug(projects, slug), [projects, slug]);

  const neighbours = useMemo(() => {
    if (!project) return { previous: null, next: null };
    const index = projects.findIndex((item) => getProjectSlug(item) === getProjectSlug(project));
    if (index < 0) return { previous: null, next: null };
    return {
      previous: index > 0 ? projects[index - 1] : null,
      next: index < projects.length - 1 ? projects[index + 1] : null,
    };
  }, [projects, project]);

  if (loading) {
    return (
      <section className="portfolio-about py-20">
        <div className="portfolio-container">
          <div
            className="mx-auto h-[460px] max-w-5xl animate-pulse rounded-[32px] border"
            style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
            aria-hidden="true"
          />
        </div>
      </section>
    );
  }

  if (error || !project) {
    return (
      <section className="portfolio-about py-20">
        <SEO noindex />
        <div className="portfolio-container">
          <div
            className="mx-auto max-w-xl rounded-[28px] border p-12 text-center"
            style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
          >
            <p className="text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
              {error ? t('home.projects.loadError') : t('caseStudy.notFound')}
            </p>
            <Link
              to={localizePath('/projects', lang)}
              className="mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
              style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
            >
              <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
              {t('caseStudy.back')}
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const study = buildCaseStudy(project, lang);
  const liveUrl = getSafeProjectUrl(study.link);
  const categoryLabel = t(`projects.filters.${study.category}`, { defaultValue: study.category });
  const metaItems = [
    study.role && { icon: faUser, label: study.roleLabel, value: study.role },
    study.year && { icon: faCalendar, label: study.yearLabel, value: study.year },
    study.duration && { icon: faClock, label: study.durationLabel, value: study.duration },
    study.stack.length > 0 && { icon: faLayerGroup, label: study.stackLabel, value: study.stack.join(' · ') },
  ].filter(Boolean);

  const pageUrl = localizePath(`/projects/${study.slug}`, lang);
  const jsonLd = {
    '@type': 'CreativeWork',
    name: study.title,
    description: study.description || study.solution,
    url: absoluteUrl(pageUrl),
    ...(study.image ? { image: absoluteUrl(study.image) } : {}),
    creator: { '@type': 'Person', name: SITE.name, url: SITE.url },
    ...(study.year ? { dateCreated: study.year } : {}),
    ...(study.stack.length ? { keywords: study.stack.join(', ') } : {}),
  };

  return (
    <>
      <SEO
        title={study.title}
        description={study.description || study.solution}
        image={study.image || undefined}
        url={pageUrl}
        type="article"
        jsonLd={jsonLd}
      />

      <section className="portfolio-about py-16 md:py-20">
        <div className="portfolio-container">
          <Link
            to={localizePath('/projects', lang)}
            className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)] transition-colors hover:text-[var(--pf-red)]"
          >
            <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
            {t('caseStudy.back')}
          </Link>

          <header className="mt-8 grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.3em] [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
                {t('caseStudy.kicker')} · {categoryLabel}
              </p>
              <h1 className="mt-4 text-4xl font-black uppercase leading-[1.05] tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)] md:text-5xl">
                {study.title}
              </h1>
              {study.description && (
                <p className="mt-5 text-lg leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                  {study.description}
                </p>
              )}

              <div className="mt-7 flex flex-wrap gap-3">
                {liveUrl && (
                  <a
                    href={liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-[11px] font-black uppercase tracking-widest [font-family:var(--pf-font-body)] transition-transform hover:-translate-y-0.5"
                    style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
                  >
                    {t('home.projects.visit')}
                    <FontAwesomeIcon icon={faUpRightFromSquare} aria-hidden="true" />
                  </a>
                )}
                <Link
                  to={`${localizePath('/estimation', lang)}?projet=${encodeURIComponent(study.slug)}`}
                  className="inline-flex items-center gap-2 rounded-full border px-6 py-3 text-[11px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text)] transition-colors hover:border-[var(--pf-red)] hover:text-[var(--pf-red)]"
                  style={{ borderColor: 'var(--pf-line)' }}
                >
                  {t('caseStudy.similarCta')}
                </Link>
              </div>
            </div>

            <div
              className="overflow-hidden rounded-[32px] border"
              style={{
                borderColor: 'var(--pf-line)',
                background: 'var(--pf-panel)',
                boxShadow: '0 24px 60px var(--pf-card-shadow)',
              }}
            >
              {study.image ? (
                <img
                  src={study.image}
                  alt={study.title}
                  className="aspect-[16/10] w-full object-cover"
                />
              ) : (
                <div
                  className="flex aspect-[16/10] w-full items-center justify-center"
                  style={{ background: 'linear-gradient(135deg, var(--pf-accent-soft), transparent 70%)' }}
                >
                  <FontAwesomeIcon
                    icon={faLayerGroup}
                    className="text-5xl"
                    style={{ color: 'var(--pf-red)' }}
                    aria-hidden="true"
                  />
                </div>
              )}
            </div>
          </header>

          {metaItems.length > 0 && (
            <dl className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {metaItems.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border p-5"
                  style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
                >
                  <dt className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                    <FontAwesomeIcon icon={item.icon} aria-hidden="true" />
                    {item.label}
                  </dt>
                  <dd className="mt-2 text-sm font-bold leading-snug [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-14 grid gap-6 lg:grid-cols-2">
            <article
              className="rounded-[28px] border p-7 md:p-8"
              style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
            >
              <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                {study.challengeTitle}
              </h2>
              <p className="mt-4 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {study.challenge}
              </p>
            </article>

            <article
              className="rounded-[28px] border p-7 md:p-8"
              style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
            >
              <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                {study.solutionTitle}
              </h2>
              <p className="mt-4 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {study.solution}
              </p>
            </article>
          </div>

          {(study.features.length > 0 || study.outcomes.length > 0) && (
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              {study.features.length > 0 && (
                <article
                  className="rounded-[28px] border p-7 md:p-8"
                  style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
                >
                  <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                    {study.featuresTitle}
                  </h2>
                  <ul className="mt-5 space-y-3">
                    {study.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-3 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                      >
                        <span
                          className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full"
                          style={{ background: 'var(--pf-accent-soft)', color: 'var(--pf-red)' }}
                          aria-hidden="true"
                        >
                          <FontAwesomeIcon icon={faCheck} className="text-[9px]" />
                        </span>
                        {feature}
                      </li>
                    ))}
                  </ul>
                </article>
              )}

              {study.outcomes.length > 0 && (
                <article
                  className="rounded-[28px] border p-7 md:p-8"
                  style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
                >
                  <h2 className="text-2xl font-black uppercase tracking-tighter [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                    {study.outcomesTitle}
                  </h2>
                  <ul className="mt-5 space-y-3">
                    {study.outcomes.map((outcome) => (
                      <li
                        key={outcome}
                        className="flex items-start gap-3 text-sm leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]"
                      >
                        <span
                          className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full"
                          style={{ background: 'var(--pf-accent-soft)', color: 'var(--pf-red)' }}
                          aria-hidden="true"
                        >
                          <FontAwesomeIcon icon={faCheck} className="text-[9px]" />
                        </span>
                        {outcome}
                      </li>
                    ))}
                  </ul>
                </article>
              )}
            </div>
          )}

          <div
            className="mt-12 flex flex-col items-start justify-between gap-5 rounded-[28px] border p-7 md:flex-row md:items-center md:p-8"
            style={{ borderColor: 'var(--pf-accent-line)', background: 'var(--pf-panel)' }}
          >
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.3em] [font-family:var(--pf-font-body)] text-[var(--pf-red)]">
                {t('caseStudy.ctaKicker')}
              </p>
              <p className="mt-2 text-xl font-black leading-tight [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                {t('caseStudy.ctaTitle')}
              </p>
            </div>
            <Link
              to={localizePath('/estimation', lang)}
              className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-[11px] font-black uppercase tracking-widest [font-family:var(--pf-font-body)]"
              style={{ background: 'var(--pf-red)', color: 'var(--pf-on-red)' }}
            >
              {t('caseStudy.ctaButton')}
              <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
            </Link>
          </div>

          {(neighbours.previous || neighbours.next) && (
            <nav
              className="mt-10 grid gap-4 sm:grid-cols-2"
              aria-label={t('caseStudy.navigation')}
            >
              {neighbours.previous ? (
                <Link
                  to={localizePath(`/projects/${getProjectSlug(neighbours.previous)}`, lang)}
                  className="group rounded-2xl border p-5 transition-colors hover:border-[var(--pf-red)]"
                  style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
                >
                  <span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                    <FontAwesomeIcon icon={faArrowLeft} aria-hidden="true" />
                    {t('home.projects.previous')}
                  </span>
                  <span className="mt-2 block text-base font-bold [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                    {neighbours.previous.title}
                  </span>
                </Link>
              ) : <span />}

              {neighbours.next && (
                <Link
                  to={localizePath(`/projects/${getProjectSlug(neighbours.next)}`, lang)}
                  className="group rounded-2xl border p-5 text-right transition-colors hover:border-[var(--pf-red)]"
                  style={{ borderColor: 'var(--pf-line)', background: 'var(--pf-panel)' }}
                >
                  <span className="flex items-center justify-end gap-2 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                    {t('home.projects.next')}
                    <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
                  </span>
                  <span className="mt-2 block text-base font-bold [font-family:var(--pf-font-display)] text-[var(--pf-text)]">
                    {neighbours.next.title}
                  </span>
                </Link>
              )}
            </nav>
          )}
        </div>
      </section>
    </>
  );
};

export default ProjectCaseStudy;
