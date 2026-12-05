import { motion, useReducedMotion } from 'framer-motion';

/**
 * Timeline verticale immersive — adaptée du composant 21st
 * "Experience Timeline" (shadcnui-blocks / timeline-01).
 *
 * Structure 21st conservée : ligne verticale, points en anneau, carte de
 * contenu avec icône, période, description et badges technologiques.
 * Couleurs / polices / rayons remplacés par les tokens du portfolio (--pf-*).
 */
const Timeline = ({ items = [], variant = 'professional' }) => {
  const reduceMotion = useReducedMotion();

  // Badges tech déduits de la description quand le champ n'est pas fourni.
  const TECH_TOKENS = [
    'React', 'Tailwind', 'Python', 'Flask', 'JavaScript', 'HTML', 'CSS',
    'Git', 'GitHub', 'n8n', 'Blockchain', 'FastAPI', 'Node', 'TypeScript',
  ];

  const getTags = (item) => {
    if (Array.isArray(item.technologies) && item.technologies.length) {
      return item.technologies;
    }
    const haystack = `${item.description || ''} ${item.title || item.degree || ''}`;
    return TECH_TOKENS.filter((token) => haystack.toLowerCase().includes(token.toLowerCase()));
  };

  return (
    <div className="relative mx-auto max-w-3xl px-2 md:px-6 py-4">
      {/* Ligne verticale (glow) */}
      <div
        className="absolute top-4 bottom-0 left-[7px] w-px"
        style={{
          background: 'linear-gradient(to bottom, transparent, var(--pf-red) 12%, var(--pf-red) 88%, transparent)',
          boxShadow: '0 0 14px var(--pf-red)',
        }}
        aria-hidden="true"
      />

      {items.map((item, index) => {
        const title = item.title || item.degree || '';
        const subtitle = item.company || item.institution || '';
        const period = item.period || item.year || '';
        const description = item.description || '';
        const tags = getTags(item);

        return (
          <motion.div
            key={item.id || index}
            initial={reduceMotion ? false : { opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: reduceMotion ? 0 : 0.55, delay: reduceMotion ? 0 : index * 0.07 }}
            className="relative pb-12 pl-9 last:pb-0"
          >
            {/* Point en anneau (style 21st) */}
            <div
              className="absolute top-3 left-[1px] h-3 w-3 -translate-x-1/2 rounded-full border-2"
              style={{
                borderColor: 'var(--pf-coral)',
                background: 'var(--pf-ink)',
                boxShadow: '0 0 0 8px rgba(252,165,165,0.06), 0 0 16px var(--pf-red)',
              }}
              aria-hidden="true"
            />

            {/* Icône flottante */}
            <div className="mb-3 flex items-center gap-3">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border"
                style={{
                  background: 'rgba(135,26,26,0.14)',
                  borderColor: 'rgba(252,165,165,0.20)',
                }}
              >
                <span className="text-lg" aria-hidden="true">
                  {variant === 'academic' ? '🎓' : '🏢'}
                </span>
              </div>
              <span className="font-bold [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                {subtitle}
              </span>
            </div>

            {/* Carte contenu */}
            <div
              className="group relative rounded-[28px] border p-6 md:p-8 transition-all duration-300 hover:-translate-y-1"
              style={{
                borderColor: 'var(--pf-line)',
                background: 'var(--pf-panel)',
                boxShadow: '0 24px 48px rgba(10,2,4,0.35)',
              }}
            >
              <div
                className="pointer-events-none absolute -top-24 -right-16 h-48 w-48 rounded-full opacity-30 blur-[60px] transition-opacity duration-300 group-hover:opacity-60"
                style={{ background: 'var(--pf-red)' }}
                aria-hidden="true"
              />

              <h3 className="relative text-xl md:text-2xl font-black [font-family:var(--pf-font-display)] tracking-tight text-[var(--pf-text)] mb-2">
                {title}
              </h3>

              <div className="relative flex items-center gap-2 text-sm [font-family:var(--pf-font-body)] mb-4">
                <span aria-hidden="true" className="text-[var(--pf-coral)]">◷</span>
                <span className="text-[var(--pf-coral)] font-semibold">{period}</span>
              </div>

              {description && (
                <p className="relative text-sm md:text-base leading-relaxed [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">
                  {description}
                </p>
              )}

              {tags.length > 0 && (
                <div className="relative mt-5 flex flex-wrap gap-2">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] transition-colors"
                      style={{
                        borderColor: 'rgba(252,165,165,0.25)',
                        color: 'var(--pf-coral)',
                        background: 'rgba(135,26,26,0.10)',
                      }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
};

export default Timeline;
