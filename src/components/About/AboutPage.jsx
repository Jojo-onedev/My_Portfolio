import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useTranslation } from 'react-i18next';
import ParticleWord from '../ParticleWord/ParticleWord';
import Timeline, { getIcon } from './Timeline';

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

  const levelPercent = (level = '') => {
    const value = level.toLowerCase();
    if (value.includes('avancé') || value.includes('expert')) return 90;
    if (value.includes('intermédiaire')) return 65;
    if (value.includes('bon')) return 75;
    if (value.includes('débutant')) return 35;
    return 50;
  };

  return (
    <>
      <section id="about" className="portfolio-about py-20">
        <div className="portfolio-container portfolio-about-layout">
          <div className="portfolio-about-copy">
            <ParticleWord word="À PROPOS" className="portfolio-section-word" />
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
            <SectionTitle word="FORMATION">Parcours Académique</SectionTitle>
            <Timeline items={academic} variant="academic" />
          </div>
        </section>
      )}

      {/* Parcours Professionnel — Timeline 21st immersive */}
      {professional.length > 0 && (
        <section id="about-professional" className="py-20 border-t border-[var(--pf-line)] bg-[var(--pf-panel)]">
          <div className="portfolio-container">
            <SectionTitle word="EXPÉRIENCE">Expérience Professionnelle</SectionTitle>
            <Timeline items={professional} variant="professional" />
          </div>
        </section>
      )}

      {/* Compétences — jauges immersives */}
      {skills.length > 0 && (
        <section id="about-skills" className="py-20 border-t border-[var(--pf-line)] bg-[var(--pf-panel)]">
          <div className="portfolio-container">
            <SectionTitle word="COMPÉTENCES">Compétences</SectionTitle>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {skills.map((item, index) => {
                const percent = levelPercent(item.level);
                return (
                  <motion.div
                    key={item.id || item.name + index}
                    initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: reduceMotion ? 0 : 0.5, delay: reduceMotion ? 0 : index * 0.05 }}
                    className="group relative overflow-hidden rounded-[28px] border p-6 transition-all duration-300 hover:-translate-y-1"
                    style={{
                      borderColor: 'var(--pf-line)',
                      background: 'var(--pf-ink)',
                      boxShadow: '0 20px 40px rgba(10,2,4,0.3)',
                    }}
                  >
                    <div
                      className="pointer-events-none absolute -top-20 -right-10 h-40 w-40 rounded-full opacity-20 blur-[50px] transition-opacity group-hover:opacity-50"
                      style={{ background: 'var(--pf-red)' }}
                      aria-hidden="true"
                    />
                    <div className="relative flex items-center justify-between mb-4">
                      <span className="text-base font-bold [font-family:var(--pf-font-body)] text-[var(--pf-text)]">
                        {item.name}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] text-[var(--pf-coral)]">
                        {item.level}
                      </span>
                    </div>
                    <div className="relative h-1.5 w-full overflow-hidden rounded-full" style={{ background: 'var(--pf-line)' }}>
                      <motion.div
                        initial={{ width: 0 }}
                        whileInView={{ width: `${percent}%` }}
                        viewport={{ once: true, amount: 0.25 }}
                        transition={{ duration: reduceMotion ? 0 : 0.9, delay: reduceMotion ? 0 : index * 0.05 }}
                        className="h-full rounded-full"
                        style={{ background: 'var(--pf-coral)', boxShadow: '0 0 12px var(--pf-red)' }}
                      />
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Certificats — cartes immersives */}
      {certificates.length > 0 && (
        <section id="about-certificates" className="py-20 border-t border-[var(--pf-line)] bg-[var(--pf-panel)] pb-32">
          <div className="portfolio-container">
            <SectionTitle word="CERTIFICATS">Certificats & Diplômes</SectionTitle>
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
                    boxShadow: '0 20px 40px rgba(10,2,4,0.3)',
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
                      background: 'rgba(135,26,26,0.14)',
                      borderColor: 'rgba(252,165,165,0.20)',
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
