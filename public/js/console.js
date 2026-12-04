// The CV terminal. Commands print CV sections; anything else is a question answered from
// the CV with citations, with a live trace of the answer pipeline. DOM only: the page
// passes the elements and hooks for the character, the pictures and the snow.
import { ask, INDEX, LINES } from './answer.js';
import { splitCited, checkVacancy } from './rag.js';
import { STR } from './i18n.js';
import { CV } from '../data/cv.js';
import { renderSection, SECTIONS, CMD, FILE, PS1 } from './render.js';

const ALIASES = {
  summary: ['whoami', 'summary', 'about', 'me', 'кто', 'профиль', 'о себе', 'обо мне'],
  results: ['results', 'result', 'metrics', 'numbers', 'результаты', 'цифры'],
  experience: ['experience', 'exp', 'work', 'jobs', 'опыт', 'работа'],
  projects: ['projects', 'project', 'proj', 'portfolio', 'проекты'],
  skills: ['skills', 'skill', 'stack', 'навыки', 'стек'],
  education: ['education', 'edu', 'study', 'образование', 'учёба', 'учеба'],
  contact: ['contact', 'contacts', 'контакты', 'связь'],
};
const SPIN = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
const GLYPH = { done: '✓', run: '›', fail: '✗', skip: '–' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
// elements that print one after another, 45 ms apart, like lines arriving in a terminal
const STAGGER = ':scope > :not(.cmdline), .jobs > .job, .job__roles > *, .job__roles li, .kv > div, .ab__row, .tips > li, .helpgrid > *';

export function createConsole({ root, getLang, setLang, onEvent = () => {}, decorate = () => false, banner = null, actions = {}, reduced = false }) {
  const scroller = root.querySelector('[data-con-scroll]');
  const log = root.querySelector('[data-con-log]');
  const form = root.querySelector('[data-con-form]');
  const input = root.querySelector('[data-con-input]');
  const status = root.querySelector('[data-con-status]');
  const S = () => STR[getLang()];
  const past = [];
  let pIdx = 0;
  const chat = [];
  let pending = null;
  const cmds = new Map();

  const reg = (names, fn) => names.forEach((n) => cmds.set(n, fn));
  for (const [sec, names] of Object.entries(ALIASES)) reg(names, (raw, arg, o) => section(sec, raw, o));
  reg(['help', 'h', '?', 'commands', 'man', 'помощь', 'команды'], (raw) => help(raw));
  reg(['ls', 'dir', 'll'], (raw) => ls(raw));
  reg(['clear', 'cls', 'reset', 'очистить'], () => { log.replaceChildren(); });
  reg(['cv', 'pdf', 'resume', 'резюме'], (raw) => pdf(raw));
  reg(['check', 'vacancy', 'job', 'jd', 'вакансия', 'сверить'], (raw) => vacancy(raw));
  reg(['hire', 'нанять'], (raw) => hire(raw));
  reg(['email', 'mail', 'почта', 'написать'], (raw, arg, o) => email(raw, o));
  reg(['linkedin'], (raw, arg, o) => openLink(raw, 'https://www.' + CV.contact.linkedin, CV.contact.linkedin, o));
  reg(['github', 'gh'], (raw, arg, o) => openLink(raw, 'https://' + CV.contact.github, CV.contact.github, o));
  reg(['snow', 'снег'], (raw) => snow(raw));
  reg(['talk', 'chat', 'поговорить', 'говорить'], (raw) => talk(raw));
  reg(['ifc'], (raw) => ifc(raw));
  reg(['lang', 'язык'], (raw, arg) => language(raw, arg));
  reg(['en', 'eng', 'english'], (raw) => language(raw, 'en'));
  reg(['ru', 'rus', 'рус', 'русский'], (raw) => language(raw, 'ru'));
  reg(['source', 'src', 'grep'], (raw, arg) => source(raw, arg));

  // ---------- printing ----------
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function block(cmd, cls = '') {
    const art = el('article', 'out' + (cls ? ' ' + cls : ''));
    if (cmd != null) {
      const p = el('p', 'cmdline');
      p.append(el('span', 'ps1', PS1), ' ' + cmd);
      art.append(p);
    }
    log.append(art);
    while (log.children.length > 40) log.firstElementChild.remove();
    return art;
  }
  // Brings a new entry's command line to the top of the log (as far as the content allows).
  function show(art, o = {}) {
    if (o.scroll === false) return;
    requestAnimationFrame(() => {
      if (!art.isConnected) return;
      scroller.scrollTo({ top: Math.max(0, art.offsetTop - 14), behavior: reduced ? 'auto' : 'smooth' });
    });
  }
  function stagger(art) {
    if (reduced) return;
    let i = 0;
    for (const n of art.querySelectorAll(STAGGER)) {
      n.classList.add('rv');
      n.style.setProperty('--i', Math.min(i++, 48));
    }
  }
  function spinner(host, text) {
    const p = el('p', 'spin', SPIN[0] + ' ' + text);
    host.append(p);
    let i = 0;
    const t = reduced ? 0 : setInterval(() => { i = (i + 1) % SPIN.length; p.textContent = SPIN[i] + ' ' + text; }, 80);
    let done = false;
    return () => { if (done) return; done = true; clearInterval(t); p.remove(); };
  }
  // Types the text nodes of an element out, a few characters per frame, behind a block cursor.
  async function stream(node, delay = 0) {
    if (reduced) return;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    const full = texts.map((t) => t.nodeValue);
    texts.forEach((t) => { t.nodeValue = ''; });
    node.classList.add('is-stream');
    if (delay) await wait(delay);
    for (let k = 0; k < texts.length; k++) {
      for (let c = 4; c < full[k].length; c += 4) {
        if (!node.isConnected) return;
        texts[k].nodeValue = full[k].slice(0, c);
        await frame();
      }
      texts[k].nodeValue = full[k];
    }
    node.classList.remove('is-stream');
  }
  function announce(text) {
    if (!status) return;
    status.textContent = '';
    setTimeout(() => { status.textContent = text; }, 30);
  }
  function citeChip(id) {
    const line = INDEX.byId.get(id);
    const b = el('button', 'cite', id);
    b.type = 'button';
    b.dataset.cite = id;
    b.title = line ? line[getLang()] : S().noCite;
    return b;
  }
  function link(text, href, blank = true) {
    const a = el('a', '', text);
    a.href = href;
    if (blank) { a.target = '_blank'; a.rel = 'noopener'; }
    return a;
  }

  // ---------- commands ----------
  async function section(name, raw, o = {}) {
    const art = block(raw);
    art.dataset.out = name;
    art.classList.add('is-wait');
    const stop = spinner(art, S().reading(FILE[name]));
    show(art, o);
    if (!reduced) await wait(o.fast ? 160 : 360 + Math.random() * 260);
    stop();
    art.insertAdjacentHTML('beforeend', renderSection(name, getLang())); // trusted: render.js escapes every value
    const hasArt = !!art.querySelector(':scope > .art-slot');
    if (decorate(art) && hasArt) art.classList.add('has-art');
    art.classList.remove('is-wait');
    stagger(art);
    const lead = art.querySelector(':scope > .lead');
    if (lead) stream(lead, 2 * 45);
    const h = art.querySelector('h2');
    if (h) announce(h.textContent);
    onEvent('section', { name, via: o.via || 'command' });
    show(art, o);
  }

  function help(raw) {
    const art = block(raw);
    const grid = el('div', 'helpgrid');
    for (const [c, d] of S().help) {
      if (c.startsWith('(')) grid.append(el('span', 'helpgrid__any', c));
      else {
        const b = el('button', '', c);
        b.type = 'button';
        b.dataset.run = c;
        grid.append(b);
      }
      grid.append(el('span', '', d));
    }
    art.append(grid);
    stagger(art);
    show(art);
  }

  function ls(raw) {
    const art = block(raw);
    const p = el('p', 'files');
    for (const s of SECTIONS) {
      const b = el('button', '', FILE[s]);
      b.type = 'button';
      b.dataset.run = CMD[s];
      p.append(b);
    }
    p.append(link('cv-en.pdf', CV.contact.pdf.en), link('cv-ru.pdf', CV.contact.pdf.ru));
    art.append(p);
    show(art);
  }

  function pdf(raw) {
    const art = block(raw);
    const p = el('p', '', S().pdfLine + ' ');
    p.append(link(S().pdfEn, CV.contact.pdf.en), ' · ', link(S().pdfRu, CV.contact.pdf.ru));
    art.append(p);
    onEvent('pdf', {});
    show(art);
  }

  function hire(raw) {
    const art = block(raw);
    art.append(el('p', '', S().hire));
    const p = el('p');
    const a = link(S().email, 'mailto:' + CV.contact.email, false);
    a.className = 'btn';
    p.append(a);
    art.append(p);
    onEvent('hire', {});
    show(art);
  }

  function sudoHire(raw, o = {}) {
    const art = block(raw);
    art.append(el('p', '', S().sudoHire));
    const p = el('p');
    p.append(link(CV.contact.email, 'mailto:' + CV.contact.email, false));
    art.append(p);
    onEvent('hire', { sudo: true });
    show(art);
    if (!o.auto) setTimeout(() => { location.href = 'mailto:' + CV.contact.email; }, reduced ? 0 : 700);
  }

  function email(raw, o = {}) {
    const art = block(raw);
    const p = el('p', 'dim', S().opening('mail') + ' ');
    p.append(link(CV.contact.email, 'mailto:' + CV.contact.email, false));
    art.append(p);
    onEvent('hire', { email: true });
    show(art);
    if (!o.auto) location.href = 'mailto:' + CV.contact.email;
  }

  function openLink(raw, href, label, o = {}) {
    const art = block(raw);
    const p = el('p', 'dim', S().opening(label) + ' ');
    p.append(link(href.replace(/^https:\/\/(www\.)?/, ''), href));
    art.append(p);
    show(art);
    if (!o.auto) window.open(href, '_blank', 'noopener');
  }

  function snow(raw) {
    const art = block(raw);
    const on = typeof actions.snow === 'function' ? actions.snow() : null;
    art.append(el('p', 'dim', on === false ? S().snowOff : S().snowOn));
    show(art);
  }

  function talk(raw) {
    const art = block(raw);
    art.append(el('p', 'dim', S().talkOpen));
    show(art);
    if (typeof actions.talk === 'function') actions.talk();
  }

  function ifc(raw) {
    const art = block(raw);
    const p = el('p', '', S().ifc + ' ');
    p.append(citeChip('dan-4'));
    art.append(p);
    show(art);
  }

  function language(raw, arg) {
    const art = block(raw);
    const want = String(arg || '').toLowerCase();
    const lang = /^(ru|рус|russian|русский)/.test(want) ? 'ru' : /^(en|eng|english|англ)/.test(want) ? 'en' : null;
    if (!lang) art.append(el('p', 'dim', S().unknownLang));
    else {
      setLang(lang);
      art.append(el('p', 'dim', S().langSet));
    }
    show(art);
  }

  function source(raw, arg) {
    const id = (String(arg || '').match(/[a-z]{2,6}(?:-[a-z0-9]+)?/i) || [''])[0].toLowerCase();
    const art = block(raw, 'out--src');
    const line = INDEX.byId.get(id);
    if (!line) art.append(el('p', 'dim', S().noCite));
    else {
      const h = el('h3');
      h.append(el('span', 'cite cite--static', id), ' ' + line.ctx[getLang()]);
      art.append(h, el('p', 'lead', line[getLang()]), el('p', 'dim', S().sourceOf(id)));
    }
    stagger(art);
    show(art);
    onEvent('cite', { id });
  }

  function vacancy(raw) {
    const s = S().check;
    const art = block(raw, 'out--check');
    art.append(el('h3', '', s.title), el('p', 'dim', s.hint));
    const f = el('form', 'check');
    const id = 'jd-' + Math.random().toString(36).slice(2, 8);
    const lab = el('label', 'sr-only', s.label);
    lab.htmlFor = id;
    const ta = el('textarea', 'check__t');
    ta.id = id;
    ta.rows = 7;
    ta.value = s.example;
    ta.spellcheck = false;
    const btn = el('button', 'term__run', s.button);
    btn.type = 'submit';
    const res = el('div', 'check__r');
    res.setAttribute('aria-live', 'polite');
    f.append(lab, ta, btn);
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const rows = checkVacancy(INDEX, ta.value);
      res.replaceChildren();
      if (!rows.length) { res.append(el('p', 'dim', s.empty)); return; }
      const ul = el('ul', 'check__list');
      const n = { match: 0, partial: 0, none: 0 };
      for (const r of rows) {
        n[r.status]++;
        const li = el('li', 'is-' + r.status);
        const q = el('span', 'check__q', r.req + ' ');
        r.cites.forEach((c) => q.append(citeChip(c), ' '));
        li.append(el('span', 'check__s', s.status[r.status]), q);
        ul.append(li);
      }
      res.append(el('p', 'check__sum', s.summary(n.match, n.partial, n.none)), ul);
      onEvent('check', { ...n, cites: rows.flatMap((r) => r.cites) });
    });
    art.append(f, res);
    show(art);
    setTimeout(() => ta.focus({ preventScroll: true }), 60);
  }

  // ---------- questions ----------
  async function question(q, o = {}) {
    if (pending) pending.abort();
    const ctrl = new AbortController();
    pending = ctrl;
    const s = S();
    const art = block(q, 'out--q');
    const trace = el('ol', 'trace');
    trace.setAttribute('aria-label', s.stage.route + ' → ' + s.stage.answer);
    const body = el('div', 'answer');
    art.append(trace, body);
    const stop = spinner(body, s.busy);
    show(art, o);
    onEvent('ask', { q });

    const stages = new Map();
    const stage = (name, text, state = 'done') => {
      let li = stages.get(name);
      if (!li) {
        li = el('li');
        li.append(el('span', 'trace__g'), el('b', '', s.stage[name] || name), el('span', 'trace__d'));
        trace.append(li);
        stages.set(name, li);
      }
      li.className = 'is-' + state;
      li.firstChild.textContent = GLYPH[state] || '·';
      li.lastChild.textContent = text;
    };
    const d = s.detail;
    try {
      const res = await ask(q, {
        history: chat.slice(-4),
        lang: getLang(),
        signal: ctrl.signal,
        onText: (text) => {
          stop();
          body.classList.add('is-stream');
          body.textContent = text.replace(/\[[a-z0-9-]+\]/gi, '');
        },
        onStage: (name, info) => {
          onEvent('stage', { name, info });
          if (name === 'route') stage('route', d.lang(info.lang));
          else if (name === 'context') stage('context', d.context(info.lines));
          else if (name === 'generate') stage('generate', d.via[info.via], 'run');
          else if (name === 'cite') { stage('generate', stages.get('generate')?.lastChild.textContent || '', 'done'); stage('cite', d.cite(info.ok, info.repairs.filter((r) => r.to).length)); }
          else if (name === 'fallback') { if (stages.has('generate')) stage('generate', d.fallback, 'skip'); if (stages.has('context')) stage('context', stages.get('context').lastChild.textContent, 'skip'); }
          else if (name === 'limited') stage('generate', d.limited(info.retry), 'skip');
          else if (name === 'retrieve') stage('retrieve', d.retrieve(info.lines, Math.min(5, info.candidates.length)));
          else if (name === 'gate') stage('gate', d.gate(info.top, info.threshold, info.pass), info.pass ? 'done' : 'fail');
          else if (name === 'answer') stage('answer', d.answer);
        },
      });
      stop();
      if (ctrl.signal.aborted) { onEvent('failed', { aborted: true }); return; }
      body.classList.remove('is-stream');
      body.replaceChildren(...renderAnswer(res));
      if (res.repairs && res.repairs.length) {
        const ul = el('ul', 'repairs');
        res.repairs.forEach((r) => ul.append(el('li', '', s.repaired(r.from, r.to))));
        body.append(ul);
      }
      body.append(el('p', 'dim src-note', s.sourceNote[res.source] + (res.model ? ' (' + res.model + ')' : '')));
      chat.push({ role: 'user', content: q }, { role: 'assistant', content: res.text || res.parts.map((p) => p.bullet || p.text || '').join(' ') });
      announce(body.textContent.slice(0, 280));
      onEvent('answered', { source: res.source, cites: res.cites });
      show(art, o);
    } catch (err) {
      stop();
      if (err && err.name === 'AbortError') { onEvent('failed', { aborted: true }); return; }
      body.classList.remove('is-stream');
      body.replaceChildren(el('p', 'err', s.error));
      onEvent('failed', { aborted: false });
    } finally {
      if (pending === ctrl) pending = null;
    }
  }

  function renderAnswer(res) {
    const out = [];
    if (res.parts) {
      let ul = null;
      for (const p of res.parts) {
        if (p.bullet) {
          if (!ul) { ul = el('ul', 'answer__list'); out.push(ul); }
          const li = el('li', '', p.bullet + ' ');
          li.append(citeChip(p.cite));
          ul.append(li);
        } else if (p.text) {
          ul = null;
          out.push(el('p', '', p.text));
        } else if (p.cite) {
          const last = out[out.length - 1];
          if (last && last.tagName === 'P') last.append(' ', citeChip(p.cite));
          else out.push(citeChip(p.cite));
        }
      }
      return out;
    }
    let ul = null;
    for (const raw of res.text.split(/\n+/)) {
      const lineText = raw.trim();
      if (!lineText) continue;
      const isItem = /^[-•*]\s+/.test(lineText);
      const node = el(isItem ? 'li' : 'p');
      for (const piece of splitCited(lineText.replace(/^[-•*]\s+/, '').replace(/\*\*/g, ''))) {
        if (piece.cite) node.append(citeChip(piece.cite));
        else node.append(document.createTextNode(piece.text));
      }
      if (isItem) {
        if (!ul) { ul = el('ul', 'answer__list'); out.push(ul); }
        ul.append(node);
      } else { ul = null; out.push(node); }
    }
    return out;
  }

  // ---------- input ----------
  function run(text, o = {}) {
    const raw = String(text || '').trim();
    if (!raw) return undefined;
    if (!o.auto) { past.push(raw); pIdx = past.length; }
    let low = raw.toLowerCase().replace(/\s+/g, ' ');
    if (/^sudo hire\b/.test(low)) return sudoHire(raw, o);
    low = low.replace(/^sudo /, '').replace(/^\.?\//, '').replace(/^(cat|open|show|cd|less|more|run) /, '').replace(/\.(md|txt|pdf)$/, '');
    const [head, ...rest] = low.split(' ');
    const arg = rest.join(' ');
    let fn = cmds.get(low);
    if (!fn && ['lang', 'язык', 'source', 'src', 'grep'].includes(head)) fn = cmds.get(head);
    if (!fn && !rest.length) fn = cmds.get(head);
    if (fn) return fn(raw, arg, o);
    question(raw, o); // not awaited: a slow answer must not hold up the commands queued after it
    return undefined;
  }

  // Types a command into the prompt, then runs it: what a card click or a help entry does.
  let queue = Promise.resolve();
  function exec(text, o = {}) {
    queue = queue.then(async () => {
      if (!reduced) {
        input.value = '';
        for (const ch of text) { input.value += ch; await wait(24 + Math.random() * 30); }
        await wait(150);
      }
      input.value = '';
      await run(text, o);
    }).catch(() => {});
    return queue;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = input.value;
    input.value = '';
    run(v);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' && past.length) { e.preventDefault(); pIdx = Math.max(0, pIdx - 1); input.value = past[pIdx]; }
    else if (e.key === 'ArrowDown' && past.length) { e.preventDefault(); pIdx = Math.min(past.length, pIdx + 1); input.value = past[pIdx] || ''; }
    else if (e.key === 'Tab' && input.value.trim()) {
      const v = input.value.trim().toLowerCase();
      const hits = [...new Set([...cmds.keys(), 'sudo hire'])].filter((k) => k.startsWith(v) && k !== v && /^[a-z?]/.test(k) === /^[a-z?]/.test(v));
      if (hits.length === 1) { e.preventDefault(); input.value = hits[0]; }
    } else if (e.key === 'Escape' && pending) { pending.abort(); pending = null; }
  });
  input.addEventListener('input', () => onEvent('typing', {}));
  input.addEventListener('focus', () => onEvent('focus', {}));
  input.addEventListener('blur', () => onEvent('blur', {}));
  log.addEventListener('click', (e) => {
    const r = e.target.closest('[data-run]');
    if (r) { e.preventDefault(); exec(r.dataset.run); return; }
    const c = e.target.closest('[data-cite]');
    if (c) { e.preventDefault(); run('source ' + c.dataset.cite); }
  });

  function welcome() {
    const s = S();
    const art = block(null, 'out--welcome');
    const p = el('p', 'welcome');
    p.append(el('span', 'welcome__mark', '>_'), ' ' + s.welcome + ' ', el('b', '', s.fullName));
    art.append(p);
    if (typeof banner === 'function') {
      const wide = el('div', 'banner banner--wide');
      wide.innerHTML = banner([s.banner.join(' ')]); // trusted: SVG built by pixel.js from a fixed string
      const tall = el('div', 'banner banner--tall');
      tall.innerHTML = banner(s.banner);
      art.append(wide, tall);
    } else {
      art.append(el('p', 'banner-text', s.banner.join(' ')));
    }
    art.append(el('p', 'dim', s.sub));
    const ol = el('ol', 'tips');
    for (const [a, b] of s.tips) {
      const li = el('li');
      li.append(el('span', '', a), b);
      ol.append(li);
    }
    art.append(ol);
    stagger(art);
    return art;
  }

  function print(node, cls = '') {
    const art = block(null, cls);
    art.append(node);
    stagger(art);
    show(art);
    return art;
  }

  function relabel() {
    input.placeholder = S().placeholder;
    input.setAttribute('aria-label', S().inputLabel);
    const btn = form.querySelector('[data-con-run]');
    if (btn) btn.textContent = S().run;
  }
  relabel();

  return { run, exec, welcome, print, relabel, focus: () => input.focus({ preventScroll: true }), lines: LINES.length };
}
