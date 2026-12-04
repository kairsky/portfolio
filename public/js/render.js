// CV sections as terminal output (HTML strings), from data/cv.js only. Pure functions:
// the console prints them in the browser, and scripts/build-static.mjs bakes all seven
// into index.html for visitors without JavaScript and for search engines.
import { CV, RESULTS, FACTS, PROJECTS } from '../data/cv.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pick = (v, lang) => (v && typeof v === 'object' ? v[lang] ?? v.en : v);

export const PS1 = 'visitor@abylai-cv:~$';
export const SECTIONS = ['summary', 'results', 'experience', 'projects', 'skills', 'education', 'contact'];
export const CMD = { summary: 'whoami', results: 'results', experience: 'experience', projects: 'projects', skills: 'skills', education: 'education', contact: 'contact' };
export const FILE = Object.fromEntries(SECTIONS.map((s) => [s, CMD[s] + '.md']));

export const HEAD = {
  summary: { en: 'Abylaikhan Kairkhanov, AI engineer', ru: 'Абылайхан Каирханов, AI-инженер' },
  results: { en: 'Measured results, before and after', ru: 'Результаты в цифрах: до и после' },
  experience: { en: 'Experience since 2022', ru: 'Опыт работы с 2022 года' },
  projects: { en: 'Six systems I built', ru: 'Шесть систем, которые я построил' },
  skills: { en: 'Skills by area', ru: 'Навыки по областям' },
  education: { en: 'Education and courses', ru: 'Образование и курсы' },
  contact: { en: 'Contact: email works best', ru: 'Контакты: лучше всего почта' },
};

const L = {
  now: { en: 'now', ru: 'сейчас' },
  based: { en: 'based', ru: 'где' },
  focus: { en: 'focus', ru: 'фокус' },
  speaks: { en: 'speaks', ru: 'языки' },
  before: { en: 'before', ru: 'до' },
  original: { en: 'original', ru: 'исходно' },
  baseline: { en: 'baseline', ru: 'исходно' },
  scale: { en: 'Scale of the systems', ru: 'Масштаб систем' },
  email: { en: 'email', ru: 'почта' },
  phone: { en: 'phone', ru: 'телефон' },
  cv: { en: 'cv, pdf', ru: 'резюме, pdf' },
  location: { en: 'location', ru: 'город' },
  pdfEn: { en: 'English', ru: 'на английском' },
  pdfRu: { en: 'Russian', ru: 'на русском' },
  emailBtn: { en: 'Email Abylaikhan', ru: 'Написать Абылайхану' },
  also: { en: 'also', ru: 'также' },
  courses: { en: 'courses', ru: 'курсы' },
  focusText: { en: 'RAG and GraphRAG pipelines, self-hosted LLM inference, vector and graph search', ru: 'RAG- и GraphRAG-пайплайны, self-hosted инференс LLM, векторный и графовый поиск' },
};

// Numbers with a unit (60%, 5×, 48 GB, 150 ms, 50,000+) are printed bold, as in a log.
const NUM = /(?<![\p{L}\d.\-])(?:[−+~]|<\s?)?(?:\d{1,3}(?:[,  ]\d{3})+|\d+(?:\.\d+)?)\s?(?:%|×|\+|GB|ГБ|ms|мс)(?![\p{L}\d])/gu;
export function hl(text) {
  const s = String(text ?? '');
  let out = '';
  let last = 0;
  for (const m of s.matchAll(NUM)) {
    out += esc(s.slice(last, m.index)) + '<b>' + esc(m[0]) + '</b>';
    last = m.index + m[0].length;
  }
  return out + esc(s.slice(last));
}

// A citation: the id of the CV line a fact comes from. In the static page it jumps to that
// line; in the terminal the console prints the line instead.
export const cite = (id) => `<a class="cite" href="#l-${esc(id)}" data-cite="${esc(id)}">${esc(id)}</a>`;
const anchor = (o, id) => (o.anchors ? ` id="l-${esc(id)}"` : '');
// A dithered picture; the browser fills the slot (dither.js), the static page leaves it out.
const slot = (name, title, small = false) => `<div class="art-slot" data-art="${esc(name)}" data-title="${esc(title)}"${small ? ' data-small' : ''} aria-hidden="true"></div>`;

function whoami(lang, o) {
  const now = CV.experience[0];
  const langs = CV.skills.find((s) => s.id === 'sk-lang');
  return `<h2>${esc(HEAD.summary[lang])}</h2>
<p class="lead"${anchor(o, 'sum')}>${hl(CV.summary[lang])}</p>
<dl class="kv">
<div><dt>${esc(L.now[lang])}</dt><dd>${esc(now.role[lang])}, ${esc(now.org[lang])} (${esc(now.note[lang])})</dd></div>
<div><dt>${esc(L.focus[lang])}</dt><dd>${esc(L.focusText[lang])}</dd></div>
<div><dt>${esc(L.based[lang])}</dt><dd>${esc(CV.location[lang])}</dd></div>
<div><dt>${esc(L.speaks[lang])}</dt><dd>${esc(langs[lang])}</dd></div>
</dl>
${slot('hardhat', 'abylai.bmp')}`;
}

// Bars are 32 blocks wide at most, drawn to scale from the numbers in the CV.
function abRows(r, lang) {
  const n = (x) => Math.max(1, Math.round(x));
  const tag = pick(r.tag, lang);
  if (r.kind === 'cut') return [
    { k: L.before[lang], n: 32, v: L.baseline[lang], base: true },
    { k: tag, n: n(32 * r.after / r.before), v: r.value },
  ];
  if (r.kind === 'gain') return [
    { k: L.before[lang], n: n(32 * r.before / r.after), v: L.baseline[lang], base: true },
    { k: tag, n: 32, v: r.value },
  ];
  if (r.kind === 'speed') return [
    { k: L.original[lang], n: n(32 * r.before / r.after), v: '1×', base: true },
    { k: tag, n: 32, v: r.value },
  ];
  return [{ k: tag, n: n(32 * r.level / 100), v: r.value }];
}

function results(lang, o) {
  const figs = RESULTS.map((r) => {
    const rows = abRows(r, lang).map((row) => `<div class="ab__row"><span class="ab__label">${esc(row.k)}</span><span class="ab__bar ab__bar--${row.base ? 'b' : 'a'}" style="--n:${row.n}" aria-hidden="true"></span><span class="ab__val">${esc(row.v)}</span></div>`).join('');
    return `<figure class="ab"${anchor(o, r.id)}>
<h3>${esc(r.label[lang])}</h3>
<div class="ab__rows" role="img" aria-label="${esc(r.label[lang] + ': ' + r.value)}">${rows}</div>
<p class="dim">${esc(r.note[lang])} ${cite(r.src)}</p>
</figure>`;
  }).join('\n');
  const facts = FACTS.map((f) => `<div><dt>${esc(lang === 'ru' && f.valueRu ? f.valueRu : pick(f.value, lang))}</dt><dd>${esc(f.label[lang])} ${cite(f.src)}</dd></div>`).join('');
  return `<h2>${esc(HEAD.results[lang])}</h2>
${figs}
<h3 class="span">${esc(L.scale[lang])}</h3>
<dl class="kv kv--facts">${facts}</dl>`;
}

const JOB_ART = { dan: ['tower', 'dan.bmp'], ftt: ['gpu', 'ftt.bmp'], fcb: ['ledger', 'fcb.bmp'], qush: ['ball', 'qush.bmp'] };

function experience(lang, o) {
  const jobs = CV.experience.map((j) => {
    const art = JOB_ART[j.id];
    return `<section class="job"${o.anchors ? ` id="job-${esc(j.id)}"` : ''}>
<header class="job__head">
<h3>${esc(j.org[lang])}</h3>
<p class="job__meta">${esc(j.period[lang])}</p>
${art ? slot(art[0], art[1], true) : ''}
</header>
<div class="job__roles">
<h4>${esc(j.role[lang])}${j.note ? ` <span>${esc(j.note[lang])}</span>` : ''}</h4>
<ul>${j.bullets.map((b) => `<li${anchor(o, b.id)}>${hl(b[lang])}</li>`).join('')}</ul>
</div>
</section>`;
  }).join('\n');
  return `<h2>${esc(HEAD.experience[lang])}</h2>
<div class="jobs">${jobs}</div>`;
}

function projects(lang, o) {
  const items = PROJECTS.map((p) => {
    const job = CV.experience.find((j) => j.id === p.job);
    return `<section class="job"${o.anchors ? ` id="${esc(p.id)}"` : ''}>
<header class="job__head"><h3>${esc(p.name[lang])}</h3><p class="job__meta">${esc(job.org[lang])} · ${esc(job.period[lang])}</p></header>
<div class="job__roles"><p>${hl(p.text[lang])} <span class="cites">${p.src.map(cite).join(' ')}</span></p></div>
</section>`;
  }).join('\n');
  return `<h2>${esc(HEAD.projects[lang])}</h2>
<div class="jobs">${items}</div>`;
}

function skills(lang, o) {
  const rows = CV.skills.map((s) => `<div${anchor(o, s.id)}><dt>${esc(s.label[lang].toLowerCase())}</dt><dd>${esc(s[lang])}</dd></div>`).join('');
  return `<h2>${esc(HEAD.skills[lang])}</h2>
<dl class="kv">${rows}</dl>`;
}

function education(lang, o) {
  const e = CV.education;
  const [degree, extra, courses] = e.lines;
  return `<h2>${esc(HEAD.education[lang])}</h2>
<dl class="kv">
<div${anchor(o, degree.id)}><dt>${esc(e.year)}</dt><dd><b>${esc(e.school[lang])}</b>, ${esc(e.place[lang])}. ${esc(degree[lang])}</dd></div>
<div${anchor(o, extra.id)}><dt>${esc(L.also[lang])}</dt><dd>${esc(extra[lang])}</dd></div>
<div${anchor(o, courses.id)}><dt>${esc(L.courses[lang])}</dt><dd>${esc(courses[lang].replace(/^(Courses|Курсы):\s*/, ''))}</dd></div>
</dl>
${slot('cap', 'aitu.bmp')}`;
}

function contact(lang, o) {
  const c = CV.contact;
  return `<h2>${esc(HEAD.contact[lang])}</h2>
<dl class="kv"${anchor(o, 'contact')}>
<div><dt>${esc(L.email[lang])}</dt><dd><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></dd></div>
<div><dt>${esc(L.phone[lang])}</dt><dd><a href="tel:${esc(c.phoneHref)}">${esc(c.phone)}</a></dd></div>
<div><dt>linkedin</dt><dd><a href="https://www.${esc(c.linkedin)}" target="_blank" rel="noopener">${esc(c.linkedin)}</a></dd></div>
<div><dt>github</dt><dd><a href="https://${esc(c.github)}" target="_blank" rel="noopener">${esc(c.github)}</a></dd></div>
<div><dt>${esc(L.cv[lang])}</dt><dd><a href="${esc(c.pdf.en)}" target="_blank" rel="noopener">${esc(L.pdfEn[lang])}</a> · <a href="${esc(c.pdf.ru)}" target="_blank" rel="noopener">${esc(L.pdfRu[lang])}</a></dd></div>
<div><dt>${esc(L.location[lang])}</dt><dd>${esc(CV.location[lang])}</dd></div>
</dl>
<p><a class="btn" href="mailto:${esc(c.email)}">${esc(L.emailBtn[lang])}</a></p>
${slot('astana', 'astana.bmp')}`;
}

const RENDER = { summary: whoami, results, experience, projects, skills, education, contact };

// The body of one section (heading and content, no command line).
export function renderSection(name, lang, opts = {}) { return RENDER[name](lang, opts); }

// All seven sections as they would print in the terminal, with anchors for citations.
export function renderCV(lang = 'en') {
  return SECTIONS.map((s) => `<article class="out" id="${s}" data-out="${s}">
<p class="cmdline"><span class="ps1">${PS1}</span> ${CMD[s]}</p>
${RENDER[s](lang, { anchors: true })}
</article>`).join('\n');
}
