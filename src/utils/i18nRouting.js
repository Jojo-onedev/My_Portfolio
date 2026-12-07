export const SUPPORTED_LANGS = ['fr', 'en'];
export const DEFAULT_LANG = 'fr';

export const isSupportedLang = (lang) => SUPPORTED_LANGS.includes(lang);

export const getLangFromPath = (pathname = '') => {
  const match = pathname.match(/^\/(fr|en)(?:\/|$)/);
  return match ? match[1] : null;
};

export const stripLangPrefix = (pathname = '/') => {
  const stripped = pathname.replace(/^\/(fr|en)(?=\/|$)/, '');
  return stripped || '/';
};

export const localizePath = (path = '/', lang = DEFAULT_LANG) => {
  const targetLang = isSupportedLang(lang) ? lang : DEFAULT_LANG;
  const [pathnamePart, hashPart] = path.split('#');
  const [cleanPathname, searchPart] = (pathnamePart || '/').split('?');
  const normalized = stripLangPrefix(cleanPathname.startsWith('/') ? cleanPathname : `/${cleanPathname}`);
  const prefixed = normalized === '/' ? `/${targetLang}` : `/${targetLang}${normalized}`;
  const search = searchPart ? `?${searchPart}` : '';
  const hash = hashPart ? `#${hashPart}` : '';
  return `${prefixed}${search}${hash}`;
};

export const getPreferredLang = () => {
  if (typeof window === 'undefined') return DEFAULT_LANG;
  const stored = window.localStorage?.getItem('i18nextLng');
  if (stored?.startsWith('en')) return 'en';
  if (stored?.startsWith('fr')) return 'fr';
  const nav = window.navigator?.language || '';
  return nav.startsWith('en') ? 'en' : DEFAULT_LANG;
};
