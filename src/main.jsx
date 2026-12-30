import React from 'react';
import ReactDOM from 'react-dom/client';
import * as Sentry from '@sentry/react';
import App from './App';
import './index.css';
import './portfolio.css';
import './styles/novu.css';

if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    tracesSampleRate: 0.1,
  });
}

// Configuration de React Query
import { QueryClient, QueryClientProvider } from 'react-query';
import { I18nextProvider } from 'react-i18next';

import { BrowserRouter as Router } from 'react-router-dom';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { CartProvider } from './context/CartContext';
import { HelmetProvider } from 'react-helmet-async';
import './i18n';

const queryClient = new QueryClient();

// The Edge middleware injects crawler-friendly metadata into the static HTML.
// Once React takes over, Helmet provides the same tags. Remove the static copy
// first so search engines never see duplicate description/canonical/JSON-LD.
const clearStaticSeo = () => {
  const selectors = [
    'head meta[name="description"]',
    'head meta[name="robots"]',
    'head meta[name="author"]',
    'head meta[property^="og:"]',
    'head meta[name^="twitter:"]',
    'head link[rel="canonical"]',
    'head link[rel="alternate"][hreflang]',
    'head script#seo-jsonld',
  ];

  selectors.forEach((selector) => {
    document.querySelectorAll(selector).forEach((node) => node.remove());
  });
};

clearStaticSeo();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <CartProvider>
            <AdminAuthProvider>
              <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <App />
              </Router>
            </AdminAuthProvider>
          </CartProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </HelmetProvider>
  </React.StrictMode>
);