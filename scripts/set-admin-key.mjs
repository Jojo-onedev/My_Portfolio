import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const key = process.argv[2];

if (!key) {
  console.error('Usage : npm run admin:set-key -- "votre-cle-admin"');
  process.exit(1);
}

const hash = crypto.createHash('sha256').update(key, 'utf8').digest('hex');
const envPath = path.resolve(process.cwd(), '.env');
const line = `VITE_ADMIN_PASSWORD_HASH=${hash}`;

let content = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';

if (/^VITE_ADMIN_PASSWORD_HASH=.*$/m.test(content)) {
  content = content.replace(/^VITE_ADMIN_PASSWORD_HASH=.*$/m, line);
} else {
  const trimmed = content.trimEnd();
  content = `${trimmed}${trimmed ? '\n' : ''}${line}\n`;
}

fs.writeFileSync(envPath, content, 'utf8');

console.log('VITE_ADMIN_PASSWORD_HASH mis a jour dans .env');
console.log('Redemarrez `npm run dev` puis connectez-vous avec la cle saisie.');
