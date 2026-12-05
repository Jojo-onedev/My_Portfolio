import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGraduationCap,
  faBriefcase,
  faBuilding,
  faCalendarAlt,
  faCode,
} from '@fortawesome/free-solid-svg-icons';

/**
 * Pile de cartes compacte — adaptée du composant "Card Stack" d'Aceternity UI.
 * Hauteur fixe : ajouter 20 formations n'allonge pas la page.
 * Les cartes défilent automatiquement toutes les 5 secondes.
 * Icônes FontAwesome + tokens --pf-* (aucun emoji, aucune dépendance en plus).
 */
const TECH_TOKENS = [
  'React', 'Tailwind', 'Python', 'Flask', 'JavaScript', 'HTML', 'CSS',
  'Git', 'GitHub', 'n8n', 'Blockchain', 'FastAPI', 'Node', 'TypeScript',
];

const ExperienceStack = ({ items = [], variant = 'professional' }) => {
  const [cards, setCards] = useState(items);

  useEffect(() => {
    setCards(items);
  }, [items]);

  useEffect(() => {
    if (cards.length < 2) return undefined;
    const interval = setInterval(() => {
      setCards((prev) => {
        const next = [...prev];
        next.unshift(next.pop());
        return next;
      });
    }, 5000);
    return () => clearInterval(interval);
  }, [cards.length]);

  if (!cards.length) return null;

  const CARD_OFFSET = -14;
  const SCALE_FACTOR = 0.05;
  const defaultIcon = variant === 'academic' ? faGraduationCap : faBriefcase;

  return (
    <div className="relative mx-auto h-[340px] w-full max-w-2xl md:h-[360px]">
      {cards.map((item, index) => {
        const title = item.title || item.degree || '';
        const subtitle = item.company || item.institution || '';
        const period = item.period || item.year || '';
        const description = item.description || '';
        const tags = Array.isArray(item.technologies) && item.technologies.length
          ? item.technologies
          : TECH_TOKENS.filter((token) => `${description} ${title}`.toLowerCase().includes(token.toLowerCase()));

        return (
          <motion.div
            key={item.id || index}
            className="absolute inset-x-0 top-0 flex h-[300px] flex-col justify-between rounded-[28px] border p-6 md:p-8"
            style={{
              transformOrigin: 'top center',
              borderColor: 'var(--pf-line)',
              background: 'linear-gradient(145deg, var(--pf-panel), var(--pf-ink))',
              boxShadow: '0 30px 60px var(--pf-card-shadow)',
            }}
            animate={{
              top: index * CARD_OFFSET,
              scale: 1 - index * SCALE_FACTOR,
              zIndex: cards.length - index,
              opacity: index > 4 ? 0 : 1,
            }}
            transition={{ type: 'spring', stiffness: 220, damping: 26 }}
          >
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="flex items-center gap-2 text-sm font-bold [font-family:var(--pf-font-body)]" style={{ color: 'var(--pf-coral)' }}>
                  <FontAwesomeIcon icon={faBuilding} />
                  {subtitle}
                </span>
                {period && (
                  <span className="flex items-center gap-2 text-sm [font-family:var(--pf-font-body)]" style={{ color: 'var(--pf-text-soft)' }}>
                    <FontAwesomeIcon icon={faCalendarAlt} />
                    {period}
                  </span>
                )}
              </div>

              <h3 className="mb-3 text-xl font-black [font-family:var(--pf-font-display)] tracking-tight md:text-2xl" style={{ color: 'var(--pf-text)' }}>
                {title}
              </h3>

              <p className="line-clamp-3 text-sm leading-relaxed [font-family:var(--pf-font-body)]" style={{ color: 'var(--pf-text-soft)' }}>
                {description}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between gap-4">
              <div className="flex flex-wrap gap-2">
                {tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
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
              <FontAwesomeIcon
                icon={defaultIcon}
                className="text-2xl shrink-0 opacity-40"
                style={{ color: 'var(--pf-red)' }}
              />
            </div>
          </motion.div>
        );
      })}
    </div>
  );
};

export default ExperienceStack;
