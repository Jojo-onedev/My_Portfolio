import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircleIcon,
  DocumentDownloadIcon,
  ExclamationCircleIcon,
  MailIcon,
  RefreshIcon,
  SearchIcon,
  TrashIcon,
  UserGroupIcon,
} from '@heroicons/react/outline';
import { adminFetch } from '../../../lib/api';

const STATUS_LABELS = {
  active: 'Actif',
  pending: 'En attente',
  unsubscribed: 'Désinscrit',
};

const STATUS_STYLES = {
  active: 'bg-[var(--pf-status-good)]/10 text-[var(--pf-status-good)]',
  pending: 'bg-[var(--pf-red)]/10 text-[var(--pf-red)]',
  unsubscribed: 'bg-[var(--pf-ink)] text-[var(--pf-text-soft)]',
};

const LANG_LABELS = {
  fr: 'Français',
  en: 'English',
};

const EMPTY_SUMMARY = { total: 0, active: 0, pending: 0, unsubscribed: 0 };

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
}

const NewsletterManager = () => {
  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [filters, setFilters] = useState({ status: 'all', lang: 'all', search: '' });
  const [searchDraft, setSearchDraft] = useState('');

  const notify = (type, message) => setFeedback({ type, message });

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((previous) =>
        previous.search === searchDraft ? previous : { ...previous, search: searchDraft }
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [searchDraft]);

  useEffect(() => {
    if (!feedback) return undefined;
    const timer = setTimeout(() => setFeedback(null), 6000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/newsletter');
      if (!res.ok) throw new Error('newsletter_load_failed');
      const data = await res.json().catch(() => ({}));
      setEntries(Array.isArray(data.entries) ? data.entries : []);
      setSummary(data.summary || EMPTY_SUMMARY);
    } catch (error) {
      console.error('Newsletter load error:', error);
      notify('error', 'Impossible de charger les abonnés à la newsletter.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredEntries = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return entries
      .filter((entry) => {
        if (filters.status !== 'all' && entry.status !== filters.status) return false;
        if (filters.lang !== 'all' && entry.lang !== filters.lang) return false;
        if (query) {
          const haystack = `${entry.email || ''} ${entry.source || ''}`.toLowerCase();
          if (!haystack.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }, [entries, filters]);

  const handleExportCsv = async () => {
    if (busy) return;
    setBusy('export');
    try {
      const res = await adminFetch('/api/admin/newsletter?format=csv');
      if (!res.ok) throw new Error('newsletter_export_failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `newsletter-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      notify('success', 'Export CSV téléchargé.');
    } catch (error) {
      console.error('Newsletter export error:', error);
      notify('error', 'L’export CSV a échoué.');
    } finally {
      setBusy('');
    }
  };

  const handleDelete = async (email) => {
    if (!email || busy) return;
    setBusy(`delete:${email}`);
    setFeedback(null);
    try {
      const res = await adminFetch(`/api/admin/newsletter?email=${encodeURIComponent(email)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('newsletter_delete_failed');
      const data = await res.json().catch(() => ({}));
      if (Number(data.removed) > 0) {
        notify('success', `${email} a été supprimé de la newsletter.`);
      } else {
        notify('error', 'Aucun abonné correspondant à cet e-mail.');
      }
      await load();
    } catch (error) {
      console.error('Newsletter delete error:', error);
      notify('error', 'La suppression a échoué.');
    } finally {
      setBusy('');
    }
  };

  const statCards = [
    { label: 'Abonnés', value: summary.total, icon: UserGroupIcon },
    { label: 'Actifs', value: summary.active, icon: CheckCircleIcon },
    { label: 'En attente', value: summary.pending, icon: MailIcon },
    { label: 'Désinscrits', value: summary.unsubscribed, icon: ExclamationCircleIcon },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[var(--pf-red)] [font-family:var(--pf-font-body)]">
            Audience
          </p>
          <h1 className="mt-1 text-3xl font-black uppercase tracking-tighter text-[var(--pf-text)] [font-family:var(--pf-font-display)]">
            Newsletter
          </h1>
          <p className="mt-2 max-w-xl text-xs leading-relaxed text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
            Gérez les abonnés collectés via le site : filtrez, exportez au format CSV ou supprimez
            une adresse sur demande.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={load}
            disabled={loading || Boolean(busy)}
            className="flex items-center gap-2 rounded-[28px] border border-[var(--pf-line)] px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text)] transition-colors hover:bg-[var(--pf-line)] disabled:opacity-40 [font-family:var(--pf-font-body)]"
          >
            <RefreshIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={busy === 'export' || entries.length === 0}
            className="flex items-center gap-2 rounded-[28px] bg-[var(--pf-red)] px-5 py-3 text-[10px] font-black uppercase tracking-widest text-[var(--pf-on-red)] shadow-lg shadow-[var(--pf-red)]/20 disabled:opacity-40 [font-family:var(--pf-font-body)]"
          >
            <DocumentDownloadIcon className="h-4 w-4" />
            {busy === 'export' ? 'Export…' : 'Exporter CSV'}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border px-5 py-4 text-xs font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]"
          style={{
            borderColor:
              feedback.type === 'success' ? 'rgba(21, 128, 61, 0.3)' : 'rgba(185, 28, 28, 0.3)',
            color: feedback.type === 'success' ? 'var(--pf-status-good)' : 'var(--pf-status-bad)',
            background:
              feedback.type === 'success' ? 'rgba(21, 128, 61, 0.08)' : 'rgba(185, 28, 28, 0.08)',
          }}
        >
          {feedback.type === 'success' ? (
            <CheckCircleIcon className="h-4 w-4 flex-shrink-0" />
          ) : (
            <ExclamationCircleIcon className="h-4 w-4 flex-shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-[24px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                  {card.label}
                </p>
                <Icon className="h-4 w-4 text-[var(--pf-red)]" />
              </div>
              <p className="mt-3 text-3xl font-black tracking-tighter text-[var(--pf-text)] [font-family:var(--pf-font-display)]">
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      <section className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-xs">
            <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pf-text-soft)]" />
            <input
              type="search"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="Rechercher un e-mail ou une source…"
              aria-label="Rechercher un abonné"
              className="w-full rounded-2xl border border-[var(--pf-line)] bg-[var(--pf-ink)] py-3 pl-11 pr-4 text-xs text-[var(--pf-text)] placeholder:text-[var(--pf-text-soft)] focus:border-[var(--pf-red)] focus:outline-none [font-family:var(--pf-font-body)]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { value: 'all', label: 'Tous les statuts' },
              { value: 'active', label: 'Actifs' },
              { value: 'pending', label: 'En attente' },
              { value: 'unsubscribed', label: 'Désinscrits' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFilters((previous) => ({ ...previous, status: option.value }))}
                aria-pressed={filters.status === option.value}
                className={`rounded-full border px-4 py-2 text-[10px] font-bold uppercase tracking-widest transition-colors [font-family:var(--pf-font-body)] ${
                  filters.status === option.value
                    ? 'border-[var(--pf-red)] bg-[var(--pf-red)] text-[var(--pf-on-red)]'
                    : 'border-[var(--pf-line)] text-[var(--pf-text-soft)] hover:text-[var(--pf-text)]'
                }`}
              >
                {option.label}
              </button>
            ))}
            <select
              value={filters.lang}
              onChange={(event) =>
                setFilters((previous) => ({ ...previous, lang: event.target.value }))
              }
              aria-label="Filtrer par langue"
              className="rounded-full border border-[var(--pf-line)] bg-[var(--pf-ink)] px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] focus:border-[var(--pf-red)] focus:outline-none [font-family:var(--pf-font-body)]"
            >
              <option value="all">Toutes langues</option>
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto">
          {loading ? (
            <p className="py-10 text-center text-xs font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
              Chargement des abonnés…
            </p>
          ) : filteredEntries.length === 0 ? (
            <p className="py-10 text-center text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
              {entries.length === 0
                ? 'Aucun abonné pour le moment.'
                : 'Aucun abonné ne correspond aux filtres.'}
            </p>
          ) : (
            <table className="w-full min-w-[680px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--pf-line)] text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                  <th className="py-3 pr-4">E-mail</th>
                  <th className="py-3 pr-4">Langue</th>
                  <th className="py-3 pr-4">Statut</th>
                  <th className="py-3 pr-4">Source</th>
                  <th className="py-3 pr-4">Inscription</th>
                  <th className="py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.map((entry) => {
                  const email = entry.email || '';
                  return (
                    <tr
                      key={email}
                      className="border-b border-[var(--pf-line)]/60 text-xs text-[var(--pf-text)] [font-family:var(--pf-font-body)] last:border-0"
                    >
                      <td className="py-4 pr-4 font-medium">{email}</td>
                      <td className="py-4 pr-4 text-[var(--pf-text-soft)]">
                        {LANG_LABELS[entry.lang] || entry.lang || '—'}
                      </td>
                      <td className="py-4 pr-4">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-[9px] font-bold uppercase tracking-widest ${
                            STATUS_STYLES[entry.status] || STATUS_STYLES.unsubscribed
                          }`}
                        >
                          {STATUS_LABELS[entry.status] || entry.status || '—'}
                        </span>
                      </td>
                      <td className="py-4 pr-4 text-[var(--pf-text-soft)]">
                        {entry.source || '—'}
                      </td>
                      <td className="py-4 pr-4 text-[var(--pf-text-soft)]">
                        {formatDate(entry.confirmedAt || entry.createdAt)}
                      </td>
                      <td className="py-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(email)}
                          disabled={busy === `delete:${email}`}
                          aria-label={`Supprimer ${email}`}
                          title="Supprimer cet abonné"
                          className="inline-flex items-center gap-2 rounded-full border border-[var(--pf-line)] px-3 py-2 text-[9px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] transition-colors hover:border-[var(--pf-status-bad)] hover:text-[var(--pf-status-bad)] disabled:opacity-40"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                          {busy === `delete:${email}` ? 'Suppression…' : 'Supprimer'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <p className="mt-4 text-[10px] uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
          {filteredEntries.length} abonné{filteredEntries.length > 1 ? 's' : ''} affiché
          {filteredEntries.length > 1 ? 's' : ''} sur {summary.total}
        </p>
      </section>
    </div>
  );
};

export default NewsletterManager;
