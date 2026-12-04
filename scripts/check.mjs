// Consistency checks for the CV data, the section renderers and the interface text. `npm run check`.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = (p) => import(pathToFileURL(path.join(root, p)).href);
const { CV, RESULTS, FACTS, PROJECTS, cvLines } = await load('public/data/cv.js');
const { STR } = await load('public/js/i18n.js');
const { renderSection, SECTIONS } = await load('public/js/render.js');

const problems = [];
const lines = cvLines(CV);
const byId = new Map();
for (const l of lines) {
  if (byId.has(l.id)) problems.push(`duplicate id ${l.id}`);
  byId.set(l.id, l);
  if (!l.en) problems.push(`line ${l.id} has no text`);
}
const has = (o) => o && o.en;
for (const r of [...RESULTS, ...FACTS]) {
  if (!byId.has(r.src)) problems.push(`${r.id} cites unknown line ${r.src}`);
  if (!has(r.label)) problems.push(`${r.id} has no label`);
}
// every number shown in RESULTS must appear in its source line
for (const r of RESULTS) {
  const src = byId.get(r.src);
  if (!has(r.tag) || !has(r.note)) problems.push(`${r.id}: tag or note is missing`);
  for (const d of String(r.value).match(/\d+/g) || []) if (src && !src.en.includes(d)) problems.push(`${r.id}: ${d} not found in ${r.src}`);
}
// projects: real source lines, and no number that the source lines do not state
for (const p of PROJECTS) {
  for (const id of p.src) if (!byId.has(id)) problems.push(`${p.id} cites unknown line ${id}`);
  if (!has(p.name) || !has(p.text)) problems.push(`${p.id} has no name or text`);
  if (!CV.experience.some((j) => j.id === p.job)) problems.push(`${p.id}: unknown job ${p.job}`);
  const src = p.src.map((id) => (byId.get(id) || {}).en || '').join(' ');
  for (const d of p.text.en.match(/\d+/g) || []) if (!src.includes(d)) problems.push(`${p.id}: ${d} not in ${p.src.join(', ')}`);
}
// every section renders without holes
const html = SECTIONS.map((s) => {
  const out = renderSection(s, 'en');
  if (/undefined|NaN|\[object /.test(out)) problems.push(`render ${s} has an empty value`);
  return out;
}).join('\n');

// The site is English only and shows no phone number: check the data, the interface text,
// the rendered sections and the page itself.
const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v, p + k + '.') : [p + k]));
const strings = new Set(keys(STR.en));
if (Object.keys(STR).join() !== 'en') problems.push(`i18n: languages other than en: ${Object.keys(STR).join(', ')}`);
const page = readFileSync(path.join(root, 'public/index.html'), 'utf8');
const text = { data: JSON.stringify({ CV, RESULTS, FACTS, PROJECTS }), interface: JSON.stringify(STR, (k, v) => (typeof v === 'function' ? String(v) : v)), sections: html, 'index.html': page };
for (const [name, s] of Object.entries(text)) {
  if (/[Ѐ-ӿ]/.test(s)) problems.push(`${name}: Cyrillic text`);
  if (/tel:|\+?7[\s-]?775|7757064732|phone/i.test(s)) problems.push(`${name}: a phone number or phone link`);
}

if (problems.length) {
  console.error(problems.map((p) => '✗ ' + p).join('\n'));
  process.exit(1);
}
console.log(`✓ ${lines.length} CV lines, ${RESULTS.length} results, ${FACTS.length} facts, ${PROJECTS.length} projects, ${SECTIONS.length} sections, ${strings.size} interface strings; English only, no phone number`);
