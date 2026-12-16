import { useEffect, useState } from 'react';
import { adminFetch } from '../../../lib/api';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const EmailTemplatesPanel = () => {
  const [definitions, setDefinitions] = useState([]);
  const [templates, setTemplates] = useState({});
  const [sampleVariables, setSampleVariables] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [activeId, setActiveId] = useState('');
  const [lang, setLang] = useState('fr');
  const [preview, setPreview] = useState(null);
  const [testEmail, setTestEmail] = useState('');
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await adminFetch('/api/admin/emails');
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Chargement impossible');
        if (!active) return;
        const defs = Array.isArray(data.definitions) ? data.definitions : [];
        setDefinitions(defs);
        setTemplates(data.templates || {});
        setSampleVariables(data.sampleVariables || {});
        setActiveId(defs[0]?.id || '');
      } catch (error) {
        if (active) setFeedback({ type: 'error', message: error.message });
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const activeDef = definitions.find((def) => def.id === activeId) || null;

  const updateField = (id, fieldLang, key, value) => {
    setTemplates((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || {}),
        [fieldLang]: {
          ...(prev[id]?.[fieldLang] || {}),
          [key]: value,
        },
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await adminFetch('/api/admin/emails', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templates }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Enregistrement impossible');
      setTemplates(data.templates || templates);
      setFeedback({ type: 'success', message: 'Modèles d’e-mails enregistrés.' });
    } catch (error) {
      setFeedback({ type: 'error', message: error.message });
    } finally {
      setSaving(false);
    }
  };

  const handlePreview = async () => {
    if (!activeDef) return;
    setFeedback(null);
    try {
      const res = await adminFetch('/api/admin/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'preview', id: activeDef.id, lang, templates }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Aperçu impossible');
      setPreview({ id: activeDef.id, lang, subject: data.subject, html: data.html });
    } catch (error) {
      setFeedback({ type: 'error', message: error.message });
    }
  };

  const handleTestSend = async () => {
    if (!activeDef) return;
    const to = testEmail.trim();
    if (!EMAIL_RE.test(to)) {
      setFeedback({ type: 'error', message: 'Adresse e-mail de test invalide.' });
      return;
    }
    setTesting(true);
    setFeedback(null);
    try {
      const res = await adminFetch('/api/admin/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test', id: activeDef.id, lang, to, templates }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || 'Envoi impossible');
      setFeedback({ type: 'success', message: `E-mail de test envoyé à ${to}.` });
    } catch (error) {
      setFeedback({ type: 'error', message: error.message });
    } finally {
      setTesting(false);
    }
  };

  const current = templates?.[activeId]?.[lang] || {};

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="border-b border-[var(--pf-line)] pb-2">
        <h3 className="text-lg font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] uppercase">
          Modèles d’e-mails
        </h3>
        <p className="mt-1 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
          Personnalisez l’objet et le paragraphe d’introduction. Le gabarit HTML et les liens
          sécurisés restent générés automatiquement.
        </p>
      </div>

      {feedback ? (
        <p
          className="text-xs font-bold [font-family:var(--pf-font-body)]"
          style={{ color: feedback.type === 'error' ? 'var(--pf-status-bad)' : 'var(--pf-status-good)' }}
          role="status"
        >
          {feedback.message}
        </p>
      ) : null}

      {loading ? (
        <p className="text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">Chargement…</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {definitions.map((def) => (
              <button
                key={def.id}
                type="button"
                onClick={() => {
                  setActiveId(def.id);
                  setPreview(null);
                }}
                className="rounded-full border px-4 py-2 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)] transition-colors"
                style={{
                  borderColor: activeId === def.id ? 'var(--pf-red)' : 'var(--pf-line)',
                  color: activeId === def.id ? 'var(--pf-red)' : 'var(--pf-text)',
                }}
              >
                {def.label}
              </button>
            ))}
          </div>

          {activeDef ? (
            <div className="space-y-5 rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[var(--pf-text)] [font-family:var(--pf-font-body)]">
                    {activeDef.label}
                  </p>
                  <p className="text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                    {activeDef.description}
                  </p>
                </div>
                <div className="flex gap-2">
                  {['fr', 'en'].map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setLang(l)}
                      className="rounded-full border px-4 py-2 text-[10px] font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
                      style={{
                        borderColor: lang === l ? 'var(--pf-red)' : 'var(--pf-line)',
                        color: lang === l ? 'var(--pf-red)' : 'var(--pf-text-soft)',
                      }}
                    >
                      {l.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-[10px] uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                Variables disponibles :{' '}
                {(activeDef.variables || []).map((v) => `{{${v}}}`).join(', ')}
              </p>

              <div className="space-y-2">
                <label
                  htmlFor={`email-subject-${activeId}-${lang}`}
                  className="ml-1 block text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]"
                >
                  Objet ({lang.toUpperCase()})
                </label>
                <input
                  id={`email-subject-${activeId}-${lang}`}
                  type="text"
                  value={current.subject ?? activeDef.defaults?.[lang]?.subject ?? ''}
                  placeholder={activeDef.defaults?.[lang]?.subject || ''}
                  onChange={(e) => updateField(activeId, lang, 'subject', e.target.value)}
                  className="w-full rounded-full border border-[var(--pf-line)] bg-[var(--pf-ink)] px-6 py-4 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor={`email-intro-${activeId}-${lang}`}
                  className="ml-1 block text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]"
                >
                  Paragraphe d’introduction ({lang.toUpperCase()}) — facultatif
                </label>
                <textarea
                  id={`email-intro-${activeId}-${lang}`}
                  rows={4}
                  value={current.intro ?? ''}
                  placeholder="Laissez vide pour conserver le texte par défaut."
                  onChange={(e) => updateField(activeId, lang, 'intro', e.target.value)}
                  className="w-full rounded-lg border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-3 text-sm text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handlePreview}
                  className="rounded-full border border-[var(--pf-line)] px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text)] [font-family:var(--pf-font-body)] hover:border-[var(--pf-red)]"
                >
                  Aperçu
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="rounded-full bg-[var(--pf-red)] px-5 py-3 text-[10px] font-black uppercase tracking-widest text-[var(--pf-on-red)] [font-family:var(--pf-font-body)] disabled:opacity-50"
                >
                  {saving ? 'Enregistrement…' : 'Enregistrer les modèles'}
                </button>
              </div>

              <div className="flex flex-col gap-3 border-t border-[var(--pf-line)] pt-5 md:flex-row md:items-center">
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="E-mail de test (ex. vous@exemple.com)"
                  className="flex-1 rounded-full border border-[var(--pf-line)] bg-[var(--pf-ink)] px-5 py-3 text-xs text-[var(--pf-text)] outline-none [font-family:var(--pf-font-body)] focus:border-[var(--pf-red)]"
                />
                <button
                  type="button"
                  onClick={handleTestSend}
                  disabled={testing}
                  className="rounded-full border border-[var(--pf-line)] px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text)] [font-family:var(--pf-font-body)] hover:border-[var(--pf-red)] disabled:opacity-50"
                >
                  {testing ? 'Envoi…' : 'Envoyer un test'}
                </button>
              </div>

              {preview && preview.id === activeId ? (
                <div className="space-y-2 border-t border-[var(--pf-line)] pt-5">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                    Aperçu ({preview.lang?.toUpperCase()}) — variables remplacées par des exemples : {Object.entries(sampleVariables).map(([k, v]) => `${k}=${v}`).join(', ')}
                  </p>
                  <iframe
                    title="Aperçu e-mail"
                    sandbox=""
                    srcDoc={preview.html}
                    className="h-[420px] w-full rounded-2xl border border-[var(--pf-line)] bg-white"
                  />
                </div>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
};

export default EmailTemplatesPanel;
