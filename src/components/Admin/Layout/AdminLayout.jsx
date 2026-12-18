import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../../../context/AdminAuthContext';
import { adminFetch } from '../../../lib/api';
import {
  ChartBarIcon,
  BriefcaseIcon,
  ChatAlt2Icon,
  CogIcon,
  LogoutIcon,
  HomeIcon,
  BeakerIcon,
  UserIcon,
  AcademicCapIcon,
  MailIcon,
  ShieldCheckIcon,
  MenuIcon,
  XIcon,
} from '@heroicons/react/outline';

const AdminLayout = () => {
  const { logout, mfaEnabled } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [badges, setBadges] = useState({ shop: 0, security: 0 });

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const res = await adminFetch('/api/analytics/stats?badges=1');
        if (!res.ok) return;
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        setBadges({
          shop: Number(data?.badges?.shop) || 0,
          security: Number(data?.badges?.security) || 0,
        });
      } catch {
        // Les badges sont indicatifs : une erreur réseau ne doit pas gêner l'admin.
      }
    })();

    return () => {
      active = false;
    };
  }, [location.pathname]);

  const menuItems = [
    { icon: <ChartBarIcon className="w-5 h-5 flex-shrink-0" />, text: 'Dashboard', path: '/admin/dashboard' },
    { icon: <BriefcaseIcon className="w-5 h-5 flex-shrink-0" />, text: 'Projets', path: '/admin/projects' },
    { icon: <BeakerIcon className="w-5 h-5 flex-shrink-0" />, text: 'Compétences', path: '/admin/skills' },
    { icon: <ChatAlt2Icon className="w-5 h-5 flex-shrink-0" />, text: 'Témoignages', path: '/admin/testimonials' },
    { icon: <CogIcon className="w-5 h-5 flex-shrink-0" />, text: 'Paramètres', path: '/admin/settings' },
    { icon: <UserIcon className="w-5 h-5 flex-shrink-0" />, text: 'À Propos', path: '/admin/about' },
    { icon: <AcademicCapIcon className="w-5 h-5 flex-shrink-0" />, text: 'Boutique', path: '/admin/shop' },
    { icon: <MailIcon className="w-5 h-5 flex-shrink-0" />, text: 'Newsletter', path: '/admin/newsletter' },
    { icon: <ShieldCheckIcon className="w-5 h-5 flex-shrink-0" />, text: 'Sécurité', path: '/admin/security' },
  ];

  const badgeFor = (path) => {
    if (path === '/admin/shop') return badges.shop;
    if (path === '/admin/security') return badges.security;
    return 0;
  };

  return (
    <div className="flex min-h-screen overflow-hidden bg-[var(--pf-ink)] font-sans text-[var(--pf-text)] transition-colors duration-500 selection:bg-[var(--pf-red)] selection:text-[var(--pf-on-red)]">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Fermer le menu"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 cursor-default bg-black/50 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        id="admin-sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex h-screen w-72 max-w-[85vw] flex-col border-r border-[var(--pf-line)] bg-[var(--pf-panel)] p-6 transition-transform duration-300 lg:static lg:z-auto lg:w-72 lg:translate-x-0 xl:w-80 xl:p-8 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="mb-8 flex items-start justify-between gap-3 lg:mb-12">
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tighter text-[var(--pf-red)] [font-family:var(--pf-font-display)]">
              J.ADMIN
            </h2>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
              Console de Contrôle
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Fermer le menu"
            className="rounded-2xl border border-[var(--pf-line)] p-2 text-[var(--pf-text-soft)] transition-colors hover:text-[var(--pf-text)] lg:hidden"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-grow space-y-2 overflow-y-auto pr-1">
          {menuItems.map((item) => {
            const count = badgeFor(item.path);
            return (
              <NavLink
                key={item.text}
                to={item.path}
                className={({ isActive }) =>
                  `flex items-center space-x-3 rounded-[28px] px-5 py-3.5 text-sm font-bold uppercase tracking-widest transition-all duration-300 [font-family:var(--pf-font-body)] xl:space-x-4 xl:px-6 xl:py-4 ${
                    isActive
                      ? 'bg-[var(--pf-red)] text-[var(--pf-on-red)] shadow-xl shadow-[var(--pf-red)]/20'
                      : 'text-[var(--pf-text-soft)] hover:bg-[var(--pf-line)] hover:text-[var(--pf-text)]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {item.icon}
                    <span className="truncate">{item.text}</span>
                    {count > 0 && (
                      <span
                        aria-label={`${count} élément${count > 1 ? 's' : ''} à traiter`}
                        className={`ml-auto min-w-[1.5rem] flex-shrink-0 rounded-full px-2 py-0.5 text-center text-[10px] font-black ${
                          isActive
                            ? 'bg-[var(--pf-on-red)] text-[var(--pf-red)]'
                            : 'bg-[var(--pf-red)] text-[var(--pf-on-red)]'
                        }`}
                      >
                        {count > 99 ? '99+' : count}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="mt-auto space-y-3 border-t border-[var(--pf-line)] pt-6 xl:space-y-4 xl:pt-8">
          <NavLink
            to="/"
            className="flex items-center space-x-3 rounded-[28px] px-5 py-3.5 text-sm font-bold uppercase tracking-widest text-[var(--pf-text-soft)] hover:text-[var(--pf-text)] [font-family:var(--pf-font-body)] xl:space-x-4 xl:px-6 xl:py-4"
          >
            <HomeIcon className="w-5 h-5 flex-shrink-0" />
            <span>Site Public</span>
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center space-x-3 rounded-[28px] px-5 py-3.5 text-sm font-bold uppercase tracking-widest text-[var(--pf-red)] transition-all hover:bg-[var(--pf-line)] [font-family:var(--pf-font-body)] xl:space-x-4 xl:px-6 xl:py-4"
          >
            <LogoutIcon className="w-5 h-5 flex-shrink-0" />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex items-center gap-3 border-b border-[var(--pf-line)] bg-[var(--pf-panel)] px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Ouvrir le menu"
            aria-controls="admin-sidebar"
            aria-expanded={sidebarOpen}
            className="rounded-2xl border border-[var(--pf-line)] p-2 text-[var(--pf-text)] transition-colors hover:bg-[var(--pf-line)]"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <p className="truncate text-sm font-black uppercase tracking-tighter text-[var(--pf-red)] [font-family:var(--pf-font-display)]">
              J.ADMIN
            </p>
            <p className="truncate text-[9px] font-bold uppercase tracking-widest text-[var(--pf-text-soft)] [font-family:var(--pf-font-body)]">
              Console de contrôle
            </p>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-5 sm:p-8 lg:p-10 xl:p-12">
          <div className="mx-auto max-w-6xl">
            {mfaEnabled === false && (
              <NavLink
                to="/admin/security"
                className="mb-6 flex items-center gap-3 rounded-2xl border border-[var(--pf-red)]/40 bg-[var(--pf-red)]/10 px-5 py-4 text-[10px] font-bold uppercase tracking-widest text-[var(--pf-red)] transition-colors hover:bg-[var(--pf-red)]/20 [font-family:var(--pf-font-body)]"
              >
                <ShieldCheckIcon className="h-4 w-4 flex-shrink-0" />
                Double authentification désactivée — cliquez pour sécuriser votre compte
              </NavLink>
            )}
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
