import { supabase } from './_supabase.js';
import { EMAIL_TEMPLATE_IDS, interpolateTemplate } from '../src/data/emailTemplates.js';

export const EMAIL_TEMPLATES_KEY = 'email_templates';

const LIMIT_SUBJECT = 200;
const LIMIT_INTRO = 1200;

const toText = (value) => (value == null ? '' : String(value).trim());

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Sanitize the admin payload before persisting it in settings. */
export function normalizeEmailTemplates(input = {}) {
  const source = input && typeof input === 'object' ? input : {};
  const result = {};

  for (const id of EMAIL_TEMPLATE_IDS) {
    const entry = source[id] && typeof source[id] === 'object' ? source[id] : {};
    const clean = {};
    for (const lang of ['fr', 'en']) {
      const langEntry = entry[lang] && typeof entry[lang] === 'object' ? entry[lang] : {};
      clean[lang] = {
        subject: toText(langEntry.subject).slice(0, LIMIT_SUBJECT),
        intro: toText(langEntry.intro).slice(0, LIMIT_INTRO),
      };
    }
    result[id] = clean;
  }

  return result;
}

export async function readEmailTemplates() {
  const { data, error } = await supabase
    .from('settings')
    .select('value')
    .eq('key', EMAIL_TEMPLATES_KEY)
    .maybeSingle();

  if (error) throw error;
  if (!data?.value) return normalizeEmailTemplates({});

  try {
    return normalizeEmailTemplates(JSON.parse(data.value));
  } catch {
    return normalizeEmailTemplates({});
  }
}

export async function writeEmailTemplates(templates) {
  const normalized = normalizeEmailTemplates(templates);
  const { error } = await supabase
    .from('settings')
    .upsert(
      { key: EMAIL_TEMPLATES_KEY, value: JSON.stringify(normalized) },
      { onConflict: 'key' }
    );
  if (error) throw error;
  return normalized;
}

/**
 * Apply an admin override (subject + optional intro paragraph) to a built mail.
 * Missing overrides leave the generated e-mail untouched.
 */
export function applyEmailTemplate(mail, { id, lang = 'fr', variables = {}, templates = null } = {}) {
  if (!mail || !id || !templates?.[id]) return mail;

  const langKey = lang === 'en' ? 'en' : 'fr';
  const override = templates[id]?.[langKey] || {};
  const subjectOverride = toText(override.subject);
  const introOverride = toText(override.intro);

  if (!subjectOverride && !introOverride) return mail;

  const vars = { ...variables };
  const subject = subjectOverride ? interpolateTemplate(subjectOverride, vars) : mail.subject;
  let html = mail.html;
  let plain = mail.plain;

  if (introOverride) {
    // Keep line breaks from the textarea, escape HTML first.
    const introText = interpolateTemplate(introOverride, vars);
    const safeIntro = escapeHtml(introText).replace(/\r?\n/g, '<br />');
    const introHtml = `<p style="margin:14px 0 0;font-size:14px;line-height:1.7;color:#5c4a4f;">${safeIntro}</p>`;

    if (typeof html === 'string' && html.includes('<h1')) {
      // Insert right after the first heading (greeting) when possible.
      const h1End = html.indexOf('</h1>');
      if (h1End !== -1) {
        const insertAt = h1End + '</h1>'.length;
        html = html.slice(0, insertAt) + introHtml + html.slice(insertAt);
      } else {
        html = introHtml + html;
      }
    } else if (typeof html === 'string') {
      html = introHtml + html;
    }

    if (typeof plain === 'string' && plain.length) {
      const lines = plain.split('\n');
      lines.splice(Math.min(1, lines.length), 0, '', introText);
      plain = lines.join('\n');
    } else if (!plain) {
      plain = introText;
    }
  }

  return { ...mail, subject, html, plain };
}
