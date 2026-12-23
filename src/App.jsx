import React, { Suspense, useEffect, useState } from 'react';
import { Routes, Route, Navigate, Outlet, useLocation, useParams } from 'react-router-dom';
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
import { useTranslation } from 'react-i18next';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import GoogleAnalytics from './components/Analytics/GoogleAnalytics';
import ConsentBanner from './components/Consent/ConsentBanner';
import CartDrawer from './components/Shop/CartDrawer';
import SEO from './components/SEO/SEO';
import { getPreferredLang, isSupportedLang, localizePath } from './utils/i18nRouting';
import { getAnalyticsConsent, subscribeConsent } from './utils/consent';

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
const ShopManager = React.lazy(() => import('./components/Admin/CRUD/ShopManager'));
const NewsletterManager = React.lazy(() => import('./components/Admin/CRUD/NewsletterManager'));
const SecurityManager = React.lazy(() => import('./components/Admin/Security/SecurityManager'));
const SearchPage = React.lazy(() => import('./components/Search/SearchPage'));
const ShopPage = React.lazy(() => import('./components/Shop/ShopPage'));
const ProductPage = React.lazy(() => import('./components/Shop/ProductPage'));
const CheckoutSuccess = React.lazy(() => import('./components/Shop/CheckoutSuccess'));
const LegalPage = React.lazy(() => import('./components/Legal/LegalPage'));
const ServicesPage = React.lazy(() => import('./components/Services/ServicesPage'));
const ServicePage = React.lazy(() => import('./components/Services/ServicePage'));
const PricingPage = React.lazy(() => import('./components/Pricing/PricingPage'));
const ProjectCaseStudy = React.lazy(() => import('./components/Projects/ProjectCaseStudy'));
const EstimatorPage = React.lazy(() => import('./components/Estimator/EstimatorPage'));
const CartPage = React.lazy(() => import('./components/Shop/CartPage'));

const LegacyPathRedirect = ({ base }) => {
  const { slug } = useParams();
  const target = slug ? `${base}/${slug}` : base;
  return <Navigate to={localizePath(target, getPreferredLang())} replace />;
};

const ScrollToTop = () => {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
};

const LanguageLayout = () => {
  const { lang } = useParams();
  const { i18n } = useTranslation();

  useEffect(() => {
    if (!isSupportedLang(lang)) return;
    if (!i18n.language?.startsWith(lang)) {
      i18n.changeLanguage(lang);
    }
    document.documentElement.lang = lang;
  }, [lang, i18n]);

  if (!isSupportedLang(lang)) {
    return <NotFound />;
  }

  return <Outlet />;
};

import { logVisit } from './utils/analytics';

function App() {
  const [isReady, setIsReady] = useState(false);
  const [settings, setSettings] = useState({});
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [analyticsConsent, setAnalyticsConsentState] = useState(() => getAnalyticsConsent());
  const location = useLocation();

  useEffect(() => subscribeConsent((record) => {
    setAnalyticsConsentState(record?.analytics || null);
  }), []);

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
    if (!isReady || analyticsConsent !== 'granted') return;
    // L'administration ne fait pas partie de l'audience publique du site.
    if (location.pathname === '/admin' || location.pathname.startsWith('/admin/')) return;

    logVisit(location.pathname);

    if (window.gtag) {
      window.gtag('event', 'page_view', { page_path: location.pathname });
    }
  }, [location.pathname, isReady, analyticsConsent]);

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
      <ScrollToTop />
      <Suspense fallback={<Loader />}>
        <Routes>
          <Route path="/" element={<Navigate to={`/${getPreferredLang()}`} replace />} />
          <Route path="/about" element={<Navigate to={localizePath('/about', getPreferredLang())} replace />} />
          <Route path="/projects" element={<Navigate to={localizePath('/projects', getPreferredLang())} replace />} />
          <Route path="/projects/:slug" element={<LegacyPathRedirect base="/projects" />} />
          <Route path="/news" element={<Navigate to={localizePath('/news', getPreferredLang())} replace />} />
          <Route path="/recherche" element={<Navigate to={localizePath('/recherche', getPreferredLang())} replace />} />
          <Route path="/search" element={<Navigate to={localizePath('/recherche', getPreferredLang())} replace />} />
          <Route path="/boutique" element={<Navigate to={localizePath('/boutique', getPreferredLang())} replace />} />
          <Route path="/services" element={<LegacyPathRedirect base="/services" />} />
          <Route path="/services/:slug" element={<LegacyPathRedirect base="/services" />} />
          <Route path="/tarifs" element={<Navigate to={localizePath('/tarifs', getPreferredLang())} replace />} />
          <Route path="/estimation" element={<Navigate to={localizePath('/estimation', getPreferredLang())} replace />} />
          <Route path="/panier" element={<Navigate to={localizePath('/panier', getPreferredLang())} replace />} />
          <Route path="/cgv" element={<Navigate to={localizePath('/cgv', getPreferredLang())} replace />} />
          <Route path="/mentions-legales" element={<Navigate to={localizePath('/mentions-legales', getPreferredLang())} replace />} />
          <Route path="/confidentialite" element={<Navigate to={localizePath('/confidentialite', getPreferredLang())} replace />} />

          <Route path="/:lang" element={<LanguageLayout />}>
            <Route index element={
              <>
                <SEO keywords="Jonathan BATIONO, développeur web, designer, portfolio, react, developpement web" />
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
            <Route path="news" element={<><Header /><News /><Footer /></>} />
            <Route path="recherche" element={<><Header /><SearchPage /><Footer /></>} />
            <Route path="projects" element={<><Header /><Projects archive /><Footer /></>} />
            <Route path="projects/:slug" element={<><Header /><ProjectCaseStudy /><Footer /></>} />
            <Route path="estimation" element={<><Header /><EstimatorPage /><Footer /></>} />
            <Route path="panier" element={<><Header /><CartPage /><Footer /></>} />
            <Route path="about" element={<><Header /><AboutPage /><Footer /></>} />
            <Route path="services" element={<><Header /><ServicesPage /><Footer /></>} />
            <Route path="services/:slug" element={<><Header /><ServicePage /><Footer /></>} />
            <Route path="tarifs" element={<><Header /><PricingPage /><Footer /></>} />
            <Route path="boutique" element={<><Header /><ShopPage /><Footer /></>} />
            <Route path="boutique/succes" element={<><Header /><CheckoutSuccess /><Footer /></>} />
            <Route path="boutique/:slug" element={<><Header /><ProductPage /><Footer /></>} />
            <Route path="cgv" element={<><Header /><LegalPage doc="cgv" /><Footer /></>} />
            <Route path="mentions-legales" element={<><Header /><LegalPage doc="mentions" /><Footer /></>} />
            <Route path="confidentialite" element={<><Header /><LegalPage doc="privacy" /><Footer /></>} />
            <Route path="*" element={<NotFound />} />
          </Route>

          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<ProtectedRoute />}>
            <Route element={<AdminLayout />}>
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="projects" element={<ProjectManager />} />
              <Route path="testimonials" element={<TestimonialManager />} />
              <Route path="skills" element={<SkillManager />} />
              <Route path="settings" element={<SettingsManager />} />
              <Route path="about" element={<AboutManager />} />
              <Route path="shop" element={<ShopManager />} />
              <Route path="newsletter" element={<NewsletterManager />} />
              <Route path="security" element={<SecurityManager />} />
              <Route index element={<Navigate to="dashboard" replace />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      {analyticsConsent === 'granted' && (
        <>
          <Analytics />
          <SpeedInsights />
        </>
      )}
      <GoogleAnalytics consent={analyticsConsent} />
      <CartDrawer />
      <ConsentBanner />
    </div>
  );
}

export default App;
