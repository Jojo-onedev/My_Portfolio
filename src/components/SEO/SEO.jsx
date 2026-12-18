import React from 'react';
import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getLangFromPath } from '../../utils/i18nRouting';
import { SITE } from '../../seo/siteConfig';
import { absoluteUrl, buildMeta, SEO_CONSTANTS, truncate } from '../../seo/meta';

/**
 * Per-page metadata and structured data.
 *
 * The same copy/schema is generated server-side by the Edge middleware for
 * crawlers (see `middleware.js`), so both sides stay consistent. On the client,
 * Helmet takes over after the static block has been cleared in `main.jsx`.
 */
const SEO = ({
  title,
  description,
  keywords,
  image,
  url,
  type,
  noindex = false,
  product = null,
  jsonLd = null,
}) => {
  const { i18n } = useTranslation();
  const location = useLocation();
  const pathLang = getLangFromPath(location.pathname);
  const currentLang = pathLang || (i18n.language?.startsWith('en') ? 'en' : 'fr');
  const meta = buildMeta(location.pathname, { products: product ? [product] : [] });

  const fullTitle = title
    ? title.includes(SITE.name)
      ? title
      : `${title} | ${SITE.name}`
    : product?.title
      ? `${product.title} | ${SITE.name}`
      : meta.title;

  const fullDescription = truncate(description || meta.description, 160);
  const canonical = url ? absoluteUrl(url) : meta.canonical;
  const ogImage = image ? absoluteUrl(image) : meta.image;
  const showOgDimensions = !image && meta.imageWidth && meta.imageHeight;
  const indexable = !noindex && !meta.noindex;

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      ...(meta.jsonLd['@graph'] || []),
      ...(jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : []),
    ],
  };

  return (
    <Helmet htmlAttributes={{ lang: currentLang }}>
      <title>{fullTitle}</title>
      <meta name="description" content={fullDescription} />
      {keywords && <meta name="keywords" content={keywords} />}
      <meta
        name="robots"
        content={indexable ? SEO_CONSTANTS.INDEXABLE_ROBOTS : SEO_CONSTANTS.NOINDEX_ROBOTS}
      />

      {/* Canonical & hreflang */}
      <link rel="canonical" href={canonical} />
      <link rel="alternate" hrefLang="fr" href={meta.alternateFr} />
      <link rel="alternate" hrefLang="en" href={meta.alternateEn} />
      <link rel="alternate" hrefLang="x-default" href={meta.alternateDefault} />

      {/* Open Graph */}
      <meta property="og:type" content={type || meta.ogType} />
      <meta property="og:site_name" content={SITE.name} />
      <meta property="og:locale" content={currentLang === 'en' ? 'en_US' : 'fr_FR'} />
      <meta
        property="og:locale:alternate"
        content={currentLang === 'en' ? 'fr_FR' : 'en_US'}
      />
      <meta property="og:url" content={canonical} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={fullDescription} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:image:alt" content={product?.title || meta.imageAlt} />
      {showOgDimensions && <meta property="og:image:width" content={String(meta.imageWidth)} />}
      {showOgDimensions && <meta property="og:image:height" content={String(meta.imageHeight)} />}

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={fullDescription} />
      <meta name="twitter:image" content={ogImage} />
      <meta name="twitter:image:alt" content={product?.title || meta.imageAlt} />

      {/* Structured data */}
      <script type="application/ld+json">{JSON.stringify(graph)}</script>
    </Helmet>
  );
};

export default SEO;
