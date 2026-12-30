import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getProjectSlug } from '../../data/caseStudies';
import { isSupportedLang, localizePath } from '../../utils/i18nRouting';

const Arrow = () => (
  <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false">
    <path d="M2.4 9.6 9.6 2.4M3.8 2.4h5.8v5.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const NovuProjects = () => {
  const { t, i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const lang = isSupportedLang(routeLang) ? routeLang : (i18n.language?.startsWith('en') ? 'en' : 'fr');
  const [projects, setProjects] = useState([]);
  const [state, setState] = useState('loading');
  const trackRef = useRef(null);
  const fillRef = useRef(null);
  const pointerRef = useRef({ active: false, startX: 0, startScroll: 0, moved: false });
  const draggedRef = useRef(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch('/api/projects');
        if (!response.ok) throw new Error(`Projects request failed: ${response.status}`);
        const data = await response.json();
        if (!active) return;
        const entries = Array.isArray(data.projects)
          ? data.projects.filter((project) => project && project.title)
          : [];
        setProjects(entries);
        setState('ready');
      } catch (error) {
        console.error('Unable to load projects:', error);
        if (active) setState('error');
      }
    };
    load();
    return () => { active = false; };
  }, []);

  const items = useMemo(() => {
    if (projects.length === 0) return [];
    if (projects.length === 1) return projects;
    const copies = Math.max(2, Math.ceil(6 / projects.length));
    return Array.from({ length: copies }, () => projects).flat();
  }, [projects]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || items.length === 0) return undefined;

    let stopped = false;
    let rafId = 0;
    let lastTime = performance.now();

    const updateProgress = () => {
      const fill = fillRef.current;
      if (!fill) return;
      const visible = Math.min(1, track.clientWidth / Math.max(1, track.scrollWidth));
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      const fraction = maxScroll > 0 ? track.scrollLeft / maxScroll : 0;
      const width = visible + (1 - visible) * Math.min(1, Math.max(0, fraction));
      fill.style.transform = `scaleX(${width.toFixed(4)})`;
    };

    const stop = () => {
      stopped = true;
    };

    const tick = (now) => {
      const dt = Math.min(48, now - lastTime);
      lastTime = now;
      if (!stopped && !pointerRef.current.active) {
        track.scrollLeft += 0.03 * dt;
        if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 1) {
          track.scrollLeft = 0;
        }
      }
      updateProgress();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    const onScroll = () => updateProgress();
    const onWheel = () => stop();
    const onTouchStart = () => stop();
    const onPointerDown = (event) => {
      stop();
      if (event.pointerType !== 'mouse') return;
      pointerRef.current = {
        active: true,
        startX: event.clientX,
        startScroll: track.scrollLeft,
        moved: false,
      };
      draggedRef.current = false;
      track.classList.add('is-dragging');
      if (track.setPointerCapture) {
        try { track.setPointerCapture(event.pointerId); } catch { /* ignore */ }
      }
    };
    const onPointerMove = (event) => {
      const pointer = pointerRef.current;
      if (!pointer.active) return;
      const delta = event.clientX - pointer.startX;
      if (Math.abs(delta) > 5) {
        pointer.moved = true;
        draggedRef.current = true;
      }
      track.scrollLeft = pointer.startScroll - delta;
    };
    const endDrag = () => {
      if (!pointerRef.current.active) return;
      pointerRef.current.active = false;
      track.classList.remove('is-dragging');
      window.setTimeout(() => { draggedRef.current = false; }, 0);
    };

    track.addEventListener('scroll', onScroll, { passive: true });
    track.addEventListener('wheel', onWheel, { passive: true });
    track.addEventListener('touchstart', onTouchStart, { passive: true });
    track.addEventListener('pointerdown', onPointerDown);
    track.addEventListener('pointermove', onPointerMove);
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
    window.addEventListener('resize', updateProgress);
    updateProgress();

    return () => {
      window.cancelAnimationFrame(rafId);
      track.removeEventListener('scroll', onScroll);
      track.removeEventListener('wheel', onWheel);
      track.removeEventListener('touchstart', onTouchStart);
      track.removeEventListener('pointerdown', onPointerDown);
      track.removeEventListener('pointermove', onPointerMove);
      track.removeEventListener('pointerup', endDrag);
      track.removeEventListener('pointercancel', endDrag);
      window.removeEventListener('resize', updateProgress);
    };
  }, [items.length]);

  const titleLines = t('novu.sections.projectsTitle', { returnObjects: true });
  const categoryLabel = (category) => {
    const key = `projects.filters.${category}`;
    const translated = t(key, { defaultValue: '' });
    return translated && translated !== key ? translated : (category || t('home.projects.category'));
  };

  return (
    <section id="projects" className="nv-projects">
      <div className="nv-projects-head">
        <p className="nv-kicker">{t('novu.sections.projectsLabel')}</p>
        <h2 className="nv-section-title">
          {(Array.isArray(titleLines) ? titleLines : []).map((line) => (
            <span key={line}>{line}</span>
          ))}
        </h2>
        <p className="nv-projects-description">{t('home.projects.description')}</p>
      </div>

      {state === 'error' && (
        <p className="nv-projects-message" role="alert">{t('home.projects.loadError')}</p>
      )}
      {state === 'ready' && items.length === 0 && (
        <p className="nv-projects-message">{t('home.projects.empty')}</p>
      )}

      {items.length > 0 && (
        <>
          <div
            ref={trackRef}
            className="nv-projects-track"
            role="region"
            aria-label={t('home.projects.carouselLabel')}
            tabIndex={0}
          >
            {items.map((project, index) => {
              const slug = getProjectSlug(project);
              const number = String((index % projects.length) + 1).padStart(2, '0');
              return (
                <Link
                  key={`${slug}-${index}`}
                  to={localizePath(`/projects/${slug}`, lang)}
                  className="nv-project-card"
                  onClick={(event) => {
                    if (draggedRef.current) event.preventDefault();
                  }}
                >
                  <span className="nv-project-art" aria-hidden="true">
                    {project.image ? (
                      <img src={project.image} alt="" loading="lazy" decoding="async" />
                    ) : (
                      <span className="nv-project-placeholder">{project.title.slice(0, 2)}</span>
                    )}
                  </span>
                  <span className="nv-project-caption">
                    <span className="nv-project-name">{project.title}</span>
                    <span className="nv-project-meta">{number} · {String(categoryLabel(project.category)).toUpperCase()}</span>
                  </span>
                </Link>
              );
            })}
          </div>
          <div className="nv-projects-progress" aria-hidden="true">
            <span ref={fillRef} />
          </div>
        </>
      )}

      <div className="nv-projects-footer">
        <Link className="nv-text-link" to={localizePath('/projects', lang)}>
          {t('novu.sections.projectsCta')} <Arrow />
        </Link>
        <p className="nv-projects-footer-note">{t('home.projects.kicker')}</p>
      </div>
    </section>
  );
};

export default NovuProjects;
