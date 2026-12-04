import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PlusIcon, PencilIcon, TrashIcon } from '@heroicons/react/outline';
import { adminFetch } from '../../../lib/api';

const TestimonialManager = () => {
  const [testimonials, setTestimonials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTestimonial, setEditingTestimonial] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    role: '',
    quote: '',
    avatar: '',
  });
  const isMounted = useRef(true);

  const fetchTestimonials = async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/testimonials');
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      if (isMounted.current) setTestimonials(data.testimonials || []);
    } catch (err) {
      console.error('Error fetching testimonials:', err);
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  useEffect(() => {
    isMounted.current = true;
    fetchTestimonials();
    return () => {
      isMounted.current = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingTestimonial) {
        const res = await adminFetch(`/api/admin/testimonials?id=${editingTestimonial.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        });
        if (!res.ok) throw new Error('Failed to update');
      } else {
        const res = await adminFetch('/api/admin/testimonials', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        });
        if (!res.ok) throw new Error('Failed to create');
      }
      setIsModalOpen(false);
      setEditingTestimonial(null);
      setFormData({ name: '', role: '', quote: '', avatar: '' });
      fetchTestimonials();
    } catch (err) {
      console.error('Error saving testimonial:', err);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Supprimer ce témoignage ?')) {
      try {
        const res = await adminFetch(`/api/admin/testimonials?id=${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Failed to delete');
        fetchTestimonials();
      } catch (err) {
        console.error(err);
      }
    }
  };

  const openModal = (t = null) => {
    if (t) {
      setEditingTestimonial(t);
      setFormData({ name: t.name, role: t.role, quote: t.quote, avatar: t.avatar });
    } else {
      setEditingTestimonial(null);
      setFormData({ name: '', role: '', quote: '', avatar: '' });
    }
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-3xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] uppercase">Témoignages</h1>
          <p className="text-[var(--pf-text-soft)] font-light mt-1 [font-family:var(--pf-font-body)]">Gérez les retours de vos clients</p>
        </div>
        <button
          onClick={() => openModal()}
          className="flex items-center space-x-3 bg-[var(--pf-red)] text-[var(--pf-paper)] px-8 py-4 rounded-[28px] font-black uppercase tracking-widest text-xs shadow-xl shadow-[var(--pf-red)]/20 hover:bg-[var(--pf-coral)] hover:text-[var(--pf-ink)] transition-all"
        >
          <PlusIcon className="w-5 h-5" />
          <span>Nouveau Témoignage</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {loading ? (
          <div className="col-span-2 text-center py-12 text-[var(--pf-text-soft)] font-bold uppercase tracking-widest text-xs [font-family:var(--pf-font-body)]">
            Chargement...
          </div>
        ) : testimonials.length === 0 ? (
          <div className="col-span-2 text-center py-12 text-[var(--pf-text-soft)] font-bold uppercase tracking-widest text-xs [font-family:var(--pf-font-body)]">
            Aucun témoignage
          </div>
        ) : (
          testimonials.map((t) => (
            <div key={t.id} className="border border-[var(--pf-line)] bg-[var(--pf-panel)] rounded-[28px] p-8 flex flex-col relative group">
              <div className="absolute top-4 right-4 flex space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => openModal(t)}
                  aria-label={`Modifier le témoignage de ${t.name}`}
                  className="p-2 rounded-lg border border-[var(--pf-line)] bg-[var(--pf-panel)] text-[var(--pf-text-soft)] hover:text-[var(--pf-red)]"
                >
                  <PencilIcon className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(t.id)}
                  aria-label={`Supprimer le témoignage de ${t.name}`}
                  className="p-2 rounded-lg border border-[var(--pf-line)] bg-[var(--pf-panel)] text-[var(--pf-text-soft)] hover:text-red-400"
                >
                  <TrashIcon className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[var(--pf-text-soft)] italic font-light mb-6 [font-family:var(--pf-font-body)]">"{t.quote}"</p>
              <div className="flex items-center space-x-4">
                {t.avatar && (
                  <img src={t.avatar} className="w-10 h-10 rounded-full bg-[var(--pf-ink)]" alt={`${t.name} avatar`} />
                )}
                <div>
                  <div className="font-black text-[var(--pf-text)] uppercase text-sm tracking-tight [font-family:var(--pf-font-body)]">{t.name}</div>
                  <div className="text-[10px] text-[var(--pf-red)] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]">{t.role}</div>
                </div>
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
              className="relative w-full max-w-xl border border-[var(--pf-line)] bg-[var(--pf-panel)] rounded-[28px] p-12"
            >
              <h2 className="text-2xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] mb-8 uppercase">
                {editingTestimonial ? 'Modifier' : 'Ajouter'}
              </h2>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-2">
                  <label
                    htmlFor="testimonial-name"
                    className="text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest ml-1 text-[var(--pf-text-soft)]"
                  >
                    Nom
                  </label>
                  <input
                    id="testimonial-name"
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-5 py-3 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] outline-none text-sm [font-family:var(--pf-font-body)]"
                  />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="testimonial-role"
                    className="text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest ml-1 text-[var(--pf-text-soft)]"
                  >
                    Rôle (ex: CEO @ Startup)
                  </label>
                  <input
                    id="testimonial-role"
                    type="text"
                    required
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full px-5 py-3 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] outline-none text-sm [font-family:var(--pf-font-body)]"
                  />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="testimonial-quote"
                    className="text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest ml-1 text-[var(--pf-text-soft)]"
                  >
                    Témoignage
                  </label>
                  <textarea
                    id="testimonial-quote"
                    required
                    rows="4"
                    value={formData.quote}
                    onChange={(e) => setFormData({ ...formData, quote: e.target.value })}
                    className="w-full px-5 py-3 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] outline-none text-sm [font-family:var(--pf-font-body)]"
                  />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="testimonial-avatar"
                    className="text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest ml-1 text-[var(--pf-text-soft)]"
                  >
                    Avatar URL (Optionnel)
                  </label>
                  <input
                    id="testimonial-avatar"
                    type="text"
                    value={formData.avatar}
                    onChange={(e) => setFormData({ ...formData, avatar: e.target.value })}
                    className="w-full px-5 py-3 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] outline-none text-sm [font-family:var(--pf-font-body)]"
                  />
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

export default TestimonialManager;
