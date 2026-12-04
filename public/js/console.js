// The console: commands, free-text questions answered from the CV, a live trace of
// the answer pipeline, clickable citations and a job-post check. DOM-only; the page
// supplies the elements and decides what sections and citations do.
import { ask, INDEX, LINES } from './answer.js';
import { splitCited, checkVacancy } from './rag.js';
import { STR } from './i18n.js';
import { CV } from '../data/cv.js';

const SECTION_CMDS = {
  summary: ['summary', 'whoami', 'about', 'кто', 'профиль', 'о себе'],
  results: ['results', 'metrics', 'numbers', 'результаты', 'цифры'],
  experience: ['experience', 'exp', 'work', 'jobs', 'опыт', 'работа'],
  skills: ['skills', 'stack', 'skill', 'навыки', 'стек'],
  education: ['education', 'edu', 'study', 'образование', 'учёба', 'учеба'],
  contact: ['contact', 'contacts', 'email', 'mail', 'контакты', 'почта', 'связь'],
};

export function createConsole({ root, getLang, setLang, onSection, onCite, onEvent = () => {}, reduced = false }) {
  const log = root.querySelector('[data-con-log]');
  const form = root.querySelector('[data-con-form]');
  const input = root.querySelector('[data-con-input]');
  const S = () => STR[getLang()];
  const past = [];
  let pIdx = 0;
  const chat = [];
  let pending = null;
  const cmds = new Map();

  const reg = (names, fn) => names.forEach((n) => cmds.set(n, fn));
  for (const [sec, names] of Object.entries(SECTION_CMDS)) reg(names, (raw) => section(sec, raw));
  reg(['help', 'помощь', '?', 'h', 'ls', 'commands', 'команды'], (raw) => help(raw));
  reg(['clear', 'cls', 'очистить'], () => { log.replaceChildren(); });
  reg(['cv', 'pdf', 'resume', 'резюме'], (raw) => pdf(raw));
  reg(['check', 'vacancy', 'job', 'вакансия', 'сверить', 'проверка'], (raw) => vacancy(raw));
  reg(['hire', 'нанять'], (raw) => hire(raw));
  reg(['ifc'], (raw) => { const art = block(raw); const p = el('p', '', S().ifc + ' '); p.append(citeChip('dan-4')); art.append(p); reveal(art); });
  reg(['lang', 'язык'], (raw, arg) => language(raw, arg));
  reg(['en', 'eng', 'english'], (raw) => language(raw, 'en'));
  reg(['ru', 'rus', 'рус', 'русский'], (raw) => language(raw, 'ru'));

  // ---------- printing ----------
  function block(cmd, cls = '') {
    const art = document.createElement('article');
    art.className = 'out' + (cls ? ' ' + cls : '');
    if (cmd != null) {
      const p = document.createElement('p');
      p.className = 'cmd';
      const ps = document.createElement('span');
      ps.className = 'ps';
      ps.textContent = S().you + ' ›';
      p.append(ps, ' ', document.createTextNode(cmd));
      art.append(p);
    }
    log.append(art);
    while (log.children.length > 60) log.firstElementChild.remove();
    return art;
  }
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function reveal(art) {
    [...art.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 14)));
    requestAnimationFrame(() => {
      const top = art.offsetTop - log.offsetTop - 8;
      if (log.scrollHeight > log.clientHeight) log.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
    });
  }
  function citeChip(id) {
    const line = INDEX.byId.get(id);
    const b = el('button', 'cite', id);
    b.type = 'button';
    b.dataset.cite = id;
    b.title = line ? line[getLang()] : S().noCite;
    return b;
  }

  // ---------- commands ----------
  function help(raw) {
    const art = block(raw);
    const grid = el('div', 'helpgrid');
    for (const [c, d] of S().helpRows) {
      if (c.startsWith('(')) grid.append(el('span', 'help-c dim', c));
      else {
        const b = el('button', 'help-c', c);
        b.type = 'button';
        b.dataset.run = c;
        grid.append(b);
      }
      grid.append(el('span', 'help-d', d));
    }
    art.append(el('h3', 'out-h', S().help), grid);
    reveal(art);
  }

  function section(name, raw) {
    const art = block(raw);
    const content = onSection(name);
    if (typeof content === 'string') {
      const wrap = el('div', 'out-sec');
      wrap.innerHTML = content; // trusted: built from our own data by render.js, every value escaped
      art.append(wrap);
    } else if (content instanceof Node) art.append(content);
    onEvent('section', { name });
    reveal(art);
  }

  function pdf(raw) {
    const art = block(raw);
    const p = el('p', '', S().pdf + ' ');
    const a1 = el('a', '', S().pdfEn); a1.href = CV.contact.pdf.en; a1.target = '_blank'; a1.rel = 'noopener';
    const a2 = el('a', '', S().pdfRu); a2.href = CV.contact.pdf.ru; a2.target = '_blank'; a2.rel = 'noopener';
    p.append(a1, ' · ', a2);
    art.append(p);
    onEvent('pdf', {});
    reveal(art);
  }

  function hire(raw) {
    const art = block(raw);
    const p = el('p', '', S().hire + ' ');
    const a = el('a', '', CV.contact.email); a.href = 'mailto:' + CV.contact.email;
    p.append(a);
    art.append(p);
    onEvent('hire', {});
    reveal(art);
  }

  function language(raw, arg) {
    const art = block(raw);
    const want = String(arg || '').toLowerCase();
    const lang = /^(ru|рус|russian|русский)/.test(want) ? 'ru' : /^(en|eng|english|англ)/.test(want) ? 'en' : null;
    if (!lang) art.append(el('p', 'dim', S().unknownLang));
    else setLang(lang);
    reveal(art);
  }

  function vacancy(raw) {
    const s = S().check;
    const art = block(raw, 'out-check');
    art.append(el('h3', 'out-h', s.title), el('p', 'dim', s.hint));
    const f = el('form', 'check-form');
    const id = 'jd-' + Math.random().toString(36).slice(2, 8);
    const lab = el('label', 'check-l', s.label); lab.htmlFor = id;
    const ta = el('textarea', 'check-t'); ta.id = id; ta.rows = 6; ta.value = s.example; ta.spellcheck = false;
    const btn = el('button', 'btn btn-s', s.button); btn.type = 'submit';
    const res = el('div', 'check-r'); res.setAttribute('aria-live', 'polite');
    f.append(lab, ta, btn);
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const rows = checkVacancy(INDEX, ta.value);
      res.replaceChildren();
      if (!rows.length) { res.append(el('p', 'dim', s.empty)); return; }
      const ul = el('ul', 'check-list');
      const n = { match: 0, partial: 0, none: 0 };
      for (const r of rows) {
        n[r.status]++;
        const li = el('li', 'check-row is-' + r.status);
        li.append(el('span', 'check-s', s.status[r.status]), el('span', 'check-q', r.req));
        const cites = el('span', 'check-c');
        r.cites.forEach((c) => cites.append(citeChip(c)));
        li.append(cites);
        ul.append(li);
      }
      res.append(el('p', 'check-sum', s.summary(n.match, n.partial, n.none)), ul);
      onEvent('check', { ...n, cites: rows.flatMap((r) => r.cites) });
    });
    art.append(f, res);
    reveal(art);
    setTimeout(() => ta.focus({ preventScroll: true }), 50);
  }

  // ---------- questions ----------
  async function question(q) {
    if (pending) pending.abort();
    const ctrl = new AbortController();
    pending = ctrl;
    const s = S();
    const art = block(q, 'out-q');
    const trace = el('ol', 'trace');
    trace.setAttribute('aria-label', s.stage.route + ' → ' + s.stage.answer);
    const body = el('div', 'answer is-wait');
    const live = el('p', 'answer-live', s.busy);
    body.append(live);
    art.append(trace, body);
    reveal(art);
    onEvent('ask', { q });

    const stages = new Map();
    const stage = (name, text, state = 'done') => {
      let li = stages.get(name);
      if (!li) {
        li = el('li', 'st');
        li.dataset.stage = name;
        li.append(el('b', 'st-n', s.stage[name] || name), el('span', 'st-d'));
        trace.append(li);
        stages.set(name, li);
      }
      li.className = 'st is-' + state;
      li.lastChild.textContent = text;
    };
    const d = s.detail;
    try {
      const res = await ask(q, {
        history: chat.slice(-4),
        lang: getLang(),
        signal: ctrl.signal,
        onText: (text) => { live.textContent = text; },
        onStage: (name, info) => {
          onEvent('stage', { name, info });
          if (name === 'route') stage('route', d.lang(info.lang));
          else if (name === 'context') stage('context', d.context(info.lines));
          else if (name === 'generate') stage('generate', d.via[info.via], 'run');
          else if (name === 'cite') { stage('generate', stages.get('generate')?.lastChild.textContent || '', 'done'); stage('cite', d.cite(info.ok, info.repairs.filter((r) => r.to).length)); }
          else if (name === 'fallback') { if (stages.has('generate')) stage('generate', d.fallback, 'skip'); if (stages.has('context')) stages.get('context').className = 'st is-skip'; }
          else if (name === 'limited') stage('generate', d.limited(info.retry), 'skip');
          else if (name === 'retrieve') stage('retrieve', d.retrieve(info.lines, Math.min(5, info.candidates.length)));
          else if (name === 'gate') stage('gate', d.gate(info.top, info.threshold, info.pass), info.pass ? 'done' : 'fail');
          else if (name === 'answer') stage('answer', d.answer);
        },
      });
      if (ctrl.signal.aborted) { onEvent('failed', { aborted: true }); return; }
      body.classList.remove('is-wait');
      body.replaceChildren(...renderAnswer(res));
      if (res.repairs && res.repairs.length) {
        const ul = el('ul', 'repairs');
        res.repairs.forEach((r) => ul.append(el('li', '', s.repaired(r.from, r.to))));
        body.append(ul);
      }
      body.append(el('p', 'src-note dim', s.sourceNote[res.source] + (res.model ? ' (' + res.model + ')' : '')));
      chat.push({ role: 'user', content: q }, { role: 'assistant', content: res.text || res.parts.map((p) => p.bullet || p.text || '').join(' ') });
      onEvent('answered', { source: res.source, cites: res.cites });
      reveal(art);
    } catch (err) {
      if (err && err.name === 'AbortError') { onEvent('failed', { aborted: true }); return; }
      body.classList.remove('is-wait');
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
          if (!ul) { ul = el('ul', 'ans-list'); out.push(ul); }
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
        if (!ul) { ul = el('ul', 'ans-list'); out.push(ul); }
        ul.append(node);
      } else { ul = null; out.push(node); }
    }
    return out;
  }

  // ---------- input ----------
  function normalize(text) {
    let t = text.trim();
    let low = t.toLowerCase().replace(/^\.\//, '').replace(/^\//, '');
    low = low.replace(/^(cat|open|show|cd|less|man|run)\s+/, '').replace(/\.(md|txt|pdf)$/, '');
    if (/^sudo\s+/.test(low)) low = low.replace(/^sudo\s+/, '');
    return low;
  }

  function run(text) {
    const raw = String(text || '').trim();
    if (!raw) return;
    past.push(raw);
    pIdx = past.length;
    const low = normalize(raw);
    const [head, ...rest] = low.split(/\s+/);
    const fn = cmds.get(low) || (cmds.has(head) && (head === 'lang' || head === 'язык') ? cmds.get(head) : null) || (rest.length === 0 ? cmds.get(head) : null);
    if (fn) fn(raw, rest.join(' '));
    else question(raw);
  }

  // Types a command into the prompt, then runs it (used when the scene triggers a section).
  let queue = Promise.resolve();
  function exec(text) {
    queue = queue.then(async () => {
      if (!reduced) {
        input.value = '';
        for (const ch of text) { input.value += ch; await new Promise((r) => setTimeout(r, 28 + Math.random() * 30)); }
        await new Promise((r) => setTimeout(r, 140));
      }
      input.value = '';
      run(text);
    });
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
      const hits = [...cmds.keys()].filter((k) => k.startsWith(v) && /^[a-z?]/.test(k) === /^[a-z?]/.test(v));
      if (hits.length === 1) { e.preventDefault(); input.value = hits[0]; }
    } else if (e.key === 'Escape' && pending) { pending.abort(); pending = null; }
  });
  input.addEventListener('input', () => onEvent('typing', {}));
  log.addEventListener('click', (e) => {
    const b = e.target.closest('[data-run]');
    if (b) { exec(b.dataset.run); return; }
    const c = e.target.closest('[data-cite]');
    if (c) { e.preventDefault(); onCite(c.dataset.cite, c); }
  });

  function intro(html) {
    const art = block(null, 'out-intro');
    if (html instanceof Node) art.append(html);
    else art.append(el('p', 'welcome', S().welcome));
    return art;
  }

  // Prints a ready node as its own entry, e.g. a note from the page.
  function print(node, cls = 'out-note') {
    const art = block(null, cls);
    art.append(node);
    reveal(art);
    return art;
  }

  function relabel() {
    input.placeholder = S().placeholder;
    input.setAttribute('aria-label', S().placeholder);
    const btn = form.querySelector('[data-con-run]');
    if (btn) btn.textContent = S().run;
  }
  relabel();

  return { run, exec, intro, print, relabel, focus: () => input.focus({ preventScroll: true }), lines: LINES.length };
}
