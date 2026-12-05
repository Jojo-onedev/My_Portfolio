import { useEffect, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faTrophy,
  faCode,
  faStar,
  faLightbulb,
  faCheck,
} from '@fortawesome/free-solid-svg-icons';
import './SkillsCarousel.css';

/**
 * Carrousel de compétences inspiré de "Infinite Moving Cards" (Aceternity UI).
 * Défilement horizontal continu, pause au survol, fondu sur les bords.
 * Icônes FontAwesome (aucune emoji) et tokens --pf-* du portfolio.
 */
const LEVEL_ICONS = {
  avancé: faTrophy,
  expert: faTrophy,
  intermédiaire: faCode,
  bon: faStar,
  débutant: faLightbulb,
};

const LEVEL_PERCENT = {
  avancé: 90,
  expert: 95,
  intermédiaire: 65,
  bon: 75,
  débutant: 35,
};

const SkillsCarousel = ({ items = [], speed = 'normal', direction = 'left', pauseOnHover = true, animate = true }) => {
  const containerRef = useRef(null);
  const [start, setStart] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;

    const duration = speed === 'fast' ? '20s' : speed === 'slow' ? '80s' : '40s';
    containerRef.current.style.setProperty('--skills-duration', duration);
    containerRef.current.style.setProperty(
      '--skills-direction',
      direction === 'right' ? 'reverse' : 'normal'
    );
    setStart(true);
  }, [speed, direction]);

  // On duplique la liste pour une boucle fluide (rendu React, pas de clone DOM).
  const loop = animate ? [...items, ...items] : items;

  return (
    <div ref={containerRef} className="skills-scroller">
      <ul
        className={[
          'skills-scroller-track',
          start && animate ? 'is-running' : '',
          pauseOnHover ? 'is-pausable' : '',
          !animate ? 'is-static' : '',
        ].filter(Boolean).join(' ')}
      >
        {loop.map((item, index) => {
          const level = (item.level || '').toLowerCase();
          const icon = Object.entries(LEVEL_ICONS).find(([key]) => level.includes(key))?.[1] || faCheck;
          const percent = Object.entries(LEVEL_PERCENT).find(([key]) => level.includes(key))?.[1] || 50;

          return (
            <li
              key={item.id || `${item.name}-${index}`}
              className="skill-card relative w-[260px] max-w-[80vw] shrink-0 rounded-[28px] border p-6"
              style={{
                borderColor: 'var(--pf-line)',
                background: 'linear-gradient(180deg, var(--pf-panel), var(--pf-ink))',
                boxShadow: '0 20px 40px var(--pf-card-shadow)',
              }}
            >
              <div className="mb-4 flex items-center justify-between">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-[14px] border"
                  style={{
                    background: 'var(--pf-accent-soft)',
                    borderColor: 'var(--pf-accent-line)',
                  }}
                >
                  <FontAwesomeIcon icon={icon} style={{ color: 'var(--pf-coral)' }} />
                </div>
                <span
                  className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                  style={{ color: 'var(--pf-coral)' }}
                >
                  {item.level}
                </span>
              </div>

              <span className="block text-lg font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)] mb-4">
                {item.name}
              </span>

              <div
                className="h-1.5 w-full overflow-hidden rounded-full"
                style={{ background: 'var(--pf-line)' }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${percent}%`,
                    background: 'linear-gradient(to right, var(--pf-red), var(--pf-coral))',
                    boxShadow: '0 0 10px var(--pf-red)',
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default SkillsCarousel;
