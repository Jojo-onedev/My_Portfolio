import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useTranslation } from 'react-i18next';
import ParticleWord from '../ParticleWord/ParticleWord';
import SEO from '../SEO/SEO';
import { getIcon } from './Timeline';
import ExperienceStack from './ExperienceStack';
import SkillsCarousel from './SkillsCarousel';

const AboutPage = () => {
  const [settings, setSettings] = useState({});
  const [academic, setAcademic] = useState([]);
  const [professional, setProfessional] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [skills, setSkills] = useState([]);
  const { t, i18n } = useTranslation();
  const reduceMotion = useReducedMotion();
  const isEnglish = i18n.language?.startsWith('en');

  useEffect(() => {
    let active = true;

    const fetchData = async () => {
      try {
        const [aboutRes, academicRes, professionalRes, certificatesRes, skillsRes] = await Promise.all([
          fetch('/api/about'),
          fetch('/api/about/academic'),
          fetch('/api/about/professional'),
          fetch('/api/about/certificates'),
          fetch('/api/about/skills'),
        ]);

        if (aboutRes.ok) {
          const aboutData = await aboutRes.json();
          if (active) setSettings(aboutData.settings || {});
        }
        if (academicRes.ok) {
          const academicData = await academicRes.json();
          if (active) setAcademic(academicData.academic || []);
        }
        if (professionalRes.ok) {
          const professionalData = await professionalRes.json();
          if (active) setProfessional(professionalData.professional || []);
        }
        if (certificatesRes.ok) {
          const certificatesData = await certificatesRes.json();
          if (active) setCertificates(certificatesData.certificates || []);
        }
        if (skillsRes.ok) {
          const skillsData = await skillsRes.json();
          if (active) setSkills(skillsData.skills || []);
        }
      } catch (error) {
        console.error('Unable to load about page data:', error);
      }
    };

    fetchData();
    return () => { active = false; };
  }, []);

  const aboutTitle = isEnglish ? t('home.about.title') : settings.about_title || t('home.about.title');
  const aboutDescription = isEnglish
    ? t('home.about.description')
    : settings.about_description || t('home.about.description');

  // Titre de section uniforme (identique pour Formation / Expérience / Compétences / Certificats)
  const SectionTitle = ({ word, children }) => (
    <div className="portfolio-section-intro mx-auto text-center">
      <ParticleWord word={word} className="portfolio-section-word mx-auto" />
      <h2>{children}</h2>
    </div>
  );

  return (
    <>
      <SEO
        title={t('header.about')}
        description={aboutDescription}
      />
      <section id="about" className="portfolio-about py-20">
        <div className="portfolio-container portfolio-about-layout">
          <div className="portfolio-about-copy">
            <ParticleWord word={isEnglish ? 'ABOUT' : 'À PROPOS'} className="portfolio-section-word" />
            <h2 className="text-4xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] mb-6 uppercase">{aboutTitle}</h2>
            <p className="portfolio-about-description text-[var(--pf-text-soft)] text-lg leading-relaxed mb-8 [font-family:var(--pf-font-body)]">{aboutDescription}</p>
            <a className="portfolio-text-link inline-block" href="#contact">
              {t('home.about.cta')} <span aria-hidden="true">↗</span>
            </a>
          </div>
          <div className="portfolio-about-portrait">
            <img
              src="/images/myimage.jpg"
              alt={t('home.about.portraitAlt')}
              width="450"
              height="560"
              loading="lazy"
            />
          </div>
        </div>
      </section>

      {/* Parcours Académique — Timeline 21st immersive */}
      {academic.length > 0 && (
        <section id="about-academic" className="py-20 border-t border-[var(--pf-line)] bg-[var(--pf-panel)]">
          <div className="portfolio-container">
            <SectionTitle word={isEnglish ? 'EDUCATION' : 'FORMATION'}>
              {isEnglish ? 'Academic Background' : 'Parcours Académique'}
            </SectionTitle>
            <ExperienceStack items={academic} variant="academic" />
          </div>
        </section>
      )}

      {/* Parcours Professionnel — Timeline 21st immersive */}
      {professional.length > 0 && (
        <section id="about-professional" className="py-20 border-t border-[var(--pf-line)] bg-[var(--pf-panel)]">
          <div className="portfolio-container">
            <SectionTitle word={isEnglish ? 'EXPERIENCE' : 'EXPÉRIENCE'}>
              {isEnglish ? 'Professional Experience' : 'Expérience Professionnelle'}
            </SectionTitle>
            <ExperienceStack items={professional} variant="professional" />
          </div>
        </section>
      )}

      {/* Compétences — carrousel immersif (un seul titre) */}
      {skills.length > 0 && (
        <section id="about-skills" className="py-20 border-t border-[var(--pf-line)] bg-[var(--pf-panel)]">
          <div className="portfolio-container">
            <div className="portfolio-section-intro mx-auto text-center">
              <ParticleWord word={isEnglish ? 'SKILLS' : 'COMPÉTENCES'} className="portfolio-section-word mx-auto" />
            </div>
            <SkillsCarousel
              items={skills}
              speed="normal"
              direction="left"
              pauseOnHover
              animate={!reduceMotion}
            />
          </div>
        </section>
      )}

      {/* Certificats — cartes immersives */}
      {certificates.length > 0 && (
        <section id="about-certificates" className="py-20 border-t border-[var(--pf-line)] bg-[var(--pf-panel)] pb-32">
          <div className="portfolio-container">
            <SectionTitle word={isEnglish ? 'CERTIFICATES' : 'CERTIFICATS'}>
              {isEnglish ? 'Certificates & Diplomas' : 'Certificats & Diplômes'}
            </SectionTitle>
            <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-6">
              {certificates.map((item, index) => (
                <motion.div
                  key={item.id || index}
                  initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: reduceMotion ? 0 : 0.5, delay: reduceMotion ? 0 : index * 0.08 }}
                  className="group relative overflow-hidden rounded-[28px] border p-6 text-center transition-all duration-300 hover:-translate-y-2"
                  style={{
                    borderColor: 'var(--pf-line)',
                    background: 'var(--pf-ink)',
                    boxShadow: '0 20px 40px var(--pf-card-shadow)',
                  }}
                >
                  <div
                    className="pointer-events-none absolute inset-x-0 -top-16 mx-auto h-32 w-32 rounded-full opacity-20 blur-[40px] transition-opacity group-hover:opacity-60"
                    style={{ background: 'var(--pf-red)' }}
                    aria-hidden="true"
                  />
                  <div
                    className="relative mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-[22px] border"
                    style={{
                      background: 'var(--pf-accent-soft)',
                      borderColor: 'var(--pf-accent-line)',
                    }}
                  >
                    <FontAwesomeIcon
                      icon={getIcon(item.icon, 'certificate')}
                      className="text-2xl"
                      style={{ color: 'var(--pf-coral)' }}
                    />
                  </div>
                  <h3 className="relative text-lg font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)] mb-2">
                    {item.name}
                  </h3>
                  <p className="relative text-xs [font-family:var(--pf-font-body)] text-[var(--pf-text-soft)]">{item.issuer}</p>
                  {item.year && (
                    <p className="relative mt-1 text-xs [font-family:var(--pf-font-body)] text-[var(--pf-coral)] font-bold">{item.year}</p>
                  )}
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
};

export default AboutPage;
