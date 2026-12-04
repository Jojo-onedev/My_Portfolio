import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PlusIcon, PencilIcon, TrashIcon } from '@heroicons/react/outline';
import { adminFetch } from '../../../lib/api';

const SkillManager = () => {
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    level: 'Intermédiaire',
    color: 'text-[var(--pf-red)]',
    bg: 'bg-[var(--pf-red)]/10',
  });
  const isMounted = useRef(true);

  const fetchSkills = async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/skills');
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      if (isMounted.current) setSkills(data.skills || []);
    } catch (err) {
      console.error('Error fetching skills:', err);
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  useEffect(() => {
    isMounted.current = true;
    fetchSkills();
    return () => {
      isMounted.current = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingSkill) {
        const res = await adminFetch(`/api/admin/skills?id=${editingSkill.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        });
        if (!res.ok) throw new Error('Failed to update');
      } else {
        const res = await adminFetch('/api/admin/skills', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        });
        if (!res.ok) throw new Error('Failed to create');
      }
      setIsModalOpen(false);
      setEditingSkill(null);
      setFormData({ name: '', level: 'Intermédiaire', color: 'text-[var(--pf-red)]', bg: 'bg-[var(--pf-red)]/10' });
      fetchSkills();
    } catch (err) {
      console.error('Error saving skill:', err);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Supprimer cette compétence ?')) {
      try {
        const res = await adminFetch(`/api/admin/skills?id=${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Failed to delete');
        fetchSkills();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const openModal = (s = null) => {
    if (s) {
      setEditingSkill(s);
      setFormData({ name: s.name, level: s.level, color: s.color, bg: s.bg });
    } else {
      setEditingSkill(null);
      setFormData({ name: '', level: 'Intermédiaire', color: 'text-[var(--pf-red)]', bg: 'bg-[var(--pf-red)]/10' });
    }
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-3xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] uppercase">Compétences Backend</h1>
          <p className="text-[var(--pf-text-soft)] font-light mt-1 [font-family:var(--pf-font-body)]">Gérez votre pile technologique</p>
        </div>
        <button
          onClick={() => openModal()}
          className="flex items-center space-x-3 bg-[var(--pf-red)] text-[var(--pf-paper)] px-8 py-4 rounded-[28px] font-black uppercase tracking-widest text-xs shadow-xl shadow-[var(--pf-red)]/20 hover:bg-[var(--pf-coral)] hover:text-[var(--pf-ink)] transition-all"
        >
          <PlusIcon className="w-5 h-5" />
          <span>Nouvelle Compétence</span>
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {loading ? (
          <div className="col-span-full text-center py-12 text-[var(--pf-text-soft)] font-bold uppercase tracking-widest text-xs [font-family:var(--pf-font-body)]">
            Chargement...
          </div>
        ) : skills.length === 0 ? (
          <div className="col-span-full text-center py-12 text-[var(--pf-text-soft)] font-bold uppercase tracking-widest text-xs [font-family:var(--pf-font-body)]">
            Aucune compétence
          </div>
        ) : (
          skills.map((s) => (
            <div
              key={s.id}
              className="border border-[var(--pf-line)] bg-[var(--pf-panel)] rounded-[28px] p-6 flex flex-col items-center text-center relative group"
            >
              <div className="absolute top-2 right-2 flex space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => openModal(s)}
                  aria-label={`Modifier ${s.name}`}
                  className="p-2 text-[var(--pf-text-soft)] hover:text-[var(--pf-red)]"
                >
                  <PencilIcon className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(s.id)}
                  aria-label={`Supprimer ${s.name}`}
                  className="p-2 text-[var(--pf-text-soft)] hover:text-red-400"
                >
                  <TrashIcon className="w-4 h-4" />
                </button>
              </div>
              <div className={`w-12 h-12 rounded-lg ${s.bg} flex items-center justify-center mb-4`}>
                <span className={`text-2xl font-black [font-family:var(--pf-font-display)] ${s.color}`}>{s.name.charAt(0)}</span>
              </div>
              <h4 className="font-black text-[var(--pf-text)] uppercase text-xs tracking-tight mb-2 [font-family:var(--pf-font-body)]">{s.name}</h4>
              <div className={`text-[8px] font-bold uppercase tracking-widest px-2 py-1 rounded-full border border-current ${s.color} opacity-60 [font-family:var(--pf-font-body)]`}>
                {s.level}
              </div>
            </div>
          ))
        )}
      </div>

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
                {editingSkill ? 'Modifier' : 'Ajouter'}
              </h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label
                    htmlFor="skill-name"
                    className="text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest ml-1 text-[var(--pf-text-soft)]"
                  >
                    Nom de la compétence
                  </label>
                  <input
                    id="skill-name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-5 py-3 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] outline-none text-sm [font-family:var(--pf-font-body)]"
                  />
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="skill-level"
                    className="text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest ml-1 text-[var(--pf-text-soft)]"
                  >
                    Niveau
                  </label>
                  <select
                    id="skill-level"
                    value={formData.level}
                    onChange={(e) => setFormData({ ...formData, level: e.target.value })}
                    className="w-full px-5 py-3 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] outline-none text-sm [font-family:var(--pf-font-body)]"
                  >
                    <option value="Expert">Expert</option>
                    <option value="Avancé">Avancé</option>
                    <option value="Intermédiaire">Intermédiaire</option>
                    <option value="Débutant">Débutant</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label
                      htmlFor="skill-color"
                      className="text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest ml-1 text-[var(--pf-text-soft)]"
                    >
                      Couleur Texte
                    </label>
                    <input
                      id="skill-color"
                      type="text"
                      value={formData.color}
                      onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                      className="w-full px-5 py-3 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] outline-none text-[10px] [font-family:var(--pf-font-body)]"
                    />
                  </div>
                  <div className="space-y-2">
                    <label
                      htmlFor="skill-bg"
                      className="text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest ml-1 text-[var(--pf-text-soft)]"
                    >
                      Couleur BG
                    </label>
                    <input
                      id="skill-bg"
                      type="text"
                      value={formData.bg}
                      onChange={(e) => setFormData({ ...formData, bg: e.target.value })}
                      className="w-full px-5 py-3 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] outline-none text-[10px] [font-family:var(--pf-font-body)]"
                    />
                  </div>
                </div>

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
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SkillManager;
