// Consistency checks for the CV data, the section renderers and the interface text. `npm run check`.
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
  if (!l.en || !l.ru) problems.push(`line ${l.id} is missing a language`);
}
const both = (o) => o && o.en && o.ru;
for (const r of [...RESULTS, ...FACTS]) {
  if (!byId.has(r.src)) problems.push(`${r.id} cites unknown line ${r.src}`);
  if (!both(r.label)) problems.push(`${r.id} label is missing a language`);
}
// every number shown in RESULTS must appear in its source line
for (const r of RESULTS) {
  const src = byId.get(r.src);
  if (!both(r.tag) || !both(r.note)) problems.push(`${r.id}: tag or note is missing a language`);
  for (const d of String(r.value).match(/\d+/g) || []) if (src && !src.en.includes(d)) problems.push(`${r.id}: ${d} not found in ${r.src}`);
}
// projects: real source lines, both languages, and no number that the source lines do not state
for (const p of PROJECTS) {
  for (const id of p.src) if (!byId.has(id)) problems.push(`${p.id} cites unknown line ${id}`);
  if (!both(p.name) || !both(p.text)) problems.push(`${p.id} is missing a language`);
  if (!CV.experience.some((j) => j.id === p.job)) problems.push(`${p.id}: unknown job ${p.job}`);
  for (const lang of ['en', 'ru']) {
    const src = p.src.map((id) => (byId.get(id) || {})[lang] || '').join(' ');
    for (const d of p.text[lang].match(/\d+/g) || []) if (!src.includes(d)) problems.push(`${p.id} (${lang}): ${d} not in ${p.src.join(', ')}`);
  }
}
// every section renders in both languages without holes
for (const lang of ['en', 'ru']) {
  for (const s of SECTIONS) {
    const html = renderSection(s, lang);
    if (/undefined|NaN|\[object /.test(html)) problems.push(`render ${s} (${lang}) has an empty value`);
  }
}
// interface strings: same keys in both languages
const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v, p + k + '.') : [p + k]));
const en = new Set(keys(STR.en));
const ru = new Set(keys(STR.ru));
for (const k of en) if (!ru.has(k)) problems.push(`i18n: ru is missing ${k}`);
for (const k of ru) if (!en.has(k)) problems.push(`i18n: en is missing ${k}`);
if (STR.en.help.length !== STR.ru.help.length) problems.push('i18n: help lists differ in length');

if (problems.length) {
  console.error(problems.map((p) => '✗ ' + p).join('\n'));
  process.exit(1);
}
console.log(`✓ ${lines.length} CV lines, ${RESULTS.length} results, ${FACTS.length} facts, ${PROJECTS.length} projects, ${SECTIONS.length} sections in 2 languages, ${en.size} interface strings per language`);
