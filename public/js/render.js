// CV sections as HTML strings, from data/cv.js only. Pure functions: the browser
// uses them when the language changes, scripts/build-static.mjs bakes the English
// version into index.html so the CV reads without JavaScript and for search engines.
import { CV, RESULTS, FACTS } from '../data/cv.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pick = (v, lang) => (v && typeof v === 'object' ? v[lang] ?? v.en : v);

export const HEAD = {
  summary: { en: 'Summary', ru: 'Профиль' },
  results: { en: 'Measured results', ru: 'Результаты в цифрах' },
  experience: { en: 'Experience', ru: 'Опыт работы' },
  skills: { en: 'Skills and languages', ru: 'Навыки и языки' },
  education: { en: 'Education', ru: 'Образование' },
  contact: { en: 'Contact', ru: 'Контакты' },
};

const L = {
  source: { en: 'Source line', ru: 'Строка-источник' },
  present: { en: 'now', ru: 'сейчас' },
  email: { en: 'Email', ru: 'Почта' },
  phone: { en: 'Phone', ru: 'Телефон' },
  pdf: { en: 'CV as PDF', ru: 'Резюме в PDF' },
  pdfEn: { en: 'English', ru: 'на английском' },
  pdfRu: { en: 'Russian', ru: 'на русском' },
  scale: { en: 'Scale', ru: 'Масштаб' },
};

// A cited line: the id is printed like a clause number and is the anchor citations jump to.
function line(id, text, tag = 'li') {
  return `<${tag} class="ln" id="l-${esc(id)}" data-id="${esc(id)}"><span class="ln-t">${esc(text)}</span> <a class="ln-id" href="#l-${esc(id)}" aria-label="${esc(id)}">${esc(id)}</a></${tag}>`;
}

export function renderSummary(lang) {
  const c = CV.contact;
  return `<section class="sec" id="summary" data-sec="summary" aria-labelledby="h-summary">
  <h2 id="h-summary">${esc(HEAD.summary[lang])}</h2>
  ${line(CV.summary.id, CV.summary[lang], 'p')}
  <dl class="kv">
    <div><dt>${lang === 'ru' ? 'Где' : 'Based'}</dt><dd>${esc(CV.location[lang])}</dd></div>
    <div><dt>${lang === 'ru' ? 'Сейчас' : 'Now'}</dt><dd>${esc(CV.experience[0].role[lang])}, ${esc(CV.experience[0].org[lang])}</dd></div>
    <div><dt>${lang === 'ru' ? 'Языки' : 'Speaks'}</dt><dd>${esc(CV.skills.find((s) => s.id === 'sk-lang')[lang])}</dd></div>
    <div><dt>${esc(L.email[lang])}</dt><dd><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></dd></div>
  </dl>
</section>`;
}

function bar(r) {
  if (r.kind === 'cut' || r.kind === 'gain') {
    const max = Math.max(r.before, r.after);
    return `<span class="bars" aria-hidden="true"><span class="bar bar-b" style="--w:${(r.before / max * 100).toFixed(1)}"></span><span class="bar bar-a" style="--w:${(r.after / max * 100).toFixed(1)}"></span></span>`;
  }
  if (r.kind === 'speed') {
    return `<span class="bars" aria-hidden="true"><span class="bar bar-b" style="--w:${(r.before / r.after * 100).toFixed(1)}"></span><span class="bar bar-a" style="--w:100"></span></span>`;
  }
  return '';
}

export function renderResults(lang) {
  const rows = RESULTS.map((r) => `<li class="res" id="l-${esc(r.id)}" data-kind="${esc(r.kind)}" data-src="${esc(r.src)}">
    <span class="res-v">${esc(r.value)}</span>
    <span class="res-l">${esc(r.label[lang])}${r.sub ? ' <span class="res-sub">' + esc(r.sub[lang]) + '</span>' : ''}</span>
    ${bar(r)}
    <span class="res-n">${esc(r.note[lang])} <a class="cite" href="#l-${esc(r.src)}" data-cite="${esc(r.src)}" title="${esc(L.source[lang])}">${esc(r.src)}</a></span>
  </li>`).join('\n');
  const facts = FACTS.map((f) => `<li class="fact"><span class="fact-v">${esc(lang === 'ru' && f.valueRu ? f.valueRu : pick(f.value, lang))}</span> <span class="fact-l">${esc(f.label[lang])}</span> <a class="cite" href="#l-${esc(f.src)}" data-cite="${esc(f.src)}">${esc(f.src)}</a></li>`).join('\n');
  return `<section class="sec" id="results" data-sec="results" aria-labelledby="h-results">
  <h2 id="h-results">${esc(HEAD.results[lang])}</h2>
  <ul class="results">${rows}</ul>
  <h3 class="sub-h">${esc(L.scale[lang])}</h3>
  <ul class="facts">${facts}</ul>
</section>`;
}

export function renderExperience(lang) {
  const jobs = CV.experience.map((j) => `<article class="job" id="job-${esc(j.id)}" data-job="${esc(j.id)}">
    <header class="job-h">
      <h3><span class="job-org">${esc(j.org[lang])}</span> <span class="job-role">${esc(j.role[lang])}</span></h3>
      <p class="job-meta"><time datetime="${esc(j.start)}">${esc(j.period[lang])}</time>${j.note ? ' <span class="job-note">' + esc(j.note[lang]) + '</span>' : ''}</p>
    </header>
    <ul class="lines">${j.bullets.map((b) => line(b.id, b[lang])).join('')}</ul>
  </article>`).join('\n');
  return `<section class="sec" id="experience" data-sec="experience" aria-labelledby="h-experience">
  <h2 id="h-experience">${esc(HEAD.experience[lang])}</h2>
  ${jobs}
</section>`;
}

export function renderSkills(lang) {
  const rows = CV.skills.map((s) => `<div class="skill" id="l-${esc(s.id)}" data-id="${esc(s.id)}"><dt>${esc(s.label[lang])}</dt><dd><span class="ln-t">${esc(s[lang])}</span> <a class="ln-id" href="#l-${esc(s.id)}">${esc(s.id)}</a></dd></div>`).join('');
  return `<section class="sec" id="skills" data-sec="skills" aria-labelledby="h-skills">
  <h2 id="h-skills">${esc(HEAD.skills[lang])}</h2>
  <dl class="skills">${rows}</dl>
</section>`;
}

export function renderEducation(lang) {
  const e = CV.education;
  return `<section class="sec" id="education" data-sec="education" aria-labelledby="h-education">
  <h2 id="h-education">${esc(HEAD.education[lang])}</h2>
  <article class="job" data-job="edu">
    <header class="job-h"><h3><span class="job-org">${esc(e.school[lang])}</span></h3><p class="job-meta"><time datetime="${esc(e.year)}">${esc(e.year)}</time> <span class="job-note">${esc(e.place[lang])}</span></p></header>
    <ul class="lines">${e.lines.map((l) => line(l.id, l[lang])).join('')}</ul>
  </article>
</section>`;
}

export function renderContact(lang) {
  const c = CV.contact;
  return `<section class="sec" id="contact" data-sec="contact" aria-labelledby="h-contact">
  <h2 id="h-contact">${esc(HEAD.contact[lang])}</h2>
  <dl class="kv contact" id="l-contact" data-id="contact">
    <div><dt>${esc(L.email[lang])}</dt><dd><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></dd></div>
    <div><dt>${esc(L.phone[lang])}</dt><dd><a href="tel:${esc(c.phoneHref)}">${esc(c.phone)}</a></dd></div>
    <div><dt>LinkedIn</dt><dd><a href="https://www.${esc(c.linkedin)}" rel="noopener" target="_blank">${esc(c.linkedin)}</a></dd></div>
    <div><dt>GitHub</dt><dd><a href="https://${esc(c.github)}" rel="noopener" target="_blank">${esc(c.github)}</a></dd></div>
    <div><dt>${esc(L.pdf[lang])}</dt><dd><a href="${esc(c.pdf.en)}" target="_blank" rel="noopener">${esc(L.pdfEn[lang])}</a> · <a href="${esc(c.pdf.ru)}" target="_blank" rel="noopener">${esc(L.pdfRu[lang])}</a></dd></div>
  </dl>
</section>`;
}

export const SECTIONS = ['summary', 'results', 'experience', 'skills', 'education', 'contact'];
const RENDER = { summary: renderSummary, results: renderResults, experience: renderExperience, skills: renderSkills, education: renderEducation, contact: renderContact };

export function renderSection(name, lang) { return RENDER[name](lang); }
export function renderCV(lang) { return SECTIONS.map((s) => RENDER[s](lang)).join('\n'); }
