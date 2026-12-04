// Consistency checks for the CV data and interface text. `npm run check`.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = (p) => import(pathToFileURL(path.join(root, p)).href);
const { CV, RESULTS, FACTS, cvLines } = await load('public/data/cv.js');
const { STR } = await load('public/js/i18n.js');

const problems = [];
const lines = cvLines(CV);
const ids = new Set();
for (const l of lines) {
  if (ids.has(l.id)) problems.push(`duplicate id ${l.id}`);
  ids.add(l.id);
  if (!l.en || !l.ru) problems.push(`line ${l.id} is missing a language`);
}
for (const r of [...RESULTS, ...FACTS]) {
  if (!ids.has(r.src)) problems.push(`${r.id} cites unknown line ${r.src}`);
  if (!r.label || !r.label.en || !r.label.ru) problems.push(`${r.id} label is missing a language`);
}
// every number shown in RESULTS must appear in its source line
for (const r of RESULTS) {
  const src = lines.find((l) => l.id === r.src);
  const digits = String(r.value).match(/\d+/g) || [];
  for (const d of digits) if (src && !src.en.includes(d)) problems.push(`${r.id}: ${d} not found in ${r.src}`);
}
// interface strings: same keys in both languages
const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v, p + k + '.') : [p + k]));
const en = new Set(keys(STR.en));
const ru = new Set(keys(STR.ru));
for (const k of en) if (!ru.has(k)) problems.push(`i18n: ru is missing ${k}`);
for (const k of ru) if (!en.has(k)) problems.push(`i18n: en is missing ${k}`);

if (problems.length) {
  console.error(problems.map((p) => '✗ ' + p).join('\n'));
  process.exit(1);
}
console.log(`✓ ${lines.length} CV lines, ${RESULTS.length} results, ${FACTS.length} facts, ${en.size} interface strings per language`);
