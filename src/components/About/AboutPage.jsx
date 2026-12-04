import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import ParticleWord from '../ParticleWord/ParticleWord';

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
          fetch('/api/admin/about/academic'),
          fetch('/api/admin/about/professional'),
          fetch('/api/admin/about/certificates'),
          fetch('/api/admin/about/skills'),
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

      {/* Parcours Académique */}
      {academic.length > 0 && (
        <section id="about-academic" className="py-20 border-t border-[var(--pf-line)] bg-[var(--pf-panel)]">
          <div className="portfolio-container">
            <ParticleWord word="FORMATION" className="portfolio-section-word" tone="light" />
            <h2 className="text-4xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] mb-12 uppercase text-center">Parcours Académique</h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {academic.map((item, index) => (
                <motion.div
                  key={item.id || index}
                  initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.5, delay: index * 0.08 }}
                  className="border border-[var(--pf-line)] rounded-[28px] p-8 bg-[var(--pf-ink)] hover:border-[var(--pf-red)]/50 transition-all"
                >
                  <h3 className="text-xl font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)] mb-2">{item.degree}</h3>
                  <p className="text-[var(--pf-red)] font-bold [font-family:var(--pf-font-body)] mb-2">{item.institution}</p>
                  <p className="text-[var(--pf-text-soft)] text-sm [font-family:var(--pf-font-body)] mb-4">{item.period}</p>
                  {item.description && <p className="text-[var(--pf-text-soft)] text-sm [font-family:var(--pf-font-body)]">{item.description}</p>}
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Parcours Professionnel */}
      {professional.length > 0 && (
        <section id="about-professional" className="py-20 border-t border-[var(--pf-line)] bg-[var(--pf-panel)]">
          <div className="portfolio-container">
            <ParticleWord word="EXPÉRIENCE" className="portfolio-section-word" />
            <h2 className="text-4xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] mb-12 uppercase text-center">Expérience Professionnelle</h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {professional.map((item, index) => (
                <motion.div
                  key={item.id || index}
                  initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.5, delay: index * 0.08 }}
                  className="border border-[var(--pf-line)] rounded-[28px] p-8 bg-[var(--pf-ink)] hover:border-[var(--pf-red)]/50 transition-all"
                >
                  <h3 className="text-xl font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)] mb-2">{item.title}</h3>
                  <p className="text-[var(--pf-red)] font-bold [font-family:var(--pf-font-body)] mb-2">{item.company}</p>
                  <p className="text-[var(--pf-text-soft)] text-sm [font-family:var(--pf-font-body)] mb-4">{item.period}</p>
                  <p className="text-[var(--pf-text-soft)] text-sm [font-family:var(--pf-font-body)]">{item.description}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Compétences */}
      {skills.length > 0 && (
        <section id="about-skills" className="py-20 border-t border-[var(--pf-line)] bg-[var(--pf-panel)]">
          <div className="portfolio-container">
            <ParticleWord word="COMPÉTENCES" className="portfolio-section-word" tone="light" />
            <h2 className="text-4xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] mb-12 uppercase text-center">Compétences</h2>
            <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-4">
              {skills.map((item, index) => (
                <motion.div
                  key={item.id || item.name + index}
                  initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.5, delay: index * 0.06 }}
                  className="border border-[var(--pf-line)] rounded-[28px] p-4 bg-[var(--pf-ink)] text-center hover:border-[var(--pf-red)]/50 transition-all group"
                >
                  <span className="text-[var(--pf-text)] text-sm font-medium [font-family:var(--pf-font-body)]">{item.name}</span>
                  <span className="text-[var(--pf-red)] text-[10px] font-bold uppercase tracking-widest mt-1 block [font-family:var(--pf-font-body)]">{item.level}</span>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Certificats */}
      {certificates.length > 0 && (
        <section id="about-certificates" className="py-20 border-t border-[var(--pf-line)] bg-[var(--pf-panel)] pb-32">
          <div className="portfolio-container">
            <ParticleWord word="CERTIFICATS" className="portfolio-section-word" />
            <h2 className="text-4xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] mb-12 uppercase text-center">Certificats & Diplômes</h2>
            <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-6">
              {certificates.map((item, index) => (
                <motion.div
                  key={item.id || index}
                  initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.5, delay: index * 0.08 }}
                  className="border border-[var(--pf-line)] rounded-[28px] p-6 bg-[var(--pf-ink)] text-center hover:border-[var(--pf-red)]/50 transition-all"
                >
                  <div className="w-16 h-16 rounded-[28px] bg-[var(--pf-red)]/20 flex items-center justify-center mx-auto mb-4">
                    <span className="text-[var(--pf-red)] font-black text-xl">{item.icon || '📜'}</span>
                  </div>
                  <h3 className="text-lg font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)] mb-2">{item.name}</h3>
                  <p className="text-[var(--pf-text-soft)] text-xs [font-family:var(--pf-font-body)]">{item.issuer}</p>
                  {item.year && <p className="text-[var(--pf-text-soft)] text-xs mt-1 [font-family:var(--pf-font-body)]">{item.year}</p>}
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
