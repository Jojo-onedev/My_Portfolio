import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import {
  RefreshIcon,
  ArrowRightIcon,
  ClockIcon,
  ExclamationCircleIcon,
  CheckCircleIcon,
} from '@heroicons/react/outline';
import { adminFetch } from '../../../lib/api';
import { formatPrice } from '../../../utils/currency';

const PERIODS = [
  { days: 7, label: '7 jours' },
  { days: 30, label: '30 jours' },
  { days: 90, label: '90 jours' },
];

const AUDIT_LABELS = {
  seo: 'SEO',
  performance: 'Performance',
  accessibility: 'Accessibilité',
};

const TONE_TEXT = {
  good: 'pf-status-good',
  bad: 'pf-status-bad',
  neutral: 'text-[var(--pf-text-soft)]',
};

const toNumber = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);

const formatNumber = (value) => toNumber(value).toLocaleString('fr-FR');

const formatDateTime = (value) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatPercent = (value) => {
  const amount = toNumber(value);
  return `${amount.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;
};

const formatAmounts = (entries, fallbackCurrency = 'XOF') => {
  const list = Array.isArray(entries)
    ? entries.filter((entry) => toNumber(entry?.amount) > 0)
    : [];

  if (list.length === 0) return `0 ${fallbackCurrency}`;

  return list
    .map((entry) => {
      const currency = String(entry.currency || fallbackCurrency).toUpperCase();
      const amount = toNumber(entry.amount);
      return formatPrice(amount, currency) || `${formatNumber(amount)} ${currency}`;
    })
    .join(' · ');
};

const formatPageLabel = (name) => {
  const raw = String(name || '').trim();
  if (!raw) return '/';
  if (raw === 'Accueil') return 'Accueil (/)';
  return raw.startsWith('/') ? raw : `/${raw}`;
};

const formatDateTick = (label, payload) => {
  const dateKey = payload?.[0]?.payload?.date;
  if (!dateKey) return label;
  const date = new Date(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return label;
  return date.toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
};

const Skeleton = ({ className = '' }) => (
  <div className={`animate-pulse rounded-xl bg-[var(--pf-line)] ${className}`} />
);

const DashboardSkeleton = () => (
  <div className="space-y-8 lg:space-y-10" aria-label="Chargement des statistiques">
    <div className="grid gap-4 md:grid-cols-2">
      {[0, 1].map((item) => (
        <div key={item} className="rounded-[24px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-5">
          <div className="flex items-center gap-4">
            <Skeleton className="h-11 w-14 rounded-2xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-2.5 w-56" />
            </div>
          </div>
        </div>
      ))}
    </div>

    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6">
          <Skeleton className="h-2.5 w-24" />
          <Skeleton className="mt-4 h-8 w-28" />
          <Skeleton className="mt-3 h-2.5 w-36" />
        </div>
      ))}
    </div>

    <div className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6 sm:p-8">
      <Skeleton className="h-4 w-52" />
      <Skeleton className="mt-6 h-[280px] w-full rounded-2xl" />
    </div>

    <div className="grid gap-5 lg:grid-cols-2">
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6 sm:p-8">
          <Skeleton className="h-4 w-40" />
          <div className="mt-6 space-y-4">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="space-y-2">
                <Skeleton className="h-2.5 w-32" />
                <Skeleton className="h-1.5 w-full" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  </div>
);

const BusinessTile = ({ label, value, hint }) => (
  <div className="rounded-[24px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-5">
    <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
      {label}
    </p>
    <p className="mt-2 break-words text-xl font-black tracking-tight text-[var(--pf-text)] [font-family:var(--pf-font-display)] sm:text-2xl">
      {value}
    </p>
    {hint && (
      <p className="mt-1 text-[11px] text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
        {hint}
      </p>
    )}
  </div>
);

const MiniStat = ({ label, value }) => (
  <div className="rounded-2xl border border-[var(--pf-line)] px-4 py-3">
    <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
      {label}
    </p>
    <p className="mt-1 text-lg font-black text-[var(--pf-text)] [font-family:var(--pf-font-display)]">
      {value}
    </p>
  </div>
);

const ListCard = ({ title, subtitle, items, emptyText, formatLabel, unit }) => {
  const list = Array.isArray(items) ? items : [];
  const maxValue = list.reduce((max, item) => Math.max(max, toNumber(item?.value)), 0);

  return (
    <section className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6 sm:p-8">
      <div className="mb-6">
        <h3 className="text-base font-black uppercase tracking-tighter text-[var(--pf-text)] [font-family:var(--pf-font-display)] sm:text-lg">
          {title}
        </h3>
        {subtitle && (
          <p className="mt-1 text-[11px] text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
            {subtitle}
          </p>
        )}
      </div>

      {list.length > 0 ? (
        <div className="space-y-4">
          {list.map((item, index) => {
            const label = formatLabel ? formatLabel(item.name) : String(item.name || '');
            const value = toNumber(item.value);
            const width = maxValue > 0 ? Math.min(100, (value / maxValue) * 100) : 0;

            return (
              <div key={`${item.name}-${index}`} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span
                    className="min-w-0 truncate text-xs font-bold text-[var(--pf-text)] [font-family:var(--pf-font-body)]"
                    title={label}
                  >
                    {label}
                  </span>
                  <span className="flex-shrink-0 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-red)] [font-family:var(--pf-font-body)]">
                    {formatNumber(value)} {unit}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--pf-line)]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${width}%` }}
                    transition={{ duration: 0.4, delay: index * 0.03 }}
                    className="h-full rounded-full bg-[var(--pf-red)]"
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="py-10 text-center text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
          {emptyText}
        </p>
      )}
    </section>
  );
};

const Dashboard = () => {
  const [periodDays, setPeriodDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [healthAudit, setHealthAudit] = useState(null);
  const [isAuditing, setIsAuditing] = useState(false);

  const isMounted = useRef(true);
  const requestSeq = useRef(0);

  // Couleurs des graphiques lues depuis les tokens du thème courant
  const [chartColors, setChartColors] = useState({
    red: '#871A1A',
    line: 'rgba(252,165,165,0.18)',
    soft: '#cdb4b8',
    ink: '#19050a',
  });

  useEffect(() => {
    const style = getComputedStyle(document.documentElement);
    const v = (name) => style.getPropertyValue(name).trim();
    setChartColors({
      red: v('--pf-red') || '#871A1A',
      line: v('--pf-line') || 'rgba(252,165,165,0.18)',
      soft: v('--pf-text-soft') || '#cdb4b8',
      ink: v('--pf-ink') || '#19050a',
    });
  }, []);

  const fetchStats = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = requestSeq.current + 1;
      requestSeq.current = requestId;

      if (silent) setRefreshing(true);
      else setLoading(true);
      setError('');

      try {
        const res = await adminFetch(`/api/analytics/stats?days=${periodDays}`);
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(payload.message || payload.error || `Erreur ${res.status}`);
        }
        if (!isMounted.current || requestId !== requestSeq.current) return;

        setData(payload);
        const stamp = new Date(payload.generatedAt || Date.now());
        setLastUpdated(Number.isNaN(stamp.getTime()) ? new Date() : stamp);
      } catch (err) {
        if (!isMounted.current || requestId !== requestSeq.current) return;
        setError(err?.message || 'Impossible de charger les statistiques.');
      } finally {
        if (isMounted.current && requestId === requestSeq.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [periodDays]
  );

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
      requestSeq.current += 1;
    };
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const selectPeriod = (days) => {
    if (days === periodDays) return;
    setData(null);
    setError('');
    setPeriodDays(days);
  };

  const handleRefresh = () => {
    if (loading || refreshing) return;
    fetchStats({ silent: true });
  };

  const runAudit = async () => {
    setIsAuditing(true);
    try {
      const { auditSiteHealth } = await import('../../../utils/health');
      const results = await auditSiteHealth();
      if (isMounted.current) setHealthAudit(results);
    } catch (err) {
      if (isMounted.current) {
        setHealthAudit({
          error: {
            score: 0,
            issues: [`Diagnostic impossible : ${err?.message || 'erreur inconnue'}`],
            passed: [],
          },
        });
      }
    } finally {
      if (isMounted.current) setIsAuditing(false);
    }
  };

  const snapshot = data?.snapshot || {};
  const stats = Array.isArray(data?.stats) ? data.stats : [];
  const business = data?.business || {};
  const actions = Array.isArray(data?.actions) ? data.actions : [];
  const daily = Array.isArray(snapshot.daily) ? snapshot.daily : [];
  const pageViews = Array.isArray(snapshot.pageViews) ? snapshot.pageViews : [];
  const topCountries = Array.isArray(snapshot.topCountries) ? snapshot.topCountries : [];
  const topCities = Array.isArray(snapshot.topCities) ? snapshot.topCities : [];
  const referrers = Array.isArray(snapshot.referrers) ? snapshot.referrers : [];
  const devices = Array.isArray(snapshot.devices) ? snapshot.devices : [];
  const browsers = Array.isArray(snapshot.browsers) ? snapshot.browsers : [];
  const operatingSystems = Array.isArray(snapshot.operatingSystems)
    ? snapshot.operatingSystems
    : [];
  const periodVisits = toNumber(snapshot.periodVisits);
  const periodUniqueVisitors = toNumber(snapshot.periodUniqueVisitors);
  const viewsPerVisitor =
    periodUniqueVisitors > 0 ? (periodVisits / periodUniqueVisitors).toFixed(1) : '0';

  const showInitialSkeleton = loading && !data;
  const showInitialError = !loading && !data && Boolean(error);

  return (
    <div className="space-y-8 pb-20 lg:space-y-10" aria-busy={loading || refreshing}>
      {/* Header */}
      <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="text-3xl font-black uppercase tracking-tighter text-[var(--pf-text)] [font-family:var(--pf-font-display)] sm:text-4xl">
            Dashboard
          </h1>
          <p className="mt-1 text-sm font-light text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)] sm:text-base">
            Vue d&apos;ensemble du portfolio, de l&apos;audience et des actions à traiter
          </p>
          {lastUpdated && (
            <p className="mt-2 flex items-center gap-2 text-[11px] text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
              <ClockIcon className="h-3.5 w-3.5 flex-shrink-0" />
              Dernière mise à jour : {formatDateTime(lastUpdated)}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div
            role="group"
            aria-label="Période analysée"
            className="inline-flex rounded-full border border-[var(--pf-line)] bg-[var(--pf-panel)] p-1"
          >
            {PERIODS.map((option) => (
              <button
                key={option.days}
                type="button"
                onClick={() => selectPeriod(option.days)}
                aria-pressed={periodDays === option.days}
                className={`rounded-full px-4 py-2 text-[10px] font-bold uppercase tracking-widest transition-all [font-family:var(--pf-font-body)] ${
                  periodDays === option.days
                    ? 'bg-[var(--pf-red)] text-[var(--pf-on-red)] shadow-lg shadow-[var(--pf-red)]/20'
                    : 'text-[var(--pf-text-soft)] hover:text-[var(--pf-text)]'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={runAudit}
              disabled={isAuditing}
              className="rounded-[28px] border border-[var(--pf-line)] px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-red)] transition-all hover:bg-[var(--pf-red)]/10 disabled:opacity-50 [font-family:var(--pf-font-body)]"
            >
              {isAuditing ? 'Diagnostic en cours...' : 'Diagnostic rapide'}
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading || refreshing}
              className="inline-flex items-center justify-center gap-2 rounded-[28px] bg-[var(--pf-red)] px-5 py-3 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-on-red)] shadow-xl shadow-[var(--pf-red)]/20 transition-all hover:bg-[var(--pf-coral)] hover:text-[var(--pf-ink)] disabled:opacity-60 [font-family:var(--pf-font-body)]"
            >
              <RefreshIcon className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Actualisation...' : 'Rafraîchir'}
            </button>
          </div>
        </div>
      </div>

      {/* Soft error banner when stale data is still displayed */}
      {error && data && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-[24px] border border-[var(--pf-red)]/30 bg-[var(--pf-red)]/5 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <ExclamationCircleIcon className="mt-0.5 h-5 w-5 flex-shrink-0 text-[var(--pf-red)]" />
            <p className="text-xs text-[var(--pf-text)] [font-family:var(--pf-font-body)]">
              Impossible d&apos;actualiser les statistiques : {error}
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="self-start rounded-full border border-[var(--pf-red)]/40 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-red)] transition-colors hover:bg-[var(--pf-red)]/10 [font-family:var(--pf-font-body)] sm:self-auto"
          >
            Réessayer
          </button>
        </div>
      )}

      {/* Health audit results */}
      <AnimatePresence>
        {healthAudit && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)]"
          >
            <div className="p-6 sm:p-8">
              <div className="mb-2 flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-black uppercase tracking-tighter text-[var(--pf-text)] [font-family:var(--pf-font-display)]">
                    Diagnostic rapide de cette page admin
                  </h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                    Contrôle titre, meta description, H1, attributs alt et temps de navigation de la page
                    actuelle. Ce n&apos;est pas un audit Lighthouse des pages publiques.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHealthAudit(null)}
                  aria-label="Fermer le diagnostic"
                  className="rounded-full p-1 text-xl leading-none text-[var(--pf-text-soft)] transition-colors hover:text-[var(--pf-red)]"
                >
                  &times;
                </button>
              </div>

              <div className="mt-6 grid gap-6 md:grid-cols-3">
                {Object.entries(healthAudit).map(([key, audit]) => {
                  const issues = Array.isArray(audit?.issues) ? audit.issues : [];
                  const passed = Array.isArray(audit?.passed) ? audit.passed : [];
                  const score = toNumber(audit?.score);

                  return (
                    <div key={key} className="space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                          {AUDIT_LABELS[key] || key}
                        </span>
                        <span
                          className={`text-xl font-black [font-family:var(--pf-font-display)] ${
                            score > 80
                              ? 'pf-status-good'
                              : score > 50
                                ? 'pf-status-warn'
                                : 'pf-status-bad'
                          }`}
                        >
                          {score}%
                        </span>
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--pf-line)]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                          className={`h-full ${
                            score > 80
                              ? 'pf-status-good-bg'
                              : score > 50
                                ? 'pf-status-warn-bg'
                                : 'pf-status-bad-bg'
                          }`}
                        />
                      </div>
                      <div className="space-y-2">
                        {issues.length > 0 ? (
                          issues.map((issue, idx) => (
                            <p
                              key={idx}
                              className="flex items-start gap-2 rounded-lg pf-status-bad-soft px-3 py-1.5 text-[10px] [font-family:var(--pf-font-body)]"
                            >
                              <span aria-hidden="true">⚠</span>
                              <span>{issue}</span>
                            </p>
                          ))
                        ) : (
                          <p className="flex items-center rounded-lg pf-status-good-soft px-3 py-1.5 text-[10px] [font-family:var(--pf-font-body)]">
                            <span className="mr-2" aria-hidden="true">
                              ✔
                            </span>
                            Aucun problème détecté
                          </p>
                        )}
                        {passed.length > 0 && (
                          <div className="mt-2 space-y-1 border-t pf-status-good-border pt-2">
                            {passed.map((pass, idx) => (
                              <p
                                key={idx}
                                className="flex items-start gap-2 rounded-lg pf-status-good-soft px-3 py-1 text-[10px] [font-family:var(--pf-font-body)]"
                              >
                                <span aria-hidden="true">✓</span>
                                <span>{pass}</span>
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {showInitialSkeleton && <DashboardSkeleton />}

      {showInitialError && (
        <div className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-10 text-center">
          <ExclamationCircleIcon className="mx-auto h-10 w-10 text-[var(--pf-red)]" />
          <h2 className="mt-4 text-xl font-black uppercase tracking-tighter text-[var(--pf-text)] [font-family:var(--pf-font-display)]">
            Statistiques indisponibles
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
            {error}
          </p>
          <button
            type="button"
            onClick={() => fetchStats()}
            className="mt-6 rounded-[28px] bg-[var(--pf-red)] px-6 py-3 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-on-red)] shadow-xl shadow-[var(--pf-red)]/20 transition-all hover:bg-[var(--pf-coral)] hover:text-[var(--pf-ink)] [font-family:var(--pf-font-body)]"
          >
            Réessayer
          </button>
        </div>
      )}

      {data && !showInitialSkeleton && !showInitialError && (
        <>
          {data.analyticsTruncated && (
            <div className="flex items-start gap-3 rounded-[24px] border border-[var(--pf-line)] bg-[var(--pf-panel)] px-5 py-4 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
              <ExclamationCircleIcon className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--pf-red)]" />
              <p>
                Les statistiques détaillées sont limitées aux 50 000 dernières visites. Exécutez{' '}
                <code className="rounded bg-[var(--pf-line)] px-1 py-0.5 text-[var(--pf-text)]">
                  supabase/dashboard_analytics.sql
                </code>{' '}
                dans Supabase pour des agrégats illimités.
              </p>
            </div>
          )}

          {/* Action center */}
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-black uppercase tracking-tighter text-[var(--pf-text)] [font-family:var(--pf-font-display)]">
                À traiter
              </h2>
              <p className="mt-1 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                Priorités opérationnelles : commandes, avis, RGPD et sécurité
              </p>
            </div>

            {actions.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2">
                {actions.map((action, index) => (
                  <motion.div
                    key={action.key || index}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Link
                      to={action.href || '/admin/dashboard'}
                      className="group flex h-full items-center gap-4 rounded-[24px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-5 transition-all hover:border-[var(--pf-red)]/40 hover:shadow-lg hover:shadow-[var(--pf-red)]/5"
                    >
                      <span
                        className={`flex h-11 min-w-[2.75rem] flex-shrink-0 items-center justify-center rounded-2xl px-2 text-sm font-black [font-family:var(--pf-font-display)] ${
                          action.tone === 'bad'
                            ? 'bg-red-500/10 text-[#b91c1c]'
                            : 'bg-amber-500/10 text-[#b45309]'
                        }`}
                      >
                        {toNumber(action.count) > 99 ? '99+' : toNumber(action.count)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[var(--pf-text)] [font-family:var(--pf-font-body)]">
                          {action.label}
                        </p>
                        {action.hint && (
                          <p className="mt-0.5 truncate text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                            {action.hint}
                          </p>
                        )}
                      </div>
                      <ArrowRightIcon className="h-4 w-4 flex-shrink-0 text-[var(--pf-text-soft)] transition-transform group-hover:translate-x-1 group-hover:text-[var(--pf-red)]" />
                    </Link>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-[24px] border border-[var(--pf-line)] bg-[var(--pf-panel)] px-5 py-4">
                <CheckCircleIcon className="h-5 w-5 flex-shrink-0 pf-status-good" />
                <p className="text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)] sm:text-sm">
                  Aucune action en attente : commandes, avis et demandes RGPD sont à jour.
                </p>
              </div>
            )}
          </section>

          {/* Quick stats */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat, index) => (
              <motion.div
                key={stat.key || stat.label || index}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6"
              >
                <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                  {stat.label}
                </p>
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <span className="text-3xl font-black tracking-tight text-[var(--pf-text)] [font-family:var(--pf-font-display)]">
                    {stat.value}
                  </span>
                  {stat.change && (
                    <span
                      className={`text-xs font-bold [font-family:var(--pf-font-body)] ${
                        TONE_TEXT[stat.tone] || TONE_TEXT.neutral
                      }`}
                    >
                      {stat.change}
                    </span>
                  )}
                </div>
                {stat.hint && (
                  <p className="mt-1.5 text-[11px] text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                    {stat.hint}
                  </p>
                )}
              </motion.div>
            ))}
          </div>

          {/* Business summary */}
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-black uppercase tracking-tighter text-[var(--pf-text)] [font-family:var(--pf-font-display)]">
                Activité boutique & conformité
              </h2>
              <p className="mt-1 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                Revenus, conversion et indicateurs de suivi sur les {periodDays} derniers jours
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <BusinessTile
                label="Chiffre d'affaires"
                value={formatAmounts(business.revenuePeriodByCurrency)}
                hint={`Période de ${periodDays} jours`}
              />
              <BusinessTile
                label="Commandes payées"
                value={formatNumber(business.paidOrdersPeriod)}
                hint={`${formatNumber(business.paidOrdersTotal)} au total`}
              />
              <BusinessTile
                label="Panier moyen"
                value={formatAmounts(business.averageOrderByCurrency)}
                hint="Commandes payées sur la période"
              />
              <BusinessTile
                label="Taux de conversion"
                value={formatPercent(business.conversionRate)}
                hint="Commandes payées / visites"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <MiniStat label="Liste d'attente" value={formatNumber(business.waitlistCount)} />
              <MiniStat label="Newsletter confirmée" value={formatNumber(business.newsletterConfirmed)} />
              <MiniStat label="Livraisons à faire" value={formatNumber(business.pendingDelivery)} />
              <MiniStat label="RGPD en attente" value={formatNumber(business.pendingPrivacyRequests)} />
            </div>
          </section>

          {/* Visit trend */}
          <section className="rounded-[28px] border border-[var(--pf-line)] bg-[var(--pf-panel)] p-6 sm:p-8 lg:p-10">
            <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="text-base font-black uppercase tracking-tighter text-[var(--pf-text)] [font-family:var(--pf-font-display)] sm:text-lg">
                  Fréquentation sur {periodDays} jours
                </h3>
                <p className="mt-1 text-[11px] text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                  {formatNumber(periodVisits)} visites · {formatNumber(periodUniqueVisitors)} visiteurs
                  uniques · {viewsPerVisitor} pages / visiteur
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[var(--pf-red)]" aria-hidden="true" />
                  Visites
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[var(--pf-text-soft)]" aria-hidden="true" />
                  Visiteurs uniques
                </span>
              </div>
            </div>

            {daily.length > 0 ? (
              <div className="h-[280px] w-full sm:h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={daily} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="dashboardVisits" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={chartColors.red} stopOpacity={0.3} />
                        <stop offset="95%" stopColor={chartColors.red} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartColors.line} />
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      minTickGap={24}
                      interval="preserveStartEnd"
                      tick={{ fontSize: 10, fill: chartColors.soft }}
                    />
                    <YAxis hide allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: chartColors.ink,
                        border: 'none',
                        borderRadius: '12px',
                        color: chartColors.soft,
                        fontSize: '12px',
                      }}
                      labelStyle={{ color: chartColors.soft, marginBottom: '4px' }}
                      labelFormatter={formatDateTick}
                      formatter={(value, name) => [formatNumber(value), name]}
                    />
                    <Area
                      type="monotone"
                      dataKey="visits"
                      name="Visites"
                      stroke={chartColors.red}
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#dashboardVisits)"
                    />
                    <Area
                      type="monotone"
                      dataKey="uniqueVisitors"
                      name="Visiteurs uniques"
                      stroke={chartColors.soft}
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      fill="transparent"
                      fillOpacity={0}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="py-16 text-center text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                Aucune donnée de fréquentation sur cette période.
              </p>
            )}
          </section>

          {/* Audience details */}
          <div className="grid gap-5 lg:grid-cols-2">
            <ListCard
              title="Pages les plus vues"
              subtitle={`Classement par nombre de vues sur ${periodDays} jours`}
              items={pageViews}
              formatLabel={formatPageLabel}
              unit="vues"
              emptyText="Aucune page vue sur cette période."
            />
            <ListCard
              title="Pays des visiteurs"
              subtitle="D'où viennent les visiteurs du site"
              items={topCountries}
              unit="visites"
              emptyText="Localisation indisponible pour le moment."
            />
            <ListCard
              title="Villes des visiteurs"
              subtitle="Villes les plus représentées sur la période"
              items={topCities}
              unit="visites"
              emptyText="Aucune ville détectée pour le moment."
            />
            <ListCard
              title="Sources de trafic"
              subtitle="Sites référents ayant amené des visiteurs"
              items={referrers}
              unit="visites"
              emptyText="Trafic direct ou non référencé."
            />
          </div>

          {/* Devices & browsers */}
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-black uppercase tracking-tighter text-[var(--pf-text)] [font-family:var(--pf-font-display)]">
                Appareils & navigateurs
              </h2>
              <p className="mt-1 text-xs text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
                Répartition déduite de l&apos;agent utilisateur, sans collecte supplémentaire
              </p>
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              <ListCard
                title="Appareils"
                subtitle="Type d'appareil utilisé"
                items={devices}
                unit="visites"
                emptyText="Aucun appareil identifié sur cette période."
              />
              <ListCard
                title="Navigateurs"
                subtitle="Navigateurs les plus utilisés"
                items={browsers}
                unit="visites"
                emptyText="Aucun navigateur identifié sur cette période."
              />
              <ListCard
                title="Systèmes d'exploitation"
                subtitle="Systèmes les plus représentés"
                items={operatingSystems}
                unit="visites"
                emptyText="Aucun système identifié sur cette période."
              />
            </div>
          </section>
        </>
      )}
    </div>
  );
};

export default Dashboard;
