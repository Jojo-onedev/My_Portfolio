import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGraduationCap,
  faBriefcase,
  faBuilding,
  faCalendarAlt,
  faCode,
  faArrowLeft,
} from '@fortawesome/free-solid-svg-icons';
import BounceCards from '../BounceCards/BounceCards';

const TECH_TOKENS = [
  'React', 'Tailwind', 'Python', 'Flask', 'JavaScript', 'HTML', 'CSS',
  'Git', 'GitHub', 'n8n', 'Blockchain', 'FastAPI', 'Node', 'TypeScript',
];

const ExperienceStack = ({ items = [], variant = 'professional' }) => {
  const [selectedIndex, setSelectedIndex] = useState(null);

  useEffect(() => {
    setSelectedIndex(null);
  }, [items]);

  useEffect(() => {
    if (selectedIndex === null) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setSelectedIndex(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedIndex]);

  if (!items.length) return null;

  const defaultIcon = variant === 'academic' ? faGraduationCap : faBriefcase;

  const getItemMeta = (item) => {
    const title = item.title || item.degree || '';
    const subtitle = item.company || item.institution || '';
    const period = item.period || item.year || '';
    const description = item.description || '';
    const tags = Array.isArray(item.technologies) && item.technologies.length
      ? item.technologies
      : TECH_TOKENS.filter((token) => `${description} ${title}`.toLowerCase().includes(token.toLowerCase()));
    return { title, subtitle, period, description, tags };
  };

  const bounceItems = items.map((item) => {
    const { title, subtitle, period, description } = getItemMeta(item);
    return {
      alt: `${title} — ${subtitle}`,
      content: (
        <>
          <div>
            {period && (
              <span
                className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold [font-family:var(--pf-font-body)]"
                style={{ color: 'var(--pf-coral)' }}
              >
                <FontAwesomeIcon icon={faCalendarAlt} />
                {period}
              </span>
            )}
            <h3
              className="mb-1.5 text-base font-black leading-snug [font-family:var(--pf-font-display)] line-clamp-2"
              style={{ color: 'var(--pf-text)' }}
            >
              {title}
            </h3>
            {subtitle && (
              <p
                className="mb-2 text-xs font-semibold [font-family:var(--pf-font-body)] line-clamp-1"
                style={{ color: 'var(--pf-text-soft)' }}
              >
                {subtitle}
              </p>
            )}
            {description && (
              <p
                className="text-xs leading-relaxed [font-family:var(--pf-font-body)] line-clamp-3"
                style={{ color: 'var(--pf-text-soft)' }}
              >
                {description}
              </p>
            )}
          </div>
          <div className="flex items-center justify-between pt-2">
            <span
              className="text-[11px] font-semibold [font-family:var(--pf-font-body)]"
              style={{ color: 'var(--pf-red)' }}
            >
              Cliquer pour isoler ↗
            </span>
            <FontAwesomeIcon
              icon={defaultIcon}
              className="text-lg opacity-45"
              style={{ color: 'var(--pf-red)' }}
            />
          </div>
        </>
      ),
    };
  });

  const selectedItem = selectedIndex !== null ? items[selectedIndex] : null;
  const selectedMeta = selectedItem ? getItemMeta(selectedItem) : null;

  return (
    <div className="mx-auto w-full max-w-4xl">
      <AnimatePresence mode="wait">
        {selectedMeta ? (
          <motion.div
            key={`isolated-${selectedIndex}`}
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
            className="mx-auto max-w-2xl rounded-[28px] border p-6 md:p-8"
            style={{
              borderColor: 'var(--pf-line)',
              background: 'linear-gradient(145deg, var(--pf-panel), var(--pf-ink))',
              boxShadow: '0 30px 60px var(--pf-card-shadow)',
            }}
          >
            <div className="mb-5 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setSelectedIndex(null)}
                className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors [font-family:var(--pf-font-body)]"
                style={{
                  borderColor: 'var(--pf-line)',
                  color: 'var(--pf-text)',
                  background: 'var(--pf-panel)',
                }}
              >
                <FontAwesomeIcon icon={faArrowLeft} />
                Voir toutes les cartes
              </button>
              <FontAwesomeIcon
                icon={defaultIcon}
                className="text-2xl opacity-45"
                style={{ color: 'var(--pf-red)' }}
              />
            </div>

            <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              {selectedMeta.subtitle && (
                <span className="flex items-center gap-2 text-sm font-bold [font-family:var(--pf-font-body)]" style={{ color: 'var(--pf-coral)' }}>
                  <FontAwesomeIcon icon={faBuilding} />
                  {selectedMeta.subtitle}
                </span>
              )}
              {selectedMeta.period && (
                <span className="flex items-center gap-2 text-sm [font-family:var(--pf-font-body)]" style={{ color: 'var(--pf-text-soft)' }}>
                  <FontAwesomeIcon icon={faCalendarAlt} />
                  {selectedMeta.period}
                </span>
              )}
            </div>

            <h3 className="mb-3 text-2xl font-black [font-family:var(--pf-font-display)] tracking-tight md:text-3xl" style={{ color: 'var(--pf-text)' }}>
              {selectedMeta.title}
            </h3>

            {selectedMeta.description && (
              <p className="text-sm leading-relaxed [font-family:var(--pf-font-body)] md:text-base" style={{ color: 'var(--pf-text-soft)' }}>
                {selectedMeta.description}
              </p>
            )}

            {selectedMeta.tags.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {selectedMeta.tags.map((tag) => (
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
          </motion.div>
        ) : (
          <motion.div
            key="bounce-stack"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex justify-center overflow-x-clip py-4"
          >
            <BounceCards
              images={bounceItems}
              containerWidth={680}
              containerHeight={340}
              cardSize={230}
              spread={Math.min(115, Math.max(65, Math.round(320 / Math.max(1, items.length))))}
              rotation={10}
              arc={6}
              pushDistance={140}
              hoverScale={1.06}
              bounciness={0.6}
              animationDelay={0.15}
              animationStagger={0.06}
              borderWidth={2}
              borderColor="var(--pf-line)"
              radius={25}
              shadow
              enableHover
              onCardClick={(index) => setSelectedIndex(index)}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ExperienceStack;
