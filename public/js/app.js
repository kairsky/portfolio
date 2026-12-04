// Page glue: language, theme, the question console, the drawing and the CV sheets.
import { STR, initialLang, saveLang } from './i18n.js';
import { CV, RESULTS, FACTS } from '../data/cv.js';
import { renderSection, renderCV, SECTIONS } from './render.js';
import { createConsole } from './console.js';
import { createScene } from './scene.js';
import { probe, LINES } from './answer.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const doc = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

let lang = initialLang();
let source = 'checking';

const path = (obj, key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
const t = (key) => (key === 'name' || key === 'short' ? CV[key][lang] : path(STR[lang], key));

// which floor of the drawing a cited CV line belongs to
const SECTION_OF = new Map(LINES.map((l) => [l.id, l.section]));
const RESULT_SRC = new Set([...RESULTS, ...FACTS].map((r) => r.src));
function sectionsFor(ids) {
  const out = new Set();
  for (const id of ids) {
    if (SECTION_OF.has(id)) out.add(SECTION_OF.get(id));
    if (RESULT_SRC.has(id)) out.add('results');
  }
  return [...out];
}
const COUNTS = Object.fromEntries(SECTIONS.map((s) => [s, s === 'results' ? RESULTS.length + FACTS.length : LINES.filter((l) => l.section === s).length]));

// ---------- theme: white paper or cyanotype ----------
const THEME_KEY = 'ak-theme';
function currentTheme() {
  if (doc.dataset.theme === 'light' || doc.dataset.theme === 'dark') return doc.dataset.theme;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function setTheme(v, save) {
  doc.dataset.theme = v;
  $('[data-theme-toggle]')?.setAttribute('aria-pressed', String(v === 'dark'));
  $$('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', v === 'dark' ? '#0c2a4d' : '#ffffff'));
  if (save) try { localStorage.setItem(THEME_KEY, v); } catch {}
}

// ---------- the question console ----------
function sectionNode(name) {
  // the console gets a copy of the section without ids, so the CV sheets below keep the anchors
  const tpl = document.createElement('template');
  tpl.innerHTML = renderSection(name, lang);
  tpl.content.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  tpl.content.querySelectorAll('[aria-labelledby]').forEach((el) => el.removeAttribute('aria-labelledby'));
  const wrap = document.createElement('div');
  wrap.className = 'out-sec';
  wrap.append(tpl.content);
  return wrap;
}

const con = createConsole({
  root: $('#ask'),
  getLang: () => lang,
  setLang: (l) => setLang(l),
  onSection: sectionNode,
  onCite: (id) => jumpTo(id),
  onEvent,
  reduced,
});

// ---------- the drawing ----------
const scene = createScene({
  svg: $('[data-scene]'),
  labels: $('.floors'),
  live: $('[data-scene-live]'),
  t,
  getLang: () => lang,
  reduced,
  onBuilt: () => setSheet(),
  onComplete: () => finished(),
});
scene.setCounts(COUNTS);
scene.prebuild(['education']); // the foundation is poured before the visitor arrives

function onEvent(type, info) {
  if (type === 'section') { scene.show(info.name); setSheet(); }
  else if (type === 'ask') scene.busy(true);
  else if (type === 'answered') {
    scene.busy(false);
    if (info.source) setSource(info.source);
    scene.inspect(sectionsFor(info.cites || []));
  } else if (type === 'failed') scene.busy(false);
  else if (type === 'check') scene.inspect(sectionsFor(info.cites || []), { build: false });
}

for (const b of $$('.floors [data-sec]')) {
  b.addEventListener('click', () => {
    const sec = b.dataset.sec;
    if (!scene.isBuilt(sec)) scene.show(sec);
    con.exec(sec);
  });
}

function setSheet() {
  const cell = $('[data-tb-sheet]');
  if (cell) cell.textContent = String(scene.builtCount());
}

function finished() {
  // the visitor checked every floor: the title block's Checked cell is signed by them
  const cell = $('[data-i18n="ui.tb.checker"]');
  if (cell) { cell.dataset.i18n = 'ui.tb.you'; cell.textContent = t('ui.tb.you'); cell.classList.add('tb-you'); }
  const p = document.createElement('p');
  p.className = 'done';
  p.append(t('ui.done') + ' ');
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'help-c';
  b.dataset.run = 'hire';
  b.textContent = 'hire';
  p.append(b);
  con.print(p);
}

// ---------- citations: jump to the line in the CV sheets and mark it ----------
const back = $('[data-back]');
function jumpTo(id) {
  const el = document.getElementById('l-' + id);
  if (!el) return;
  el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
  el.classList.remove('is-hit');
  void el.offsetWidth;
  el.classList.add('is-hit');
  clearTimeout(el._hit);
  el._hit = setTimeout(() => el.classList.remove('is-hit'), 2800);
  if (back) back.hidden = false;
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#l-"]');
  if (!a || e.defaultPrevented) return; // the console already handled its own citation chips
  e.preventDefault();
  jumpTo(a.getAttribute('href').slice(3));
});
back?.addEventListener('click', () => {
  $('#ask').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
  back.hidden = true;
  con.focus();
});
new IntersectionObserver((entries) => {
  if (back && entries.some((en) => en.isIntersecting)) back.hidden = true;
}, { threshold: 0.35 }).observe($('.hero'));

// ---------- language ----------
function setSource(s) {
  source = s;
  const el = $('[data-src]');
  if (!el) return;
  el.dataset.state = s;
  el.textContent = t('ui.src.' + s) || '';
}

function renderSugg() {
  const box = $('[data-sugg]');
  const chip = (text, run, cls = 'chip') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = text;
    b.addEventListener('click', () => con.exec(run));
    return b;
  };
  box.replaceChildren(...t('ui.sugg').map((q) => chip(q, q)), chip(t('ui.checkChip'), 'check', 'chip chip-alt'));
}

function renderSheets(fresh) {
  const body = $('[data-cv]');
  if (fresh) body.innerHTML = renderCV(lang); // trusted: built from data/cv.js by render.js, every value escaped
  $$('.sec', body).forEach((sec, i) => {
    const h = sec.querySelector('h2');
    if (h) h.dataset.n = String(i + 1).padStart(2, '0');
  });
}

function applyText() {
  doc.lang = lang;
  document.title = t('ui.title');
  for (const el of $$('[data-i18n]')) {
    const v = t(el.dataset.i18n);
    if (typeof v === 'string') el.textContent = v;
  }
  for (const el of $$('[data-i18n-aria]')) {
    const v = t(el.dataset.i18nAria);
    if (typeof v === 'string') el.setAttribute('aria-label', v);
  }
  for (const b of $$('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
  const pdf = $('[data-pdf]');
  if (pdf) pdf.href = CV.contact.pdf[lang];
  const tb = $('[data-theme-toggle]');
  if (tb) { tb.setAttribute('aria-label', t('ui.theme')); tb.title = t('ui.theme'); }
  renderSugg();
  setSource(source);
}

function setLang(l) {
  if (l !== 'en' && l !== 'ru') return;
  const changed = l !== lang;
  lang = l;
  saveLang(l);
  applyText();
  if (changed) {
    renderSheets(true);
    con.relabel();
    scene.setLang(l);
  }
}

for (const b of $$('[data-lang]')) b.addEventListener('click', () => setLang(b.dataset.lang));
$('[data-theme-toggle]')?.addEventListener('click', () => setTheme(currentTheme() === 'dark' ? 'light' : 'dark', true));

// "/" focuses the console from anywhere on the page
document.addEventListener('keydown', (e) => {
  if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) return;
  e.preventDefault();
  con.focus();
});

// ---------- start ----------
setTheme(currentTheme(), false);
applyText();
renderSheets(lang !== 'en' || !$('[data-cv] .sec'));
if (lang !== 'en') { con.relabel(); scene.setLang(lang); }
setSheet();
con.intro();
setSource('checking');
probe().then(setSource);
setTimeout(() => {
  if (!scene.isBuilt('summary')) scene.show('summary');
  con.exec('summary');
}, reduced ? 0 : 650);
