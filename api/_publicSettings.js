/**
 * Explicit allowlist of settings that may be exposed publicly by
 * /api/settings and edited from /api/admin/settings.
 *
 * Everything else in the `settings` table (security logs, admin 2FA,
 * orders, private access links, newsletter, email overrides...) stays
 * private. A new public setting must be added here on purpose.
 */
export const PUBLIC_SETTING_KEYS = new Set([
  'about_certificates',
  'about_certifications',
  'about_description',
  'about_education',
  'about_experience',
  'about_page_bio',
  'about_title',
  'contact_email',
  'contact_phone',
  'contact_whatsapp',
  'footer_copyright',
  'hero_clients',
  'hero_experience',
  'hero_projects',
  'hero_subtitle',
  'seo_description',
  'show_about',
  'show_contact',
  'show_hero',
  'show_projects',
  'show_skills',
  'show_testimonials',
  'site_title',
]);

export function isPublicSettingKey(key) {
  return PUBLIC_SETTING_KEYS.has(String(key || ''));
}

/** Parse a raw settings row value the same way the public site expects. */
export function parsePublicSettingValue(raw) {
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}
