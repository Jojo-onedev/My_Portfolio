import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PlusIcon, PencilIcon, TrashIcon, ExternalLinkIcon } from '@heroicons/react/outline';
import { adminFetch } from '../../../lib/api';
import ImageUploadField from './ImageUploadField';

const ProjectManager = () => {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    image: '',
    link: '',
    category: 'web',
  });
  const isMounted = useRef(true);

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/projects');
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      if (isMounted.current) setProjects(data.projects || []);
    } catch (err) {
      console.error('Error fetching projects:', err);
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  useEffect(() => {
    isMounted.current = true;
    fetchProjects();
    return () => {
      isMounted.current = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingProject) {
        const res = await adminFetch(`/api/admin/projects?id=${editingProject.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        });
        if (!res.ok) throw new Error('Failed to update');
      } else {
        const res = await adminFetch('/api/admin/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        });
        if (!res.ok) throw new Error('Failed to create');
      }
      setIsModalOpen(false);
      setEditingProject(null);
      setFormData({ title: '', description: '', image: '', link: '', category: 'web' });
      fetchProjects();
    } catch (err) {
      console.error('Error saving project:', err);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer ce projet ?')) {
      try {
        const res = await adminFetch(`/api/admin/projects?id=${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Failed to delete');
        fetchProjects();
      } catch (err) {
        console.error('Error deleting project:', err);
      }
    }
  };

  const openModal = (project = null) => {
    if (project) {
      setEditingProject(project);
      setFormData({
        title: project.title,
        description: project.description,
        image: project.image,
        link: project.link,
        category: project.category,
      });
    } else {
      setEditingProject(null);
      setFormData({ title: '', description: '', image: '', link: '', category: 'web' });
    }
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-3xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] uppercase">Gestion des Projets</h1>
          <p className="text-[var(--pf-text-soft)] font-light mt-1 [font-family:var(--pf-font-body)]">Ajoutez ou modifiez vos réalisations en temps réel</p>
        </div>
        <button
          onClick={() => openModal()}
          className="flex items-center space-x-3 bg-[var(--pf-red)] text-[var(--pf-on-red)] px-8 py-4 rounded-[28px] font-black uppercase tracking-widest text-xs shadow-xl shadow-[var(--pf-red)]/20 hover:bg-[var(--pf-coral)] hover:text-[var(--pf-ink)] transition-all"
        >
          <PlusIcon className="w-5 h-5" />
          <span>Nouveau Projet</span>
        </button>
      </div>

      {/* Projects Table/List */}
      <div className="border border-[var(--pf-line)] bg-[var(--pf-panel)] rounded-[28px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--pf-line)]">
                <th className="p-6 text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest text-[var(--pf-text-soft)]">Image</th>
                <th className="p-6 text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest text-[var(--pf-text-soft)]">Détails</th>
                <th className="p-6 text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest text-[var(--pf-text-soft)]">Catégorie</th>
                <th className="p-6 text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest text-[var(--pf-text-soft)] text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="4" className="p-12 text-center text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">Chargement...</td>
                </tr>
              ) : projects.length === 0 ? (
                <tr>
                  <td colSpan="4" className="p-12 text-center text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">Aucun projet trouvé</td>
                </tr>
              ) : (
                projects.map((project) => (
                  <tr
                    key={project.id}
                    className="border-b border-[var(--pf-line)] hover:bg-[var(--pf-line)] transition-colors"
                  >
                    <td className="p-6">
                      <img
                        src={project.image}
                        alt={project.title}
                        className="w-20 aspect-video object-cover rounded-lg bg-[var(--pf-ink)]"
                      />
                    </td>
                    <td className="p-6">
                      <div className="font-bold text-[var(--pf-text)] [font-family:var(--pf-font-body)]">{project.title}</div>
                      <div className="text-xs text-[var(--pf-text-soft)] line-clamp-1 [font-family:var(--pf-font-body)]">{project.description}</div>
                    </td>
                    <td className="p-6">
                      <span className="px-3 py-1 bg-[var(--pf-red)]/10 text-[var(--pf-red)] text-[10px] font-black rounded-full uppercase tracking-widest [font-family:var(--pf-font-body)]">
                        {project.category}
                      </span>
                    </td>
                    <td className="p-6 text-right">
                      <div className="flex justify-end space-x-4">
                        <button
                          onClick={() => openModal(project)}
                          aria-label={`Modifier ${project.title}`}
                          className="p-2 text-[var(--pf-text-soft)] hover:text-[var(--pf-red)] transition-colors"
                        >
                          <PencilIcon className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => handleDelete(project.id)}
                          aria-label={`Supprimer ${project.title}`}
                          className="p-2 text-[var(--pf-text-soft)] hover:text-[var(--pf-red)] transition-colors"
                        >
                          <TrashIcon className="w-5 h-5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tool */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 sm:p-12">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="pf-overlay"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-2xl border border-[var(--pf-line)] bg-[var(--pf-panel)] rounded-[28px] p-12 max-h-screen overflow-y-auto"
            >
              <h2 className="text-2xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] mb-8 uppercase">
                {editingProject ? 'Modifier le Projet' : 'Nouveau Projet'}
              </h2>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label
                      htmlFor="project-title"
                      className="text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest ml-1 text-[var(--pf-text-soft)]"
                    >
                      Titre
                    </label>
                    <input
                      id="project-title"
                      type="text"
                      required
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="w-full px-5 py-3 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] focus:border-[var(--pf-red)] outline-none transition-all text-sm [font-family:var(--pf-font-body)]"
                    />
                  </div>
                  <div className="space-y-2">
                    <label
                      htmlFor="project-category"
                      className="text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest ml-1 text-[var(--pf-text-soft)]"
                    >
                      Catégorie
                    </label>
                    <select
                      id="project-category"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="w-full px-5 py-3 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] outline-none transition-all text-sm [font-family:var(--pf-font-body)]"
                    >
                      <option value="web">Web Development</option>
                      <option value="ui">UI/UX Design</option>
                      <option value="dev">Software Engineering</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="project-description"
                    className="text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest ml-1 text-[var(--pf-text-soft)]"
                  >
                    Description
                  </label>
                  <textarea
                    id="project-description"
                    rows="3"
                    required
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-5 py-3 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] focus:border-[var(--pf-red)] outline-none transition-all text-sm [font-family:var(--pf-font-body)]"
                  />
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="project-image"
                    className="text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest ml-1 text-[var(--pf-text-soft)]"
                  >
                    Image (URL ou fichier)
                  </label>
                  <input
                    id="project-image"
                    type="text"
                    required
                    value={formData.image}
                    onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                    placeholder="https://… ou /images/…"
                    className="w-full px-5 py-3 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] focus:border-[var(--pf-red)] outline-none transition-all text-sm [font-family:var(--pf-font-body)]"
                  />
                  <ImageUploadField
                    id="project-image-upload"
                    value={formData.image}
                    variant="project"
                    onChange={(url) => setFormData((previous) => ({ ...previous, image: url }))}
                  />
                  {formData.image && (
                    <img
                      src={formData.image}
                      alt=""
                      className="mt-3 aspect-video w-full max-w-md rounded-lg border border-[var(--pf-line)] object-cover"
                    />
                  )}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="project-link"
                    className="text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest ml-1 text-[var(--pf-text-soft)]"
                  >
                    Lien du projet
                  </label>
                  <input
                    id="project-link"
                    type="text"
                    value={formData.link}
                    onChange={(e) => setFormData({ ...formData, link: e.target.value })}
                    className="w-full px-5 py-3 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] focus:border-[var(--pf-red)] outline-none transition-all text-sm [font-family:var(--pf-font-body)]"
                  />
                </div>

                <div className="flex space-x-4 pt-6">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 py-4 rounded-lg border border-[var(--pf-line)] font-bold uppercase tracking-widest text-[10px] text-[var(--pf-text-soft)] hover:bg-[var(--pf-line)] transition-all [font-family:var(--pf-font-body)]"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-4 rounded-lg bg-[var(--pf-red)] text-[var(--pf-on-red)] font-black uppercase tracking-widest text-[10px] shadow-xl shadow-[var(--pf-red)]/20 hover:bg-[var(--pf-coral)] hover:text-[var(--pf-ink)] transition-all [font-family:var(--pf-font-body)]"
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

export default ProjectManager;
