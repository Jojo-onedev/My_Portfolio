import React, { Suspense, useEffect, useState } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { DarkModeProvider } from './context/DarkModeContext';
import { I18nextProvider } from 'react-i18next';
import Header from './components/Header/Header';
import Hero from './components/Hero/Hero';
import About from './components/About/About';
import AboutPage from './components/About/AboutPage';
import Projects from './components/Projects/Projects';
import Skills from './components/Skills/Skills';
import Contact from './components/Contact/Contact';
import Footer from './components/Footer/Footer';
import Loader from './components/Loader/Loader';
import Testimonials from './components/Testimonials/Testimonials';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import GoogleAnalytics from './components/Analytics/GoogleAnalytics';

const News = React.lazy(() => import('./components/News/News'));
const NotFound = React.lazy(() => import('./components/NotFound/NotFound'));
const AdminLogin = React.lazy(() => import('./components/Admin/Login/AdminLogin'));
const AdminLayout = React.lazy(() => import('./components/Admin/Layout/AdminLayout'));
const ProtectedRoute = React.lazy(() => import('./components/Admin/ProtectedRoute'));
const Dashboard = React.lazy(() => import('./components/Admin/Dashboard/Dashboard'));
const ProjectManager = React.lazy(() => import('./components/Admin/CRUD/ProjectManager'));
const TestimonialManager = React.lazy(() => import('./components/Admin/CRUD/TestimonialManager'));
const SettingsManager = React.lazy(() => import('./components/Admin/CRUD/SettingsManager'));
const SkillManager = React.lazy(() => import('./components/Admin/CRUD/SkillManager'));
const AboutManager = React.lazy(() => import('./components/Admin/CRUD/AboutManager'));

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

import { logVisit } from './utils/analytics';

function App() {
  const [isReady, setIsReady] = useState(false);
  const [settings, setSettings] = useState({});
  const [settingsLoading, setSettingsLoading] = useState(true);
  const location = useLocation();
  const { t } = useTranslation();

  useEffect(() => {
    const timer = setTimeout(() => setIsReady(true), 400);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await fetch('/api/settings');
        if (!res.ok) throw new Error('Failed to load settings');
        const data = await res.json();
        setSettings(data.settings || {});
      } catch {
        // Silent fallback: tous les toggles restent à true (afficher tout)
      } finally {
        setSettingsLoading(false);
      }
    };
    loadSettings();
  }, []);

  useEffect(() => {
    if (!isReady) return;
    logVisit(location.pathname);

    const gaId = import.meta.env.VITE_GA_MEASUREMENT_ID;
    if (gaId && !window.gtag) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`;
      document.head.appendChild(script);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function() { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', gaId);
    }

    if (window.gtag) {
      window.gtag('event', 'page_view', { page_path: location.pathname });
    }
  }, [location.pathname, isReady]);

  if (!isReady) {
    return (
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center"
        style={{ background: 'var(--pf-ink)' }}
      >
        <div className="w-3 h-3 rounded-full animate-pulse" style={{ background: 'var(--pf-red)' }} />
      </div>
    );
  }

  return (
    <div className="portfolio-app">
      <Helmet>
        <title>{t('seo.title')}</title>
        <meta name="description" content={t('seo.description')} />
      </Helmet>
      <ScrollToTop />
      <Suspense fallback={<Loader />}>
        <Routes>
          <Route path="/" element={
            <>
              <Header />
              {settingsLoading || settings.show_hero !== false ? <Hero /> : null}
              {settingsLoading || settings.show_about !== false ? <About /> : null}
              {settingsLoading || settings.show_skills !== false ? <Skills /> : null}
              {settingsLoading || settings.show_projects !== false ? <Projects /> : null}
              {settingsLoading || settings.show_testimonials !== false ? <Testimonials /> : null}
              {settingsLoading || settings.show_contact !== false ? <Contact /> : null}
              <Footer />
            </>
          } />
          <Route path="/news" element={<><Header /><News /><Footer /></>} />
          <Route path="/projects" element={<><Header /><Projects archive /><Footer /></>} />
          <Route path="/about" element={<><Header /><AboutPage /><Footer /></>} />

          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<ProtectedRoute />}>
            <Route element={<AdminLayout />}>
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="projects" element={<ProjectManager />} />
              <Route path="testimonials" element={<TestimonialManager />} />
              <Route path="skills" element={<SkillManager />} />
              <Route path="settings" element={<SettingsManager />} />
              <Route path="about" element={<AboutManager />} />
              <Route index element={<Navigate to="dashboard" replace />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      <Analytics />
      <SpeedInsights />
      <GoogleAnalytics />
    </div>
  );
}

export default App;
