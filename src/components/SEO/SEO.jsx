import React from 'react';
import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getLangFromPath, localizePath, stripLangPrefix } from '../../utils/i18nRouting';

const CANONICAL_DOMAIN = 'https://bationojonathan.me';

const SEO = ({
  title,
  description,
  keywords,
  image = '/logo.png',
  url,
  type = 'website',
  noindex = false
}) => {
  const { i18n } = useTranslation();
  const location = useLocation();
  const pathLang = getLangFromPath(location.pathname);
  const currentLang = pathLang || (i18n.language?.startsWith('en') ? 'en' : 'fr');
  const cleanPath = stripLangPrefix(location.pathname);

  const siteTitle =
    currentLang === 'en'
      ? 'Jonathan BATIONO | Digital Solutions for SMEs & Businesses'
      : 'Jonathan BATIONO | Solutions Numériques pour PME & Entreprises';
  const fullTitle = title ? `${title} | ${siteTitle}` : siteTitle;

  const localizedPath = localizePath(cleanPath, currentLang);
  const canonicalUrl = url
    ? (url.startsWith('http') ? url : `${CANONICAL_DOMAIN}${url}`)
    : `${CANONICAL_DOMAIN}${localizedPath}`;

  const frUrl = `${CANONICAL_DOMAIN}${localizePath(cleanPath, 'fr')}`;
  const enUrl = `${CANONICAL_DOMAIN}${localizePath(cleanPath, 'en')}`;

  return (
    <Helmet htmlAttributes={{ lang: currentLang }}>
      {/* Basic Meta Tags */}
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      {keywords && <meta name="keywords" content={keywords} />}
      {noindex && <meta name="robots" content="noindex, nofollow" />}

      {/* Canonical & Hreflang URLs */}
      <link rel="canonical" href={canonicalUrl} />
      <link rel="alternate" hrefLang="fr" href={frUrl} />
      <link rel="alternate" hrefLang="en" href={enUrl} />
      <link rel="alternate" hrefLang="x-default" href={frUrl} />

      {/* Open Graph / Facebook */}
      <meta property="og:type" content={type} />
      <meta property="og:locale" content={currentLang === 'en' ? 'en_US' : 'fr_FR'} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={image} />

      {/* Twitter */}
      <meta property="twitter:card" content="summary_large_image" />
      <meta property="twitter:url" content={canonicalUrl} />
      <meta property="twitter:title" content={fullTitle} />
      <meta property="twitter:description" content={description} />
      <meta property="twitter:image" content={image} />

      {/* Structured Data (JSON-LD) */}
      <script type="application/ld+json">
        {JSON.stringify({
          '@context': 'https://schema.org',
          '@type': type === 'website' ? 'Person' : 'CreativeWork',
          name: 'Jonathan BATIONO',
          jobTitle: currentLang === 'en' ? 'Web Developer & Designer' : 'Développeur Web & Designer',
          url: canonicalUrl,
          sameAs: [
            'https://www.linkedin.com/in/jonathan-bationo',
            'https://www.facebook.com/jonathanba.bationo',
            'https://github.com/Jojo-onedev'
          ],
          description
        })}
      </script>
    </Helmet>
  );
};

export default SEO;
