import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useTranslation } from 'react-i18next';
import ParticleWord from '../ParticleWord/ParticleWord';

gsap.registerPlugin(ScrollTrigger);

const Skills = () => {
  const sectionRef = useRef(null);
  const trackRef = useRef(null);
  const { t, i18n } = useTranslation();
  const isEnglish = i18n.language?.startsWith('en');
  const steps = t('home.method.steps', { returnObjects: true });

  useEffect(() => {
    if (!sectionRef.current || !trackRef.current) return undefined;
    const media = gsap.matchMedia(sectionRef.current);

    media.add('(min-height: 561px) and (prefers-reduced-motion: no-preference)', () => {
      const track = trackRef.current;
      const stage = track.querySelector('.portfolio-method-stage');
      const cards = Array.from(track.querySelectorAll('.portfolio-method-card'));
      const gauge = track.querySelector('.portfolio-method-gauge span');
      const rings = Array.from(track.querySelectorAll('.portfolio-method-rings i'));
      if (!stage || !cards.length) return undefined;

      track.classList.add('is-enhanced');
      const updateScene = (progress) => {
        const rawPhase = progress * (cards.length - 1);
        const phaseIndex = Math.floor(rawPhase);
        const blend = Math.min(1, Math.max(0, (rawPhase - phaseIndex - 0.25) * 2));
        const phase = phaseIndex + blend * blend * (3 - 2 * blend);

        cards.forEach((card, index) => {
          const distance = index - phase;
          const opacity = distance >= 0
            ? Math.max(0, 1 - distance * 0.38)
            : Math.max(0, 1 + distance * 1.7);

          gsap.set(card, {
            xPercent: -50,
            yPercent: -50,
            y: distance > 0 ? -distance * 46 : 0,
            z: distance >= 0 ? -distance * 460 : -distance * 520,
            rotateX: distance < 0 ? -distance * 18 : 0,
            autoAlpha: opacity,
            zIndex: 20 - index
          });
          gsap.set(Array.from(card.children), {
            opacity: Math.max(0, 1 - Math.abs(distance) * 2.1)
          });
        });

        rings.forEach((ring, index) => {
          const ringPhase = ((index / rings.length + phase * 0.45) % 1);
          gsap.set(ring, {
            xPercent: -50,
            yPercent: -50,
            scale: 0.15 + ringPhase * ringPhase * 2.2,
            autoAlpha: Math.sin(ringPhase * Math.PI)
          });
        });

        if (gauge) gsap.set(gauge, { scaleX: progress });
      };

      const trigger = ScrollTrigger.create({
        trigger: track,
        start: 'top 76px',
        end: () => `+=${Math.max(1, track.offsetHeight - stage.offsetHeight)}`,
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => updateScene(self.progress)
      });
      updateScene(trigger.progress);

      return () => {
        trigger.kill();
        track.classList.remove('is-enhanced');
        gsap.set(cards, { clearProps: 'all' });
        gsap.set(cards.flatMap((card) => Array.from(card.children)), { clearProps: 'all' });
        gsap.set(rings, { clearProps: 'all' });
        if (gauge) gsap.set(gauge, { clearProps: 'all' });
      };
    });

    return () => media.revert();
  }, [steps]);

  return (
    <section id="methode" ref={sectionRef} className="portfolio-method">
      <div className="portfolio-container portfolio-method-heading">
        <ParticleWord word={isEnglish ? 'PROCESS' : 'MÉTHODE'} className="portfolio-section-word" />
        <h2>{t('home.method.title')}</h2>
        <p>{t('home.method.description')}</p>
      </div>
      <div ref={trackRef} className="portfolio-method-track">
        <div className="portfolio-method-stage">
          <div className="portfolio-method-rings" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((ring) => <i key={ring} />)}
          </div>
          <div className="portfolio-container">
            <ol className="portfolio-method-grid">
              {Array.isArray(steps) && steps.map((step) => (
                <li className="portfolio-method-card" key={step.title}>
                  <em className="portfolio-method-duration">{step.duration}</em>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="portfolio-method-gauge" aria-hidden="true"><span /></div>
        </div>
      </div>

    </section>
  );
};

export default Skills;
