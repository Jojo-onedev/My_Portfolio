import { useEffect } from 'react';

/**
 * Google Analytics (GA4) loader, gated by the visitor's analytics consent.
 * Nothing is requested from Google before explicit opt-in. If consent is
 * withdrawn, the opt-out flag is set and existing scripts are cleaned up.
 */
const GoogleAnalytics = ({ consent = null }) => {
  const GA_ID = import.meta.env.VITE_GA_MEASUREMENT_ID;

  useEffect(() => {
    if (!GA_ID) return undefined;

    const optOutKey = `ga-disable-${GA_ID}`;
    window[optOutKey] = consent !== 'granted';

    if (consent !== 'granted') {
      document.querySelectorAll(`script[data-pf-ga="${GA_ID}"]`).forEach((node) => node.remove());
      return undefined;
    }

    window.dataLayer = window.dataLayer || [];
    if (!window.gtag) {
      window.gtag = function gtag() {
        window.dataLayer.push(arguments);
      };
    }

    if (!document.querySelector(`script[data-pf-ga="${GA_ID}"]`)) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
      script.dataset.pfGa = GA_ID;
      document.head.appendChild(script);
    }

    window.gtag('js', new Date());
    window.gtag('config', GA_ID, { anonymize_ip: true });

    return () => {
      window[optOutKey] = true;
      document.querySelectorAll(`script[data-pf-ga="${GA_ID}"]`).forEach((node) => node.remove());
    };
  }, [GA_ID, consent]);

  return null;
};

export default GoogleAnalytics;
