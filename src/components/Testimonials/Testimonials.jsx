import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ParticleWord from '../ParticleWord/ParticleWord';

const placeholderQuotes = new Set([
  'exemple à remplacer',
  'exemple a remplacer',
  'mon témoignage',
  'mon temoignage',
  'lorem ipsum'
]);

const Testimonials = () => {
  const [testimonials, setTestimonials] = useState([]);
  const [skills, setSkills] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [testimonialsLoading, setTestimonialsLoading] = useState(true);
  const [testimonialsError, setTestimonialsError] = useState(false);
  const [skillsError, setSkillsError] = useState(false);
  const pointerStartRef = useRef(null);
  const draggedRef = useRef(false);
  const { t } = useTranslation();

  useEffect(() => {
    let active = true;

    const fetchTestimonials = async () => {
      try {
        const response = await fetch('/api/testimonials');
        if (!response.ok) throw new Error(`Testimonials request failed: ${response.status}`);
        const data = await response.json();
        const entries = Array.isArray(data.testimonials) ? data.testimonials : [];
        const realTestimonials = entries.filter((entry) => {
          const quote = typeof entry.quote === 'string' ? entry.quote.trim().toLocaleLowerCase() : '';
          return quote && !Array.from(placeholderQuotes).some((placeholder) => quote.includes(placeholder));
        });
        if (active) setTestimonials(realTestimonials);
      } catch (error) {
        console.error('Unable to load testimonials:', error);
        if (active) setTestimonialsError(true);
      } finally {
        if (active) setTestimonialsLoading(false);
      }
    };

    const fetchSkills = async () => {
      try {
        const response = await fetch('/api/skills');
        if (!response.ok) throw new Error(`Skills request failed: ${response.status}`);
        const data = await response.json();
        if (active) setSkills(Array.isArray(data.skills) ? data.skills : []);
      } catch (error) {
        console.error('Unable to load skills:', error);
        if (active) setSkillsError(true);
      }
    };

    fetchTestimonials();
    fetchSkills();
    return () => { active = false; };
  }, []);

  const moveCarousel = (step) => {
    setActiveIndex((index) => (
      testimonials.length ? (index + step + testimonials.length) % testimonials.length : 0
    ));
  };

  const handleCarouselClick = (event) => {
    if (draggedRef.current) {
      draggedRef.current = false;
      event.preventDefault();
      return;
    }

    const target = event.target instanceof Element ? event.target : event.target.parentElement;
    const card = target?.closest('.portfolio-testimonial');
    const clickedIndex = Number(card?.dataset.carouselIndex);
    if (Number.isInteger(clickedIndex) && clickedIndex !== activeIndex) {
      setActiveIndex(clickedIndex);
    }
  };

  const getOffset = (index) => {
    let offset = index - activeIndex;
    if (offset > testimonials.length / 2) offset -= testimonials.length;
    if (offset < -testimonials.length / 2) offset += testimonials.length;
    return offset;
  };

  return (
    <section className="portfolio-testimonials">
      <div className="portfolio-container">
        <ParticleWord word="CONFIANCE" className="portfolio-section-word" tone="light" />
        <div className="portfolio-section-intro">
          <h2>{t('home.testimonials.title')}</h2>
        </div>
        {testimonials.length > 0 ? (
          <div
              className="portfolio-testimonial-carousel"
              onPointerDown={(event) => {
                pointerStartRef.current = event.clientX;
                draggedRef.current = false;
              }}
              onPointerUp={(event) => {
                if (pointerStartRef.current === null) return;
                const delta = event.clientX - pointerStartRef.current;
                pointerStartRef.current = null;
                if (Math.abs(delta) > 40) {
                  draggedRef.current = true;
                  moveCarousel(delta < 0 ? 1 : -1);
                }
              }}
              onPointerCancel={() => {
                pointerStartRef.current = null;
                draggedRef.current = false;
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowRight') moveCarousel(1);
                if (event.key === 'ArrowLeft') moveCarousel(-1);
              }}
              onClick={handleCarouselClick}
              tabIndex="0"
              aria-label={t('home.testimonials.carouselLabel')}
            >
              {testimonials.map((testimonial, index) => {
                const offset = getOffset(index);
                const distance = Math.abs(offset);
                return (
                  <figure
                    className={`portfolio-testimonial${offset === 0 ? ' portfolio-testimonial--active' : ''}`}
                    key={testimonial.id || testimonial.name || index}
                    data-carousel-index={index}
                    aria-hidden={offset !== 0}
                    style={{
                      opacity: distance > 2 ? 0 : 1 - distance * 0.35,
                      transform: `translateX(${offset * 58}%) translateZ(${-distance * 280}px) rotateY(${offset ? -Math.sign(offset) * 38 : 0}deg)`,
                      zIndex: 10 - Math.round(distance),
                      pointerEvents: distance > 1 ? 'none' : 'auto'
                    }}
                  >
                    <blockquote>{testimonial.quote}</blockquote>
                    <figcaption>
                      {testimonial.image && (
                        <img src={testimonial.image} alt="" width="48" height="48" loading="lazy" />
                      )}
                      <span>
                        <strong>{testimonial.name}</strong>
                        {testimonial.role && <small>{testimonial.role}</small>}
                      </span>
                    </figcaption>
                  </figure>
                );
              })}
          </div>
        ) : (
          !testimonialsLoading && !testimonialsError && (
            <p className="portfolio-testimonials-empty">{t('home.testimonials.empty')}</p>
          )
        )}
        {testimonials.length > 0 && (
          <div className="portfolio-testimonial-controls">
              <button type="button" onClick={() => moveCarousel(-1)} aria-label={t('home.testimonials.previous')} disabled={testimonials.length < 2}>
                <span aria-hidden="true">←</span>
              </button>
              <p aria-live="polite">
                {String(activeIndex + 1).padStart(2, '0')} <span>/</span> {String(testimonials.length).padStart(2, '0')}
              </p>
              <button type="button" onClick={() => moveCarousel(1)} aria-label={t('home.testimonials.next')} disabled={testimonials.length < 2}>
                <span aria-hidden="true">→</span>
              </button>
          </div>
        )}

        {(testimonialsError || skillsError) && (
          <div className="portfolio-testimonials-errors">
            {testimonialsError && <p role="alert">{t('home.testimonials.loadError')}</p>}
            {skillsError && <p role="alert">{t('home.skills.loadError')}</p>}
          </div>
        )}

        <div className="portfolio-trust-details">
          <div>
            <h3>{t('home.trust.title')}</h3>
            <p>{t('home.trust.description')}</p>
            <a className="portfolio-button portfolio-button--solid" href="#contact">{t('home.trust.cta')}</a>
          </div>
          <div>
            <h3>{t('home.skills.title')}</h3>
            <p>{t('home.skills.description')}</p>
            {skills.length > 0 && (
              <ul>
                {skills.map((skill) => <li key={skill.id || skill.name}>{skill.name}</li>)}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Testimonials;
