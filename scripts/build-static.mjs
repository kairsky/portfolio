// Bakes the English CV (public/data/cv.js through public/js/render.js) into public/index.html
// between <!-- cv:start --> and <!-- cv:end -->, so all seven sections are in the HTML for
// visitors without JavaScript and for search engines. Also bakes the pixel icons into the
// section cards. Run after editing the CV data: `npm run build:static`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(root, 'public', 'index.html');
const load = (p) => import(pathToFileURL(path.join(root, 'public', 'js', p)).href);
const { renderCV } = await load('render.js');

const html = fs.readFileSync(file, 'utf8');
const start = '<!-- cv:start -->';
const end = '<!-- cv:end -->';
const a = html.indexOf(start);
const b = html.indexOf(end);
if (a < 0 || b < a) {
  console.error('index.html has no <!-- cv:start --> ... <!-- cv:end --> block');
  process.exit(1);
}
let out = html.slice(0, a + start.length) + '\n' + renderCV('en') + '\n' + html.slice(b);

let pixel = null;
try { pixel = await load('pixel.js'); } catch (err) { console.warn('pixel.js not loaded, card icons left as they are:', err.message); }
if (pixel) {
  out = out.replace(/(<span class="target__icon" data-icon="([a-z]+)" aria-hidden="true">)[\s\S]*?(<\/span>)/g,
    (m, open, name, close) => open + pixel.iconSVG(name) + close);
}

if (out !== html) {
  fs.writeFileSync(file, out);
  console.log('index.html: CV block and card icons updated');
} else {
  console.log('index.html: already current');
}
