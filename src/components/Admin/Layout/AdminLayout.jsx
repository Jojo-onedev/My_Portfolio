import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../../../context/AdminAuthContext';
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
  ShieldCheckIcon,
} from '@heroicons/react/outline';

const AdminLayout = () => {
  const { logout, mfaEnabled } = useAdminAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  const menuItems = [
    { icon: <ChartBarIcon className="w-5 h-5" />, text: 'Dashboard', path: '/admin/dashboard' },
    { icon: <BriefcaseIcon className="w-5 h-5" />, text: 'Projets', path: '/admin/projects' },
    { icon: <BeakerIcon className="w-5 h-5" />, text: 'Compétences', path: '/admin/skills' },
    { icon: <ChatAlt2Icon className="w-5 h-5" />, text: 'Témoignages', path: '/admin/testimonials' },
    { icon: <CogIcon className="w-5 h-5" />, text: 'Paramètres', path: '/admin/settings' },
    { icon: <UserIcon className="w-5 h-5" />, text: 'À Propos', path: '/admin/about' },
    { icon: <AcademicCapIcon className="w-5 h-5" />, text: 'Boutique', path: '/admin/shop' },
    { icon: <ShieldCheckIcon className="w-5 h-5" />, text: 'Sécurité', path: '/admin/security' },
  ];

  return (
    <div className="min-h-screen bg-[var(--pf-ink)] text-[var(--pf-text)] flex transition-colors duration-500 overflow-hidden font-sans selection:bg-[var(--pf-red)] selection:text-[var(--pf-on-red)]">
      {/* Sidebar */}
      <aside className="w-80 h-screen sticky top-0 bg-[var(--pf-panel)] border-r border-[var(--pf-line)] p-8 flex flex-col z-20">
        <div className="mb-12">
          <h2 className="text-2xl font-black [font-family:var(--pf-font-display)] tracking-tighter text-[var(--pf-red)] uppercase">J.ADMIN</h2>
          <p className="text-[10px] text-[var(--pf-text-soft)] uppercase tracking-widest font-bold mt-1 [font-family:var(--pf-font-body)]">Console de Contrôle</p>
        </div>

        <nav className="flex-grow space-y-2">
          {menuItems.map((item) => (
            <NavLink
              key={item.text}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center space-x-4 px-6 py-4 rounded-[28px] transition-all duration-300 font-bold text-sm uppercase tracking-widest [font-family:var(--pf-font-body)] ${isActive
                  ? 'bg-[var(--pf-red)] text-[var(--pf-on-red)] shadow-xl shadow-[var(--pf-red)]/20 scale-105'
                  : 'text-[var(--pf-text-soft)] hover:text-[var(--pf-text)] hover:bg-[var(--pf-line)]'
                }`
              }
            >
              {item.icon}
              <span>{item.text}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto space-y-4 pt-8 border-t border-[var(--pf-line)]">
          <NavLink
            to="/"
            className="flex items-center space-x-4 px-6 py-4 text-[var(--pf-text-soft)] hover:text-[var(--pf-text)] font-bold text-sm uppercase tracking-widest [font-family:var(--pf-font-body)]"
          >
            <HomeIcon className="w-5 h-5" />
            <span>Site Public</span>
          </NavLink>
          <button
            onClick={handleLogout}
            className="w-full flex items-center space-x-4 px-6 py-4 text-[var(--pf-red)] hover:bg-[var(--pf-line)] rounded-[28px] transition-all font-bold text-sm uppercase tracking-widest [font-family:var(--pf-font-body)]"
          >
            <LogoutIcon className="w-5 h-5" />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-grow h-screen overflow-y-auto p-12">
        <div className="max-w-6xl mx-auto">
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
  );
};

export default AdminLayout;
