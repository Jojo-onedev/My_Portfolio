/**
 * SEO / AEO / GEO generator.
 *
 * - keeps the static head of index.html in sync with the home page metadata,
 * - writes public/llms.txt and public/llms-full.txt,
 * - writes public/robots.txt with explicit AI crawler rules.
 *
 * Run with `npm run seo` (also executed by `prebuild`).
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { SITE } from '../src/seo/siteConfig.js';
import { buildMeta, injectMeta } from '../src/seo/meta.js';
import { buildLlmsFullTxt, buildLlmsTxt } from '../src/seo/llms.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const write = (file, content) => writeFileSync(join(root, file), content, 'utf8');

const AI_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-Web',
  'anthropic-ai',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'Amazonbot',
  'cohere-ai',
  'meta-externalagent',
  'DuckAssistBot',
  'Bytespider',
  'YouBot',
];

const DISALLOW = [
  '/admin',
  '/admin/',
  '/api/',
  '/fr/boutique/succes',
  '/en/boutique/succes',
  '/*/boutique/succes',
  '/boutique/succes',
];

function buildRobots() {
  const block = (agent) =>
    [`User-agent: ${agent}`, 'Allow: /', ...DISALLOW.map((path) => `Disallow: ${path}`)].join('\n');

  return [
    '# Robots for https://bationojonathan.me',
    '# Admin, API and checkout confirmation are excluded. AI crawlers are welcome.',
    '',
    block('*'),
    ...AI_CRAWLERS.map((agent) => `\n${block(agent)}`),
    '',
    `Sitemap: ${SITE.url}/sitemap.xml`,
    `# LLM index: ${SITE.url}/llms.txt`,
    '',
  ].join('\n');
}

function readProjects() {
  const file = join(root, 'public/projects.json');
  if (!existsSync(file)) return [];
  try {
    const parsed = JSON.parse(read('public/projects.json'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// 1. Static HTML shell: home page metadata is the fallback if the Edge
//    middleware cannot run (local preview, middleware failure, etc.).
const html = read('index.html');
const homeMeta = buildMeta('/fr');
write('index.html', injectMeta(html, homeMeta));

// 2. Crawler-facing plain text files.
write('public/llms.txt', buildLlmsTxt());
write('public/llms-full.txt', buildLlmsFullTxt({ projects: readProjects() }));

// 3. Robots policy.
write('public/robots.txt', buildRobots());

console.log('SEO files generated: index.html head, llms.txt, llms-full.txt, robots.txt');
