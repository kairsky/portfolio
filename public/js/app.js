// Page glue: language, the section cards, the terminal, the engineer on the stage, the snow.
import { STR, initialLang, saveLang } from './i18n.js';
import { CV } from '../data/cv.js';
import { SECTIONS, CMD } from './render.js';
import { createConsole } from './console.js';
import { probe } from './answer.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const doc = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(max-width: 760px)');

// The drawn parts load on their own: if one of them fails, the CV still works.
const [pixel, dither, drawn] = await Promise.all([
  import('./pixel.js').catch((e) => { console.warn('pixel.js', e); return null; }),
  import('./dither.js').catch((e) => { console.warn('dither.js', e); return null; }),
  import('./mascot.js').catch((e) => { console.warn('mascot.js', e); return null; }),
]);

let lang = initialLang();
let source = 'checking';
const S = () => STR[lang];
const t = (key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), STR[lang]);

// ---------- cards ----------
const cards = new Map($$('.target').map((a) => [a.dataset.sec, a]));
if (pixel) {
  for (const span of $$('[data-icon]')) {
    if (!span.querySelector('svg')) span.innerHTML = pixel.iconSVG(span.dataset.icon); // trusted: built by pixel.js
  }
}
function setLive(sec) {
  for (const [name, card] of cards) {
    card.classList.toggle('is-live', name === sec);
    if (name === sec) card.setAttribute('aria-current', 'true');
    else card.removeAttribute('aria-current');
  }
}
function bonk(card) {
  if (!card || reduced) return;
  card.classList.remove('is-shake');
  void card.offsetWidth;
  card.classList.add('is-shake');
}

// ---------- the engineer on the stage ----------
let mascot = null;
try {
  if (drawn) {
    mascot = drawn.createMascot({
      field: $('.field'),
      stage: $('[data-stage]'),
      canvas: $('[data-stage-canvas]'),
      hit: $('[data-hit]'),
      bubble: $('[data-bubble]'),
      ambient: $('[data-ambient]'),
      reduced,
      lines: () => {
        const m = S().mascot;
        return { hi: m.hi, startle: m.startle, comeBack: m.comeBack, think: m.think, sleep: m.sleep };
      },
      onTalk: () => talkMenu(),
    });
  }
} catch (err) {
  console.warn('mascot', err);
  mascot = null;
}
if (!mascot) $('[data-hit]')?.setAttribute('hidden', '');
const restingActivity = () => (phone.matches ? 'type' : 'idle');
const readingTime = (text) => Math.min(9000, 2400 + String(text).length * 45);
function say(text, opts = {}) { if (mascot) mascot.say(text, { ms: readingTime(text), ...opts }); }

function talkMenu() {
  if (!mascot) return;
  const m = S().mascot;
  const answer = (key) => ({ label: m.menu[key], onPick: () => say(m.answers[key]) });
  mascot.say(m.ask, {
    talk: true,
    options: [
      { label: m.menu.own, onPick: () => { say(m.answers.own); con.focus(); } },
      answer('what'), answer('best'), answer('gpu'), answer('study'), answer('reach'),
      { label: m.menu.bye, onPick: () => say(m.answers.bye, { ms: 2400 }) },
    ],
  });
}

// ---------- the terminal ----------
function decorate(art) {
  const slots = $$('.art-slot', art);
  if (!slots.length) return false;
  if (!dither) { slots.forEach((s) => s.remove()); return false; }
  let made = 0;
  for (const slot of slots) {
    try {
      const fig = dither.artWindow(slot.dataset.art, { title: slot.dataset.title, small: 'small' in slot.dataset, reduced });
      fig.setAttribute('aria-hidden', 'true');
      slot.replaceWith(fig);
      made++;
    } catch (err) {
      console.warn('artWindow', err);
      slot.remove();
    }
  }
  return made > 0;
}

const SNOW_KEY = 'ak-snow';
const con = createConsole({
  root: $('#term'),
  getLang: () => lang,
  setLang: (l) => setLang(l),
  onEvent,
  decorate,
  banner: pixel ? (lines) => pixel.bannerSVG(lines) : null,
  actions: {
    snow: () => {
      if (!mascot) return null;
      const on = mascot.snow();
      try { localStorage.setItem(SNOW_KEY, on ? 'on' : 'off'); } catch {}
      return on;
    },
    talk: () => talkMenu(),
  },
  reduced,
});

// ---------- sections: card click → the engineer runs there, fires, the terminal types ----------
const seen = new Set();
let allRead = false;
let running = false;

async function openSection(sec) {
  const card = cards.get(sec);
  setLive(sec);
  if (mascot && !reduced && card) {
    try {
      await mascot.goTo(card);
      await mascot.fireAt(card);
    } catch (err) { console.warn('mascot', err); }
  }
  bonk(card);
  await con.exec(CMD[sec], { via: 'card' });
}
for (const [sec, card] of cards) {
  card.addEventListener('click', (e) => {
    e.preventDefault();
    if (running) return;
    running = true;
    openSection(sec).finally(() => { running = false; });
  });
}

function markSeen(sec) {
  seen.add(sec);
  cards.get(sec)?.classList.add('is-hit');
  if (allRead || seen.size < SECTIONS.length) return false;
  allRead = true;
  const m = S().mascot;
  const p = document.createElement('p');
  p.append(m.allRead + ' ');
  const a = document.createElement('a');
  a.className = 'btn';
  a.href = 'mailto:' + CV.contact.email;
  a.textContent = S().email;
  p.append(a);
  setTimeout(() => {
    con.print(p, 'out--done');
    if (mascot) mascot.cheer().catch(() => {}).then(() => say(m.allRead, { ms: 7000 }));
  }, reduced ? 0 : 900);
  return true;
}

let typingTimer = 0;
function onEvent(type, info) {
  if (type === 'section') {
    setLive(info.name);
    const last = markSeen(info.name);
    if (info.via === 'start' || last) return;
    const card = cards.get(info.name);
    if (info.via !== 'card' && mascot && !reduced && card) {
      mascot.goTo(card).then(() => mascot.fireAt(card)).then(() => bonk(card)).catch(() => {});
    } else if (info.via !== 'card') bonk(card);
    say(S().mascot.quips[info.name]);
  } else if (type === 'typing') {
    if (!mascot) return;
    mascot.wake();
    mascot.setActivity('read');
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => mascot.setActivity(restingActivity()), 2600);
  } else if (type === 'blur') {
    if (mascot) { clearTimeout(typingTimer); mascot.setActivity(restingActivity()); }
  } else if (type === 'ask') {
    if (mascot) { clearTimeout(typingTimer); mascot.wake(); mascot.setActivity('type'); }
  } else if (type === 'answered') {
    if (info.source) setSource(info.source);
    if (mascot) { mascot.setActivity(restingActivity()); say(S().mascot.answered, { ms: 2600 }); }
  } else if (type === 'failed') {
    if (mascot) mascot.setActivity(restingActivity());
  }
}

// ---------- language ----------
function setSource(s) {
  source = s;
  const el = $('[data-src]');
  if (el) { el.dataset.state = s; el.textContent = t('src.' + s) || ''; }
}
function applyText() {
  doc.lang = lang;
  document.title = t('title');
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
  setSource(source);
}
function setLang(l) {
  if (l !== 'en' && l !== 'ru') return;
  lang = l;
  saveLang(l);
  applyText();
  con.relabel();
}
for (const b of $$('[data-lang]')) {
  b.addEventListener('click', () => { if (b.dataset.lang !== lang) con.exec('lang ' + b.dataset.lang); });
}

// ---------- keyboard ----------
document.addEventListener('keydown', (e) => {
  mascot?.wake();
  if (e.key === 'Escape' && mascot) { mascot.hush(); return; }
  if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) return;
  e.preventDefault();
  con.focus();
});

// ---------- start ----------
applyText();
if (lang !== 'en') con.relabel();
try { if (mascot && localStorage.getItem(SNOW_KEY) === 'off') mascot.snow(false); } catch {}
con.welcome();
setSource('checking');
probe().then(setSource);
setLive('summary');
setTimeout(() => con.exec('whoami', { via: 'start', scroll: false, auto: true }), reduced ? 0 : 700);
setTimeout(() => say(S().mascot.hi, { ms: 5200 }), reduced ? 200 : 2600);
