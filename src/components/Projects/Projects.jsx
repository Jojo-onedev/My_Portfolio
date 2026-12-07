import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import ParticleWord from '../ParticleWord/ParticleWord';
import DepthCarousel from '../DepthCarousel/DepthCarousel';
import SEO from '../SEO/SEO';
import { isSupportedLang, localizePath } from '../../utils/i18nRouting';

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

const Projects = ({ archive = false }) => {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const closeButtonRef = useRef(null);
  const previousFocusRef = useRef(null);
  const pointerStartRef = useRef(null);
  const { t, i18n } = useTranslation();
  const { lang: routeLang } = useParams();
  const isEnglish = i18n.language?.startsWith('en');
  const lang = isSupportedLang(routeLang) ? routeLang : (isEnglish ? 'en' : 'fr');

  useEffect(() => {
    let active = true;

    const fetchProjects = async () => {
      try {
        const response = await fetch('/api/projects');
        if (!response.ok) throw new Error(`Projects request failed: ${response.status}`);
        const data = await response.json();
        if (active) setProjects(Array.isArray(data.projects) ? data.projects : []);
      } catch (error) {
        console.error('Unable to load projects:', error);
        if (active) setLoadError(true);
      }
    };

    fetchProjects();
    return () => { active = false; };
  }, []);

  const categories = [
    { id: 'all', label: t('projects.filters.all') },
    { id: 'web', label: t('projects.filters.web') },
    { id: 'dev', label: t('projects.filters.dev') },
    { id: 'ui', label: t('projects.filters.ui') }
  ];

  const filteredProjects = useMemo(() => (
    selectedCategory === 'all'
      ? projects
      : projects.filter((project) => project.category === selectedCategory)
  ), [projects, selectedCategory]);

  const carouselItems = useMemo(() => filteredProjects.map((project, index) => ({
    id: project.id || project.slug || `${project.title}-${index}`,
    image: project.image || '',
    alt: project.title || '',
    project
  })), [filteredProjects]);

  const activeProject = filteredProjects[activeIndex] || filteredProjects[0] || null;

  useEffect(() => {
    if (!selectedProject) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setSelectedProject(null);
      if (event.key !== 'Tab') return;
      const dialog = closeButtonRef.current?.closest('[role="dialog"]');
      const focusable = dialog?.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [selectedProject]);

  const showProject = (project, trigger) => {
    previousFocusRef.current = trigger;
    setSelectedProject(project);
  };

  const moveCarousel = (step) => {
    setActiveIndex((index) => (
      filteredProjects.length ? (index + step + filteredProjects.length) % filteredProjects.length : 0
    ));
  };

  const getCarouselOffset = (index) => {
    const length = filteredProjects.length;
    let offset = index - activeIndex;
    if (offset > length / 2) offset -= length;
    if (offset < -length / 2) offset += length;
    return offset;
  };

  const renderProject = (project, index, offset = 0) => {
    const sideDistance = Math.abs(offset);
    const isActive = !archive && offset === 0;
    return (
      <article
        className={`portfolio-project-card${archive ? ' portfolio-project-card--archive' : ''}${isActive ? ' portfolio-project-card--active' : ''}`}
        key={project.id || project.slug || `${project.title}-${index}`}
        style={archive ? undefined : {
          opacity: Math.max(0, 1 - sideDistance * 0.35),
          transform: `translateX(${offset * 58}%) translateZ(${-sideDistance * 280}px) rotateY(${offset ? -Math.sign(offset) * 38 : 0}deg)`,
          zIndex: 10 - sideDistance,
          pointerEvents: sideDistance > 1 ? 'none' : 'auto'
        }}
      >
        <button
          type="button"
          className="portfolio-project-open"
          onClick={(event) => {
            if (!archive && !isActive) {
              setActiveIndex(index);
              return;
            }
            showProject(project, event.currentTarget);
          }}
          aria-label={`${t('home.projects.openProject')}: ${project.title}`}
        >
          {project.image ? (
            <img src={project.image} alt="" loading="lazy" />
          ) : (
            <span className="portfolio-project-image-placeholder" aria-hidden="true" />
          )}
          <span className="portfolio-project-open-label">{t('home.projects.details')}</span>
        </button>
        {(archive || isActive) && (
          <div className="portfolio-project-copy">
            <p className="portfolio-project-category">{project.category || t('home.projects.category')}</p>
            <h3>{project.title}</h3>
            {project.description && <p className="portfolio-project-description">{project.description}</p>}
            <button
              type="button"
              className="portfolio-text-link"
              onClick={(event) => showProject(project, event.currentTarget)}
            >
              {t('home.projects.details')} <span aria-hidden="true">↗</span>
            </button>
          </div>
        )}
      </article>
    );
  };

  const selectedProjectUrl = selectedProject ? getSafeProjectUrl(selectedProject.link) : null;

  return (
    <section id={archive ? undefined : 'projects'} className={`portfolio-projects${archive ? ' portfolio-projects--archive' : ''}`}>
      {archive && (
        <SEO
          title={t('home.projects.archiveTitle')}
          description={t('home.projects.description')}
        />
      )}
      <div className="portfolio-container">
        {!archive && (
          <ParticleWord word={isEnglish ? 'PROJECTS' : 'PROJETS'} className="portfolio-section-word" />
        )}
        <div className="portfolio-section-intro portfolio-projects-intro">
          <h2>{archive ? t('home.projects.archiveTitle') : t('home.projects.title')}</h2>
          <p>{t('home.projects.description')}</p>
        </div>

        <div className="portfolio-project-filters" role="group" aria-label={t('home.projects.filterLabel')}>
          {categories.map((category) => (
            <button
              type="button"
              key={category.id}
              aria-pressed={selectedCategory === category.id}
              className={selectedCategory === category.id ? 'is-selected' : ''}
              onClick={() => {
                setSelectedCategory(category.id);
                setActiveIndex(0);
              }}
            >
              {category.label}
            </button>
          ))}
        </div>

        {loadError ? (
          <p className="portfolio-project-message" role="alert">{t('home.projects.loadError')}</p>
        ) : filteredProjects.length === 0 ? (
          <p className="portfolio-project-message">{t('home.projects.empty')}</p>
        ) : archive ? (
          <div className="portfolio-project-grid">
            {filteredProjects.map((project, index) => renderProject(project, index))}
          </div>
        ) : (
          <>
            <div className="portfolio-depth-stage">
              <DepthCarousel
                key={selectedCategory}
                items={carouselItems}
                depth={220}
                spread={90}
                tilt={22}
                tiltDirection="right"
                perspective={1400}
                visibleCards={4}
                falloff={0.2}
                blur={6}
                autoplay
                loop
                onChange={(index) => setActiveIndex(index)}
                onActiveClick={(_, item, trigger) => {
                  if (item?.project) showProject(item.project, trigger);
                }}
              />
            </div>

            {activeProject && (
              <div className="portfolio-depth-caption">
                <p className="portfolio-project-category">{activeProject.category || t('home.projects.category')}</p>
                <h3>{activeProject.title}</h3>
                {activeProject.description && (
                  <p className="portfolio-project-description">{activeProject.description}</p>
                )}
                <button
                  type="button"
                  className="portfolio-text-link"
                  onClick={(event) => showProject(activeProject, event.currentTarget)}
                >
                  {t('home.projects.details')} <span aria-hidden="true">↗</span>
                </button>
              </div>
            )}

            <Link to={localizePath('/projects', lang)} className="portfolio-button portfolio-button--outline portfolio-projects-all">
              {t('home.projects.viewAll')}
            </Link>
          </>
        )}
      </div>

      {selectedProject && (
        <div
          className="portfolio-project-dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedProject(null);
          }}
        >
          <section
            className="portfolio-project-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="portfolio-project-dialog-title"
            aria-describedby="portfolio-project-dialog-description"
          >
            <button
              ref={closeButtonRef}
              type="button"
              className="portfolio-project-dialog-close"
              onClick={() => setSelectedProject(null)}
              aria-label={t('home.projects.close')}
            >
              <span aria-hidden="true">×</span>
            </button>
            {selectedProject.image && (
              <img src={selectedProject.image} alt="" className="portfolio-project-dialog-image" />
            )}
            <p className="portfolio-project-category">{selectedProject.category || t('home.projects.category')}</p>
            <h2 id="portfolio-project-dialog-title">{selectedProject.title}</h2>
            <p id="portfolio-project-dialog-description" className="portfolio-project-dialog-description">
              {selectedProject.description || t('home.projects.noDescription')}
            </p>
            {selectedProjectUrl && (
              <a
                className="portfolio-button portfolio-button--solid"
                href={selectedProjectUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t('home.projects.visit')} <span aria-hidden="true">↗</span>
              </a>
            )}
          </section>
        </div>
      )}
    </section>
  );
};

export default Projects;
