import { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGraduationCap,
  faBriefcase,
  faBuilding,
  faCalendarAlt,
  faTrophy,
  faAward,
  faCertificate,
  faCode,
  faUsers,
  faComments,
  faLightbulb,
} from '@fortawesome/free-solid-svg-icons';

/**
 * Timeline immersive adaptée du composant "Timeline" d'Aceternity UI :
 *  - en-tête collant (sticky) qui reste visible pendant le défilement
 *  - faisceau lumineux qui se remplit au rythme du scroll
 *
 * Adaptée au design system du portfolio (variables --pf-*) et utilisant
 * FontAwesome pour les icônes (aucun emoji).
 */
const ICONS = {
  graduationCap: faGraduationCap,
  briefcase: faBriefcase,
  building: faBuilding,
  calendar: faCalendarAlt,
  trophy: faTrophy,
  award: faAward,
  certificate: faCertificate,
  code: faCode,
  users: faUsers,
  comments: faComments,
  lightbulb: faLightbulb,
};

export const ICON_CHOICES = Object.keys(ICONS);

export const getIcon = (name, fallback) => ICONS[name] || ICONS[fallback] || faAward;

const TECH_TOKENS = [
  'React', 'Tailwind', 'Python', 'Flask', 'JavaScript', 'HTML', 'CSS',
  'Git', 'GitHub', 'n8n', 'Blockchain', 'FastAPI', 'Node', 'TypeScript',
];

const Timeline = ({ items = [], variant = 'professional' }) => {
  const containerRef = useRef(null);
  const contentRef = useRef(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (contentRef.current) {
      setHeight(contentRef.current.getBoundingClientRect().height);
    }
  }, [items]);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 10%', 'end 50%'],
  });

  const heightTransform = useTransform(scrollYProgress, [0, 1], [0, height]);
  const opacityTransform = useTransform(scrollYProgress, [0, 0.1], [0, 1]);

  const defaultIcon = variant === 'academic' ? 'graduationCap' : 'briefcase';

  return (
    <div ref={containerRef} className="w-full font-sans">
      <div ref={contentRef} className="relative mx-auto max-w-5xl pb-20">
        {items.map((item, index) => {
          const title = item.title || item.degree || '';
          const subtitle = item.company || item.institution || '';
          const period = item.period || item.year || '';
          const description = item.description || '';
          const iconName = item.icon || defaultIcon;
          const tags = Array.isArray(item.technologies) && item.technologies.length
            ? item.technologies
            : TECH_TOKENS.filter((token) =>
                `${description} ${title}`.toLowerCase().includes(token.toLowerCase())
              );

          return (
            <div key={item.id || index} className="flex justify-start pt-10 md:pt-32 md:gap-10">
              {/* En-tête collant */}
              <div className="sticky top-32 z-40 flex max-w-xs flex-col items-start self-start md:flex-row md:w-full lg:max-w-sm">
                <div
                  className="absolute left-3 flex h-10 w-10 items-center justify-center rounded-full border md:left-3"
                  style={{
                    background: 'var(--pf-ink)',
                    borderColor: 'var(--pf-line)',
                  }}
                >
                  <div
                    className="flex h-5 w-5 items-center justify-center rounded-full border"
                    style={{
                      background: 'var(--pf-accent-soft)',
                      borderColor: 'var(--pf-accent-line)',
                    }}
                  >
                    <FontAwesomeIcon
                      icon={getIcon(iconName, defaultIcon)}
                      className="text-[9px]"
                      style={{ color: 'var(--pf-coral)' }}
                    />
                  </div>
                </div>
                <h3 className="hidden pl-16 text-xl font-black md:pl-20 md:text-4xl [font-family:var(--pf-font-display)] tracking-tighter md:block"
                    style={{ color: 'var(--pf-text-soft)' }}>
                  {title}
                </h3>
              </div>

              {/* Contenu */}
              <div className="relative w-full pl-16 pr-2 md:pl-4">
                <h3 className="mb-3 block text-2xl font-black md:hidden [font-family:var(--pf-font-display)]"
                    style={{ color: 'var(--pf-text-soft)' }}>
                  {title}
                </h3>

                <div
                  className="group relative rounded-[28px] border p-6 md:p-8 transition-all duration-300 hover:-translate-y-1"
                  style={{
                    borderColor: 'var(--pf-line)',
                    background: 'var(--pf-panel)',
                    boxShadow: '0 24px 48px var(--pf-card-shadow)',
                  }}
                >
                  <div
                    className="pointer-events-none absolute -top-20 -right-16 h-48 w-48 rounded-full opacity-20 blur-[60px] transition-opacity duration-300 group-hover:opacity-50"
                    style={{ background: 'var(--pf-red)' }}
                    aria-hidden="true"
                  />

                  <div className="relative mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <span className="flex items-center gap-2 text-sm font-bold [font-family:var(--pf-font-body)]"
                          style={{ color: 'var(--pf-coral)' }}>
                      <FontAwesomeIcon icon={getIcon(variant === 'academic' ? 'building' : 'building', 'building')} />
                      {subtitle}
                    </span>
                    {period && (
                      <span className="flex items-center gap-2 text-sm [font-family:var(--pf-font-body)]"
                            style={{ color: 'var(--pf-text-soft)' }}>
                        <FontAwesomeIcon icon={faCalendarAlt} />
                        {period}
                      </span>
                    )}
                  </div>

                  {description && (
                    <p className="relative text-sm leading-relaxed md:text-base [font-family:var(--pf-font-body)]"
                       style={{ color: 'var(--pf-text-soft)' }}>
                      {description}
                    </p>
                  )}

                  {tags.length > 0 && (
                    <div className="relative mt-5 flex flex-wrap gap-2">
                      {tags.map((tag) => (
                        <span
                          key={tag}
                          className="flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                          style={{
                            borderColor: 'var(--pf-accent-line)',
                            color: 'var(--pf-coral)',
                            background: 'var(--pf-accent-soft)',
                          }}
                        >
                          <FontAwesomeIcon icon={faCode} />
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Faisceau lumineux qui suit le scroll */}
        <div
          className="absolute left-8 top-0 w-[2px] overflow-hidden"
          style={{
            height: `${height}px`,
            background: 'linear-gradient(to bottom, transparent, var(--pf-line) 10%, var(--pf-line) 90%, transparent)',
            maskImage: 'linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)',
          }}
        >
          <motion.div
            style={{ height: heightTransform, opacity: opacityTransform }}
            className="absolute inset-x-0 top-0 w-[2px] rounded-full"
          >
            <div
              className="h-full w-full rounded-full"
              style={{
                background: 'linear-gradient(to top, var(--pf-red), var(--pf-coral), transparent)',
                boxShadow: '0 0 12px var(--pf-red)',
              }}
            />
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Timeline;
