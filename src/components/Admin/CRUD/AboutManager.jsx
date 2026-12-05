import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PlusIcon, PencilIcon, TrashIcon } from '@heroicons/react/outline';
import { adminFetch } from '../../../lib/api';

const DEFAULT_ACADEMIC = [
  {
    id: 1,
    degree: 'Licence en Informatique',
    institution: 'Burkina Institute of Technology',
    period: '2023-10-01 — 2026-08-01',
    description: 'Spécialisation en génie logiciel et développement d\'applications.',
  },
  {
    id: 2,
    degree: 'Baccalauréat série scientifique',
    institution: 'Collège Sainte Thérèse de Zoula',
    period: '2022-10-01 — 2023-09-01',
    description: 'Enseignement général, série scientifique.',
  },
];

const DEFAULT_PROFESSIONAL = [
  {
    id: 1,
    title: 'Développeur web Front-end',
    company: 'MIABE HACKTHON 2026 — Équipe ChainUp',
    period: '2026-04-01 — 2026-06-01',
    description: 'Remporté le 1er prix du MIABE Hackathon 2026. Conçu et développé une application web blockchain pour la vérification des diplômes.',
  },
  {
    id: 2,
    title: 'Développeur web Full-stack',
    company: 'Voix de la santé',
    period: '2025-07-01 — 2025-09-01',
    description: 'Conçu et déployé une plateforme web (site web) de blog pour la publication d\'articles de sensibilisation à la santé, en utilisant React, Tailwind et Python (Flask).',
  },
  {
    id: 3,
    title: 'Stagiaire',
    company: 'Alphabeclic',
    period: '2025-08-01 — 2025-09-01',
    description: 'Automatisé des flux de travail et tâches informatiques avec n8n pour améliorer l\'efficacité des processus. Acquis de nouvelles compétences techniques en développement d\'outils de gestion numérique à distance.',
  },
  {
    id: 4,
    title: 'Stagiaire',
    company: 'E-Santé',
    period: '2024-08-01 — 2024-09-01',
    description: 'Renforcé mes compétences en Python pour le développement d\'applications web et d\'outils de gestion numérique.',
  },
];

const DEFAULT_CERTIFICATES = [
  { id: 1, name: 'MIABE Hackathon 2026 — 1er Prix', issuer: 'MIABE', year: '2026', icon: '🏆' },
  { id: 2, name: 'Licence en Informatique', issuer: 'Burkina Institute of Technology', year: '2026', icon: '🎓' },
  { id: 3, name: 'Baccalauréat Série Scientifique', issuer: 'Collège Sainte Thérèse de Zoula', year: '2023', icon: '📜' },
];

const DEFAULT_SKILLS = [
  { id: 1, name: 'HTML', level: 'Avancé' },
  { id: 2, name: 'CSS', level: 'Avancé' },
  { id: 3, name: 'JavaScript', level: 'Intermédiaire' },
  { id: 4, name: 'React JS', level: 'Débutant' },
  { id: 5, name: 'Tailwind', level: 'Intermédiaire' },
  { id: 6, name: 'Python (Flask)', level: 'Intermédiaire' },
  { id: 7, name: 'Git', level: 'Intermédiaire' },
  { id: 8, name: 'GitHub', level: 'Intermédiaire' },
  { id: 9, name: 'Travail en équipe', level: 'Bon' },
  { id: 10, name: 'Communication', level: 'Bon' },
  { id: 11, name: 'Autodidacte', level: 'Bon' },
];

const AboutManager = () => {
  const [tab, setTab] = useState('academic');
  const [academic, setAcademic] = useState(DEFAULT_ACADEMIC);
  const [professional, setProfessional] = useState(DEFAULT_PROFESSIONAL);
  const [certificates, setCertificates] = useState(DEFAULT_CERTIFICATES);
  const [skills, setSkills] = useState(DEFAULT_SKILLS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState({});

  const tabs = [
    { key: 'academic', label: 'Formation', data: academic, setData: setAcademic, endpoint: '/api/admin/about/academic' },
    { key: 'professional', label: 'Expérience', data: professional, setData: setProfessional, endpoint: '/api/admin/about/professional' },
    { key: 'certificates', label: 'Certificats', data: certificates, setData: setCertificates, endpoint: '/api/admin/about/certificates' },
    { key: 'skills', label: 'Compétences', data: skills, setData: setSkills, endpoint: '/api/admin/about/skills' },
  ];

  const activeTab = tabs.find((t) => t.key === tab);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const res = await adminFetch(activeTab.endpoint);
        if (res.ok) {
          const data = await res.json();
          // L'API renvoie { academic: [...] }, { certificates: [...] }, etc.
          // (et non { items: [...] }) — on lit la clé correspondant à l'onglet actif.
          activeTab.setData(data[activeTab.key] || data.items || []);
        }
      } catch {
        // Keep defaults
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [tab, activeTab.endpoint, activeTab.setData]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminFetch(activeTab.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: activeTab.data }),
      });
      if (!res.ok) throw new Error('Failed to save');
      alert('Enregistré avec succès !');
    } catch {
      alert('Erreur lors de l\'enregistrement.');
    } finally {
      setSaving(false);
    }
  };

  const openModal = (item = null) => {
    if (item) {
      setEditing(item);
      setFormData({ ...item });
    } else {
      setEditing(null);
      setFormData({});
    }
    setIsModalOpen(true);
  };

  const deleteItem = async (id) => {
    if (!window.confirm('Supprimer cet élément ?')) return;
    try {
      const res = await adminFetch(`${activeTab.endpoint}?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        activeTab.setData(activeTab.data.filter((i) => i.id !== id));
      }
    } catch {
      alert('Erreur lors de la suppression.');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (editing) {
      activeTab.setData(
        activeTab.data.map((i) => (i.id === editing.id ? { ...formData, id: editing.id } : i))
      );
    } else {
      const newItem = { ...formData, id: Date.now() };
      activeTab.setData([...activeTab.data, newItem]);
    }
    setIsModalOpen(false);
    setEditing(null);
    setFormData({});
  };

  const inputFields = () => {
    switch (tab) {
      case 'academic':
        return [
          { label: 'Diplôme', key: 'degree', placeholder: 'Ex: Licence en Informatique...' },
          { label: 'Établissement', key: 'institution', placeholder: 'Ex: Burkina Institute of Technology...' },
          { label: 'Période', key: 'period', placeholder: 'Ex: 2023-10-01 — 2026-08-01' },
          { label: 'Description', key: 'description', placeholder: 'Détails sur la formation...' },
        ];
      case 'professional':
        return [
          { label: 'Poste', key: 'title', placeholder: 'Ex: Développeur web Full-stack...' },
          { label: 'Entreprise', key: 'company', placeholder: 'Ex: Voix de la santé...' },
          { label: 'Période', key: 'period', placeholder: 'Ex: 2025-07-01 — 2025-09-01' },
          { label: 'Description', key: 'description', placeholder: 'Vos responsabilités et réalisations...' },
        ];
      case 'certificates':
        return [
          { label: 'Nom du certificat', key: 'name', placeholder: 'Ex: MIABE Hackathon 2026...' },
          { label: 'Organisme', key: 'issuer', placeholder: 'Ex: MIABE...' },
          { label: 'Année', key: 'year', placeholder: 'Ex: 2026' },
          { label: 'Icône (emoji)', key: 'icon', placeholder: '🏆' },
        ];
      case 'skills':
        return [
          { label: 'Compétence', key: 'name', placeholder: 'Ex: React JS, HTML, Python...' },
          { label: 'Niveau', key: 'level', placeholder: 'Ex: Avancé, Intermédiaire, Débutant...' },
        ];
      default:
        return [];
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-3xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] uppercase">Gestion - À Propos</h1>
          <p className="text-[var(--pf-text-soft)] font-light mt-1 [font-family:var(--pf-font-body)]">Formation, expérience, certificats et compétences</p>
        </div>
        <button
          onClick={() => openModal()}
          className="flex items-center space-x-3 bg-[var(--pf-red)] text-[var(--pf-paper)] px-8 py-4 rounded-[28px] font-black uppercase tracking-widest text-xs shadow-xl shadow-[var(--pf-red)]/20 hover:bg-[var(--pf-coral)] hover:text-[var(--pf-ink)] transition-all"
        >
          <PlusIcon className="w-5 h-5" />
          <span>Nouvel élément</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-[var(--pf-line)] pb-4">
        {tabs.map((t) => {
          const isActive = tab === t.key;
          const baseClasses =
            'px-6 py-3 rounded-[28px] text-sm font-bold uppercase tracking-widest transition-all [font-family:var(--pf-font-body)]';
          const activeClasses =
            'bg-[var(--pf-red)] text-[var(--pf-paper)] shadow-xl shadow-[var(--pf-red)]/20';
          const inactiveClasses =
            'text-[var(--pf-text-soft)] hover:text-[var(--pf-text)] hover:bg-[var(--pf-line)]';
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`${baseClasses} ${isActive ? activeClasses : inactiveClasses}`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full text-center py-12 text-[var(--pf-text-soft)] font-bold uppercase tracking-widest text-xs [font-family:var(--pf-font-body)]">
            Chargement…
          </div>
        ) : activeTab.data.length === 0 ? (
          <div className="col-span-full text-center py-12 text-[var(--pf-text-soft)] font-bold uppercase tracking-widest text-xs [font-family:var(--pf-font-body)]">
            Aucun élément
          </div>
        ) : (
          activeTab.data.map((item, index) => (
            <div
              key={item.id || `${activeTab.key}-${item.name || item.degree || item.title}-${index}`}
              className="border border-[var(--pf-line)] bg-[var(--pf-panel)] rounded-[28px] p-6 flex flex-col group"
            >
              <div className="flex justify-between items-start mb-4">
                <h3 className="font-black text-[var(--pf-text)] [font-family:var(--pf-font-body)]">{item.degree || item.title || item.name}</h3>
                <div className="flex space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => openModal(item)}
                    className="p-2 rounded-lg border border-[var(--pf-line)] bg-[var(--pf-panel)] text-[var(--pf-text-soft)] hover:text-[var(--pf-red)]"
                  >
                    <PencilIcon className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => deleteItem(item.id)}
                    className="p-2 rounded-lg border border-[var(--pf-line)] bg-[var(--pf-panel)] text-[var(--pf-text-soft)] hover:text-red-400"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-[var(--pf-red)] font-bold text-sm mb-2 [font-family:var(--pf-font-body)]">
                {item.institution || item.company || item.issuer}
              </p>
              <p className="text-[var(--pf-text-soft)] text-xs mb-3 [font-family:var(--pf-font-body)]">
                {item.period || item.year || item.level}
              </p>
              <p className="text-[var(--pf-text-soft)] text-sm flex-grow [font-family:var(--pf-font-body)]">
                {item.description || ''}
              </p>
            </div>
          ))
        )}
      </div>

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative w-full max-w-lg border border-[var(--pf-line)] bg-[var(--pf-panel)] rounded-[28px] p-12"
            >
              <h2 className="text-2xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] mb-8 uppercase">
                {editing ? 'Modifier' : 'Ajouter'} - {activeTab.label}
              </h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                {inputFields().map((field) => (
                  <div key={field.key} className="space-y-2">
                    <label
                      htmlFor={field.key}
                      className="text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest ml-1 text-[var(--pf-text-soft)]"
                    >
                      {field.label}
                    </label>
                    <input
                      id={field.key}
                      type="text"
                      value={formData[field.key] || ''}
                      onChange={(e) => setFormData({ ...formData, [field.key]: e.target.value })}
                      className="w-full px-5 py-3 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] outline-none text-sm [font-family:var(--pf-font-body)]"
                      placeholder={field.placeholder}
                    />
                  </div>
                ))}
                <div className="flex space-x-4 pt-4">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 py-4 font-bold uppercase text-[10px] tracking-widest border border-[var(--pf-line)] rounded-lg text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-4 bg-[var(--pf-red)] text-[var(--pf-paper)] font-black uppercase text-[10px] tracking-widest shadow-xl shadow-[var(--pf-red)]/20 rounded-lg [font-family:var(--pf-font-body)]"
                  >
                    Enregistrer
                  </button>
                </div>
              </form>
              <button
                onClick={handleSave}
                disabled={saving}
                className="w-full py-4 mt-6 border border-[var(--pf-line)] rounded-lg font-bold uppercase text-[10px] tracking-widest text-[var(--pf-text)] disabled:opacity-50 [font-family:var(--pf-font-body)]"
              >
                {saving ? 'Enregistrement…' : 'Sauvegarder sur le serveur'}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AboutManager;
