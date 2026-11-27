/**
 * Basic Site Health Checks
 * ========================
 * 
 * NOTICE: This is NOT a Lighthouse audit. It performs only basic client-side checks
 * for common SEO, accessibility, and performance issues visible in the current DOM.
 * 
 * SCOPE:
 * - SEO: Title length, meta description presence, H1 count
 * - Accessibility: Images missing alt text
 * - Performance: Navigation timing (loadEventEnd - startTime)
 * 
 * LIMITATIONS:
 * - Runs only in browser context (no server-side rendering checks)
 * - No network waterfall, no Core Web Vitals (LCP, FID, CLS)
 * - No third-party resource analysis
 * - No accessibility tree inspection beyond basic alt attributes
 * - Scores are heuristic (deductions per issue), not standardized
 * 
 * USE CASE:
 * Quick developer sanity check during development or in admin dashboard.
 * For production audits, use Lighthouse CI, PageSpeed Insights, or web-vitals library.
 * 
 * RECOMMENDED REPLACEMENTS FOR PRODUCTION:
 * - @lhci/cli for CI/CD integration
 * - web-vitals for real-user Core Web Vitals
 * - axe-core for comprehensive accessibility testing
 */

export const runBasicHealthChecks = async () => {
  const checks = {
    seo: { score: 0, issues: [], passed: [] },
    performance: { score: 0, issues: [], passed: [] },
    accessibility: { score: 0, issues: [], passed: [] }
  };

  // 1. SEO Checks
  const title = document.title;
  if (!title || title.length < 10) {
    checks.seo.issues.push('Titre trop court ou manquant (< 10 caractères)');
  } else {
    checks.seo.passed.push('Titre présent et longueur acceptable');
  }
  
  const metaDesc = document.querySelector('meta[name="description"]');
  if (!metaDesc || !metaDesc.content) {
    checks.seo.issues.push('Meta description manquante ou vide');
  } else {
    checks.seo.passed.push('Meta description présente');
  }
  
  const h1Elements = document.querySelectorAll('h1');
  if (h1Elements.length === 0) {
    checks.seo.issues.push('Aucun titre H1 trouvé');
  } else if (h1Elements.length > 1) {
    checks.seo.issues.push(`Plusieurs H1 détectés (${h1Elements.length}) - recommandé: 1 seul`);
  } else {
    checks.seo.passed.push('Un seul H1 détecté');
  }

  checks.seo.score = Math.max(0, 100 - (checks.seo.issues.length * 20));

  // 2. Accessibility Checks
  const images = document.querySelectorAll('img');
  let missingAlt = 0;
  images.forEach(img => {
    if (!img.alt || img.alt.trim() === '') missingAlt++;
  });
  if (missingAlt > 0) {
    checks.accessibility.issues.push(`${missingAlt} image(s) sans texte alternatif (alt)`);
  } else if (images.length > 0) {
    checks.accessibility.passed.push(`Toutes les ${images.length} images ont un attribut alt`);
  }
  
  checks.accessibility.score = Math.max(0, 100 - (checks.accessibility.issues.length * 25));

  // 3. Performance Checks (basic navigation timing)
  const navEntries = performance.getEntriesByType('navigation');
  if (navEntries.length > 0) {
    const nav = navEntries[0];
    const loadTime = nav.loadEventEnd - nav.startTime;
    if (loadTime > 2000) {
      checks.performance.issues.push(`Temps de chargement lent: ${(loadTime / 1000).toFixed(2)}s (> 2s)`);
    } else {
      checks.performance.passed.push(`Temps de chargement: ${(loadTime / 1000).toFixed(2)}s`);
    }
    
    // Additional timing metrics
    const ttfb = nav.responseStart - nav.requestStart;
    if (ttfb > 600) {
      checks.performance.issues.push(`TTFB élevé: ${ttfb.toFixed(0)}ms (> 600ms)`);
    } else {
      checks.performance.passed.push(`TTFB: ${ttfb.toFixed(0)}ms`);
    }
    
    checks.performance.score = Math.max(0, 100 - (checks.performance.issues.length * 30));
  } else {
    checks.performance.issues.push('Navigation Timing API non disponible');
    checks.performance.score = 0;
  }

  return checks;
};

// Alias for backward compatibility
export const auditSiteHealth = runBasicHealthChecks;