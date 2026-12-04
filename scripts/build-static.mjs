// Bakes the English CV (from public/data/cv.js through public/js/render.js) into
// public/index.html between <!-- cv:start --> and <!-- cv:end -->, so the full CV
// is in the HTML for visitors without JavaScript and for search engines.
// Run after editing the CV data: `npm run build:static`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(root, 'public', 'index.html');
const { renderCV } = await import(pathToFileURL(path.join(root, 'public', 'js', 'render.js')).href);

const html = fs.readFileSync(file, 'utf8');
const start = '<!-- cv:start -->';
const end = '<!-- cv:end -->';
const a = html.indexOf(start);
const b = html.indexOf(end);
if (a < 0 || b < a) {
  console.error('index.html has no <!-- cv:start --> ... <!-- cv:end --> block');
  process.exit(1);
}
const out = html.slice(0, a + start.length) + '\n' + renderCV('en') + '\n' + html.slice(b);
if (out !== html) {
  fs.writeFileSync(file, out);
  console.log('index.html: CV block updated');
} else {
  console.log('index.html: CV block already current');
}
