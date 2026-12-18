import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { SITE } from '../../src/seo/siteConfig.js';

export const OG_SIZE = { width: 1200, height: 630 };

const KIND_LABELS = {
  fr: {
    home: 'Développeur web & designer',
    about: 'À propos',
    services: 'Services',
    service: 'Service',
    pricing: 'Tarifs',
    projects: 'Projets',
    project: 'Projet',
    news: 'Actualités',
    shop: 'Boutique',
    product: 'Formation',
    bundle: 'Pack de formations',
    search: 'Recherche',
    cgv: 'Conditions de vente',
    mentions: 'Mentions légales',
    privacy: 'Confidentialité',
    notfound: 'Page introuvable',
  },
  en: {
    home: 'Web developer & designer',
    about: 'About',
    services: 'Services',
    service: 'Service',
    pricing: 'Pricing',
    projects: 'Projects',
    project: 'Project',
    news: 'News',
    shop: 'Shop',
    product: 'Course',
    bundle: 'Course bundle',
    search: 'Search',
    cgv: 'Terms of sale',
    mentions: 'Legal notice',
    privacy: 'Privacy',
    notfound: 'Page not found',
  },
};

function cleanText(value, max) {
  const cleaned = Array.from(String(value == null ? '' : value))
    .map((char) => {
      const code = char.charCodeAt(0);
      return code < 32 || code === 127 ? ' ' : char;
    })
    .join('');
  return cleaned.replace(/\s+/g, ' ').trim().slice(0, max);
}

export function normalizeOgParams(query = {}) {
  const lang = query.lang === 'en' ? 'en' : 'fr';
  const kind = String(query.kind || 'home').toLowerCase();
  const kindLabel = KIND_LABELS[lang][kind] || KIND_LABELS[lang].home;
  const title =
    cleanText(query.title, 110) ||
    (lang === 'en' ? SITE.title.en : SITE.title.fr);
  const subtitle = cleanText(query.subtitle, 160) || SITE.description[lang];
  const eyebrow = cleanText(query.eyebrow, 48) || kindLabel;

  return { lang, kind, title, subtitle, eyebrow };
}

function titleFontSize(title) {
  if (title.length > 78) return 50;
  if (title.length > 54) return 58;
  if (title.length > 34) return 66;
  return 76;
}

export function buildOgTree({ lang = 'fr', title, subtitle, eyebrow } = {}) {
  const accent = '#e2584a';
  const fontSize = titleFontSize(title);

  return {
    type: 'div',
    props: {
      style: {
        width: `${OG_SIZE.width}px`,
        height: `${OG_SIZE.height}px`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '64px 72px',
        background: 'linear-gradient(135deg, #19050a 0%, #2b0a12 100%)',
        color: '#f6f3f1',
        fontFamily: 'Inter',
        position: 'relative',
      },
      children: [
        {
          type: 'div',
          props: {
            style: {
              position: 'absolute',
              top: '0px',
              left: '0px',
              right: '0px',
              height: '10px',
              background: accent,
            },
          },
        },
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '24px',
            },
            children: [
              {
                type: 'div',
                props: {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    gap: '14px',
                    fontSize: '24px',
                    fontWeight: 700,
                    letterSpacing: '0.02em',
                  },
                  children: [
                    {
                      type: 'div',
                      props: {
                        style: {
                          width: '14px',
                          height: '14px',
                          borderRadius: '999px',
                          background: accent,
                        },
                      },
                    },
                    {
                      type: 'div',
                      props: { children: 'Jonathan Bationo' },
                    },
                  ],
                },
              },
              {
                type: 'div',
                props: {
                  style: {
                    fontSize: '18px',
                    fontWeight: 400,
                    letterSpacing: '0.14em',
                    color: '#d9a6a0',
                  },
                  children: String(eyebrow || '').toUpperCase(),
                },
              },
            ],
          },
        },
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
              paddingRight: '40px',
            },
            children: [
              {
                type: 'div',
                props: {
                  style: {
                    fontSize: `${fontSize}px`,
                    fontWeight: 700,
                    lineHeight: 1.08,
                    letterSpacing: '-0.02em',
                    color: '#f6f3f1',
                    maxWidth: '1020px',
                  },
                  children: title,
                },
              },
              {
                type: 'div',
                props: {
                  style: {
                    fontSize: '25px',
                    fontWeight: 400,
                    lineHeight: 1.35,
                    color: '#c9b7bb',
                    maxWidth: '960px',
                  },
                  children: subtitle,
                },
              },
            ],
          },
        },
        {
          type: 'div',
          props: {
            style: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderTop: '1px solid rgba(246, 243, 241, 0.16)',
              paddingTop: '22px',
              fontSize: '20px',
              color: '#e8d7d9',
            },
            children: [
              {
                type: 'div',
                props: {
                  style: { fontWeight: 700 },
                  children: 'bationojonathan.me',
                },
              },
              {
                type: 'div',
                props: {
                  style: { fontWeight: 400, color: '#b39fa4' },
                  children: SITE.jobTitle[lang] || SITE.jobTitle.fr,
                },
              },
            ],
          },
        },
      ],
    },
  };
}

let cachedFonts = null;

function loadFonts() {
  if (cachedFonts) return cachedFonts;
  const readFont = (filename) => {
    const candidates = [
      new URL(`../_ogAssets/${filename}`, import.meta.url),
      join(process.cwd(), 'api', '_ogAssets', filename),
    ];
    let lastError = null;
    for (const candidate of candidates) {
      try {
        return readFileSync(candidate);
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error(`Missing OG font: ${filename}`);
  };

  cachedFonts = [
    { name: 'Inter', data: readFont('Inter-Regular.ttf'), weight: 400, style: 'normal' },
    { name: 'Inter', data: readFont('Inter-Bold.ttf'), weight: 700, style: 'normal' },
  ];
  return cachedFonts;
}

export async function renderOgPng(params) {
  const data = normalizeOgParams(params);
  const svg = await satori(buildOgTree(data), {
    width: OG_SIZE.width,
    height: OG_SIZE.height,
    fonts: loadFonts(),
  });
  return new Resvg(svg, { fitTo: { mode: 'width', value: OG_SIZE.width } }).render().asPng();
}

/** GET /api/og?title=...&subtitle=...&kind=...&lang=fr|en — dynamic Open Graph PNG. */
export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', ['GET', 'HEAD']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const png = await renderOgPng(req.query || {});
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Length', String(png.length));
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
    if (req.method === 'HEAD') return res.status(200).end();
    return res.status(200).send(png);
  } catch (error) {
    console.error('OG image generation failed:', error?.message || error);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Location', '/logo.png');
    return res.status(302).end();
  }
}
