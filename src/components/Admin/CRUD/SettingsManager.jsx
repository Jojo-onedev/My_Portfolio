import React, { useState, useEffect, useRef } from 'react';
import { SaveIcon } from '@heroicons/react/outline';
import { adminFetch } from '../../../lib/api';
import EmailTemplatesPanel from './EmailTemplatesPanel';

const SettingsManager = () => {
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const isMounted = useRef(true);

  const fetchSettings = async () => {
    try {
      const res = await adminFetch('/api/admin/settings');
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      if (isMounted.current) setSettings(data.settings || {});
    } catch (err) {
      console.error(err);
    } finally {
      if (isMounted.current) setLoading(false);
    }
  };

  useEffect(() => {
    isMounted.current = true;
    fetchSettings();
    return () => {
      isMounted.current = false;
    };
  }, []);

  const handleUpdate = (_key, value) => {
    setSettings((prev) => ({ ...prev, [_key]: value }));
  };

  const handleToggle = (_key) => {
    setSettings((prev) => ({ ...prev, [_key]: !prev[_key] }));
  };

  const handleExport = async () => {
    try {
      const res = await adminFetch('/api/admin/settings');
      if (!res.ok) throw new Error('Failed to fetch settings');
      const data = await res.json();
      const payload = { exportedAt: new Date().toISOString(), settings: data.settings || {} };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `portfolio-settings-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      alert("Erreur lors de l'export.");
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminFetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings }),
      });
      if (!res.ok) throw new Error('Failed to save');
      alert('Paramètres enregistrés avec succès !');
    } catch (err) {
      console.error(err);
      alert('Erreur lors de l\'enregistrement.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-[var(--pf-text-soft)] font-bold uppercase tracking-widest text-xs [font-family:var(--pf-font-body)]">
        Chargement des réglages…
      </div>
    );
  }

  const section = (title, children) => (
    <div className="space-y-6">
      <h3 className="text-lg font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] uppercase border-b border-[var(--pf-line)] pb-2">
        {title}
      </h3>
      {children}
    </div>
  );

  const field = (label, key, type = 'text', placeholder = '', rows = 1) => (
    <div className="space-y-2">
      <label htmlFor={`setting-${key}`} className="text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest ml-1 text-[var(--pf-text-soft)]">
        {label}
      </label>
      {type === 'textarea' ? (
        <textarea
          id={`setting-${key}`}
          rows={rows}
          value={settings[key] || ''}
          onChange={(e) => handleUpdate(key, e.target.value)}
          placeholder={placeholder}
          className="w-full px-6 py-4 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] outline-none transition-all [font-family:var(--pf-font-body)]"
        />
      ) : (
        <input
          id={`setting-${key}`}
          type={type}
          value={settings[key] || ''}
          onChange={(e) => handleUpdate(key, e.target.value)}
          placeholder={placeholder}
          className="w-full px-6 py-4 rounded-lg bg-[var(--pf-ink)] border border-[var(--pf-line)] text-[var(--pf-text)] outline-none transition-all [font-family:var(--pf-font-body)]"
        />
      )}
    </div>
  );

  const toggle = (label, key) => (
    <div className="flex items-center justify-between p-4 rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)]">
      <span className="text-[var(--pf-text)] [font-family:var(--pf-font-body)] text-sm">{label}</span>
      <button
        onClick={() => handleToggle(key)}
        className={`w-14 h-7 rounded-full relative transition-colors duration-300 ${
          settings[key]
          ? 'bg-[var(--pf-red)]'
          : 'bg-[var(--pf-line)]'
        }`}
      >
        <span
          className={`block w-5 h-5 rounded-full bg-[var(--pf-paper)] absolute top-1 transition-transform duration-300 ${
            settings[key] ? 'translate-x-7' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );

  return (
    <div className="space-y-12">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] uppercase">Configuration Générale</h1>
          <p className="text-[var(--pf-text-soft)] font-light mt-1 [font-family:var(--pf-font-body)]">Personnalisez les informations globales du site</p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="rounded-[28px] border border-[var(--pf-line)] px-6 py-4 text-[10px] font-bold uppercase tracking-widest transition-all [font-family:var(--pf-font-body)] text-[var(--pf-text)] hover:border-[var(--pf-red)]"
        >
          Exporter JSON
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-8 max-w-4xl">

        {/* Identité du site */}
        {section('Identité du site', (
          <div className="grid md:grid-cols-2 gap-6">
            {field('Titre du site', 'site_title')}
            {field('Sous-titre Hero', 'hero_subtitle')}
          </div>
        ))}

        {/* Statistiques Hero */}
        {section('Statistiques Hero', (
          <div className="grid md:grid-cols-3 gap-6">
            {field('Clients', 'hero_clients', 'text', '5+')}
            {field('Projets réalisés', 'hero_projects', 'text', '5+')}
            {field('Années d\'expérience', 'hero_experience', 'text', '3+')}
          </div>
        ))}

        {/* Contact */}
        {section('Contact', (
          <div className="grid md:grid-cols-3 gap-6">
            {field('Email de contact', 'contact_email', 'email', 'vous@exemple.com')}
            {field('WhatsApp', 'contact_whatsapp', 'tel', '+226 XX XX XX XX')}
            {field('Téléphone', 'contact_phone', 'tel', '+226 XX XX XX XX')}
          </div>
        ))}

        {/* Footer */}
        {section('Pied de page', (
          <div className="space-y-6">
            {field('Copyright / Texte footer', 'footer_copyright', 'text', '© 2026 Jonathan BATIONO')}
          </div>
        ))}

        {/* SEO */}
        {section('Référencement (SEO)', (
          <div className="space-y-6">
            {field('Méta description', 'seo_description', 'textarea', 'Décrivez votre activité pour les moteurs de recherche', 3)}
          </div>
        ))}

        {/* Affichage des sections */}
        {section('Affichage des sections (site public)', (
          <div className="space-y-4">
            {toggle('Afficher la section Hero', 'show_hero')}
            {toggle('Afficher la section À propos', 'show_about')}
            {toggle('Afficher la section Compétences', 'show_skills')}
            {toggle('Afficher la section Projets', 'show_projects')}
            {toggle('Afficher la section Témoignages', 'show_testimonials')}
            {toggle('Afficher la section Contact', 'show_contact')}
          </div>
        ))}

        <button
          type="submit"
          disabled={saving}
          className="flex items-center space-x-4 bg-[var(--pf-red)] text-[var(--pf-on-red)] px-10 py-5 rounded-[28px] font-black uppercase tracking-widest text-sm shadow-xl shadow-[var(--pf-red)]/40 hover:bg-[var(--pf-coral)] hover:text-[var(--pf-ink)] transition-all disabled:opacity-50 [font-family:var(--pf-font-body)]"
        >
          <SaveIcon className="w-5 h-5" />
          <span>{saving ? 'Enregistrement…' : 'Sauvegarder les modifications'}</span>
        </button>
      </form>

      <EmailTemplatesPanel />
    </div>
  );
};

export default SettingsManager;
