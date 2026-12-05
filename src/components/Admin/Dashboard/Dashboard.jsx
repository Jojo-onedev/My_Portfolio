import React, { useState, useEffect, useRef } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import { useDarkMode } from '../../../context/DarkModeContext';
import { adminFetch } from '../../../lib/api';

const Dashboard = () => {
  const [visitData, setVisitData] = useState([]);
  const [pageViews, setPageViews] = useState([]);
  const [stats, setStats] = useState([
    { label: 'Visites Totales', value: '0', change: '0%' },
    { label: 'Visiteurs Uniques', value: '0', change: '0%' },
    { label: 'Projets Actifs', value: '0', change: 'Live' },
    { label: 'Uptime', value: '99.9%', change: 'Stable' },
  ]);
  const [topCountries, setTopCountries] = useState([]);
  const [referrers, setReferrers] = useState([]);
  const [healthAudit, setHealthAudit] = useState(null);
  const [isAuditing, setIsAuditing] = useState(false);
  const isMounted = useRef(true);
  const { theme } = useDarkMode();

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
  }, [theme]);

  const fetchStats = async () => {
    try {
      const res = await adminFetch('/api/analytics/stats');
      if (!res.ok) throw new Error('Failed to fetch stats');
      const data = await res.json();

      if (isMounted.current) {
        setStats(data.stats);
        setVisitData(data.visitData);
        setPageViews(data.pageViews);
        setTopCountries(data.topCountries);
        setReferrers(data.referrers);
      }
    } catch (err) {
      console.error('Error fetching dashboard stats:', err);
    }
  };

  const runAudit = async () => {
    setIsAuditing(true);
    const { auditSiteHealth } = await import('../../../utils/health');
    await new Promise((r) => setTimeout(r, 1500));
    const results = await auditSiteHealth();
    setHealthAudit(results);
    setIsAuditing(false);
  };

  useEffect(() => {
    isMounted.current = true;
    fetchStats();
    return () => {
      isMounted.current = false;
    };
  }, []);

  return (
    <div className="space-y-12 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-4xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] uppercase">Statistiques</h1>
          <p className="text-[var(--pf-text-soft)] font-light mt-1 [font-family:var(--pf-font-body)]">Vue d'ensemble des performances de votre portfolio</p>
        </div>
        <div className="flex space-x-4">
          <button
            onClick={runAudit}
            disabled={isAuditing}
            className="px-6 py-3 rounded-[28px] border border-[var(--pf-line)] text-[var(--pf-red)] [font-family:var(--pf-font-body)] text-[10px] font-bold uppercase tracking-widest hover:bg-[var(--pf-red)]/10 transition-all disabled:opacity-50"
          >
            {isAuditing ? 'Vérification en cours...' : 'Vérifications de Base'}
          </button>
          <button
            onClick={fetchStats}
            className="px-6 py-3 bg-[var(--pf-red)] text-[var(--pf-on-red)] rounded-[28px] [font-family:var(--pf-font-body)] text-[10px] font-bold uppercase tracking-widest shadow-xl shadow-[var(--pf-red)]/20 hover:bg-[var(--pf-coral)] hover:text-[var(--pf-ink)] transition-all"
          >
            Rafraîchir
          </button>
        </div>
      </div>

      {/* Health Audit Results */}
      <AnimatePresence>
        {healthAudit && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="border border-[var(--pf-line)] bg-[var(--pf-panel)] rounded-[28px] p-10 overflow-hidden"
          >
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] uppercase">Diagnostic de Santé SEO & Performance</h3>
              <button onClick={() => setHealthAudit(null)} className="text-[var(--pf-text-soft)] hover:text-[var(--pf-red)]">&times;</button>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {Object.entries(healthAudit).map(([key, data], i) => (
                <div key={i} className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold [font-family:var(--pf-font-body)] uppercase tracking-widest text-[var(--pf-text-soft)]">{key}</span>
                    <span
                      className={`text-xl font-black [font-family:var(--pf-font-display)] ${
                        data.score > 80 ? 'pf-status-good' : data.score > 50 ? 'pf-status-warn' : 'pf-status-bad'
                      }`}
                    >
                      {data.score}%
                    </span>
                  </div>
                  <div className="h-1 w-full bg-[var(--pf-line)] rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${data.score}%` }}
                      className={`h-full ${
                        data.score > 80 ? 'pf-status-good-bg' : data.score > 50 ? 'pf-status-warn-bg' : 'pf-status-bad-bg'
                      }`}
                    />
                  </div>
                  <div className="space-y-2">
                    {data.issues.length > 0 ? (
                      data.issues.map((issue, idx) => (
                        <p key={idx} className="text-[10px] pf-status-bad-soft px-3 py-1.5 rounded-lg flex items-center [font-family:var(--pf-font-body)]">
                          <span className="mr-2">⚠</span> {issue}
                        </p>
                      ))
                    ) : (
                      <p className="text-[10px] pf-status-good-soft px-3 py-1.5 rounded-lg flex items-center [font-family:var(--pf-font-body)]">
                        <span className="mr-2">✔</span> Aucun problème détecté
                      </p>
                    )}
                    {data.passed && data.passed.length > 0 && (
                      <div className="space-y-1 mt-2 pt-2 border-t pf-status-good-border">
                        {data.passed.map((pass, idx) => (
                          <p key={idx} className="text-[10px] pf-status-good-soft px-3 py-1 rounded-lg flex items-center [font-family:var(--pf-font-body)]">
                            <span className="mr-2">✓</span> {pass}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        {stats.map((stat, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="border border-[var(--pf-line)] bg-[var(--pf-panel)] rounded-[28px] p-8"
          >
            <p className="text-[10px] text-[var(--pf-text-soft)] uppercase tracking-widest font-bold mb-2 [font-family:var(--pf-font-body)]">{stat.label}</p>
            <div className="flex items-end justify-between">
              <span className="text-3xl font-black [font-family:var(--pf-font-display)] text-[var(--pf-text)]">{stat.value}</span>
              <span className={`text-xs font-bold [font-family:var(--pf-font-body)] ${stat.change.startsWith('+') ? 'pf-status-good' : 'pf-status-bad'}`}>
                {stat.change}
              </span>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Main Charts */}
      <div className="grid lg:grid-cols-2 gap-12">
        {/* Visit Chart */}
        <div className="border border-[var(--pf-line)] bg-[var(--pf-panel)] rounded-[28px] p-10">
          <h3 className="text-lg font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] mb-8 uppercase">Volume de Visites (Hebdomadaire)</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={visitData}>
                <defs>
                  <linearGradient id="colorVisits" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartColors.red} stopOpacity={0.3} />
                    <stop offset="95%" stopColor={chartColors.red} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartColors.line} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: chartColors.soft }} />
                <YAxis hide />
                <Tooltip
                  contentStyle={{ backgroundColor: chartColors.ink, border: 'none', borderRadius: '12px', color: chartColors.soft }}
                  itemStyle={{ color: chartColors.red }}
                />
                <Area type="monotone" dataKey="visits" stroke={chartColors.red} strokeWidth={4} fillOpacity={1} fill="url(#colorVisits)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Geolocation Section */}
        <div className="border border-[var(--pf-line)] bg-[var(--pf-panel)] rounded-[28px] p-10">
          <h3 className="text-lg font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] mb-8 uppercase">Provenance des Visiteurs</h3>
          <div className="space-y-6">
            {topCountries.length > 0 ? (
              topCountries.map((c, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex justify-between text-xs font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]">
                    <span className="text-[var(--pf-text)]">{c.name}</span>
                    <span className="text-[var(--pf-red)]">{c.value} visites</span>
                  </div>
                  <div className="h-1.5 w-full bg-[var(--pf-line)] rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, (c.value / (parseInt(stats[0].value.replace(/\D/g, '')) || 1)) * 100)}%` }}
                      className="h-full bg-[var(--pf-red)]"
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="text-center text-[var(--pf-text-soft)] py-12 text-xs uppercase tracking-widest font-bold [font-family:var(--pf-font-body)]">
                En attente de données...
              </p>
            )}
          </div>
        </div>

        {/* Page Views Chart */}
        <div className="border border-[var(--pf-line)] bg-[var(--pf-panel)] rounded-[28px] p-10">
          <h3 className="text-lg font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] mb-8 uppercase">Pages les plus vues</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pageViews.length > 0 ? pageViews : [{ name: 'Vide', value: 0 }]}>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: chartColors.soft }} />
                <Bar dataKey="value" radius={[10, 10, 0, 0]}>
                  {pageViews.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={index === 0 ? chartColors.red : chartColors.soft} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Referrers Section */}
        <div className="border border-[var(--pf-line)] bg-[var(--pf-panel)] rounded-[28px] p-10">
          <h3 className="text-lg font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-text)] mb-8 uppercase">Top Référents</h3>
          <div className="space-y-6">
            {referrers.length > 0 ? (
              referrers.map((c, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex justify-between text-xs font-bold uppercase tracking-widest [font-family:var(--pf-font-body)]">
                    <span className="text-[var(--pf-text)]">{c.name}</span>
                    <span className="text-[var(--pf-red)]">{c.value} clics</span>
                  </div>
                  <div className="h-1.5 w-full bg-[var(--pf-line)] rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, (c.value / (parseInt(stats[0].value.replace(/\D/g, '')) || 1)) * 100)}%` }}
                      className="h-full bg-[var(--pf-red)]"
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="text-center text-[var(--pf-text-soft)] py-12 text-xs uppercase tracking-widest font-bold [font-family:var(--pf-font-body)]">
                Trafic direct uniquement
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
