import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import ParticleWord from '../ParticleWord/ParticleWord';
import CircularCarousel from '../CircularCarousel/CircularCarousel';

const Testimonials = () => {
  const [testimonials, setTestimonials] = useState([]);
  const [testimonialsLoading, setTestimonialsLoading] = useState(true);
  const [testimonialsError, setTestimonialsError] = useState(false);
  const reduceMotion = useReducedMotion();
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.language?.startsWith('en');
  const trustItems = t('home.trust.items', { returnObjects: true });

  useEffect(() => {
    let active = true;

    const fetchTestimonials = async () => {
      try {
        const response = await fetch('/api/testimonials');
        if (!response.ok) throw new Error(`Testimonials request failed: ${response.status}`);
        const data = await response.json();
        const entries = Array.isArray(data.testimonials) ? data.testimonials : [];
        const realTestimonials = entries.filter(
          (entry) => typeof entry.quote === 'string' && entry.quote.trim().length > 0
        );
        if (active) setTestimonials(realTestimonials);
      } catch (error) {
        console.error('Unable to load testimonials:', error);
        if (active) setTestimonialsError(true);
      } finally {
        if (active) setTestimonialsLoading(false);
      }
    };

    fetchTestimonials();
    return () => { active = false; };
  }, []);

  const carouselItems = useMemo(() => testimonials.map((item, index) => ({
    id: item.id || item.name || index,
    src: item.image || '',
    alt: item.name || '',
    title: item.name || '',
    subtitle: item.role || '',
    quote: item.quote || ''
  })), [testimonials]);

  return (
    <section className="portfolio-testimonials">
      <div className="portfolio-container">
        <ParticleWord word={isEnglish ? 'TRUST' : 'CONFIANCE'} className="portfolio-section-word" />
        <div className="portfolio-section-intro">
          <h2>{t('home.testimonials.title')}</h2>
        </div>
        {testimonials.length > 0 ? (
          <div style={{ width: '100%', height: '480px', position: 'relative', marginTop: '24px' }}>
            <CircularCarousel
              items={carouselItems}
              preset="orbit"
              intro="rise"
              cardWidth={300}
              aspectRatio={0.95}
              speed={12}
              fadeColor="#f4f4f6"
              ariaLabel={t('home.testimonials.carouselLabel')}
              captions
            />
          </div>
        ) : (
          !testimonialsLoading && !testimonialsError && (
            <p className="portfolio-testimonials-empty">{t('home.testimonials.empty')}</p>
          )
        )}

        {testimonialsError && (
          <div className="portfolio-testimonials-errors">
            <p role="alert">{t('home.testimonials.loadError')}</p>
          </div>
        )}

        <div className="portfolio-trust-details">
          <div className="portfolio-trust-header">
            <div>
              <h3>{t('home.trust.title')}</h3>
              <p>{t('home.trust.description')}</p>
            </div>
            <a className="portfolio-button portfolio-button--solid" href="#contact">{t('home.trust.cta')}</a>
          </div>
          {Array.isArray(trustItems) && trustItems.length > 0 && (
            <ul className="portfolio-trust-grid">
              {trustItems.map((item, index) => (
                <motion.li
                  className="portfolio-trust-card"
                  key={item.number || item.title}
                  initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{
                    duration: reduceMotion ? 0 : 0.4,
                    delay: reduceMotion ? 0 : index * 0.08,
                    ease: 'easeOut'
                  }}
                >
                  <span className="portfolio-trust-number">{item.number}</span>
                  <h4>{item.title}</h4>
                  <p>{item.description}</p>
                </motion.li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
};

export default Testimonials;
