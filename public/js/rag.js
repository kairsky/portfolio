// In-browser retrieval over the CV: the offline fallback for the console and the
// citation checker for model answers. Plain BM25 over bilingual lines, a score
// gate for weak context, and citation repair for ids that do not exist.
// Everything here runs locally; nothing is sent anywhere.

const STOP = new Set((
  'a an the and or of in on at to for from by with about is are was were be been it its this that these those ' +
  'what which who whom how why when where do does did can could should would will has have had his him he i you your me my we our ' +
  'tell show give list any some there their them they as into than then so if not no yes please also just more most very ' +
  'и в во на с со к ко о об обо от до по за из у а но или ли же бы то это этот эта эти тот та те как какой какая какие ' +
  'что кто где когда почему зачем есть был была были быть ли не нет да его ему он она они вы ты мне мой моя ваш ваши ' +
  'расскажи расскажите покажи покажите скажи скажите пожалуйста про у него чем какие-то'
).split(/\s+/));

const RU_END = /(иями|ями|ами|ией|иям|ием|иях|ого|его|ому|ему|ыми|ими|ах|ях|ам|ям|ой|ей|ий|ый|ая|яя|ое|ее|ые|ие|ую|юю|ом|ем|ов|ев|ия|ья|ие|ье|ть|ться|ся|сь|ет|ит|ут|ют|ат|ят|ла|ло|ли|ал|ил|ы|и|а|я|о|е|у|ю|ь)$/;

function stem(t) {
  if (/[а-я]/.test(t)) {
    if (t.length > 4) t = t.replace(RU_END, '');
    return t.length > 7 ? t.slice(0, 7) : t;
  }
  if (t.length > 4) {
    if (t.endsWith('ies')) t = t.slice(0, -3) + 'y';
    else if (t.endsWith('ing')) t = t.slice(0, -3);
    else if (t.endsWith('ed')) t = t.slice(0, -2);
    else if (t.endsWith('es') && !t.endsWith('ses')) t = t.slice(0, -2);
    else if (t.endsWith('s') && !t.endsWith('ss')) t = t.slice(0, -1);
  }
  return t.length > 8 ? t.slice(0, 8) : t;
}

export function tokens(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .split(/[^a-z0-9а-яәғқңөұүһі%×]+/i)
    .filter((t) => t && !STOP.has(t) && (t.length > 1 || /\d/.test(t)))
    .map(stem);
}

// Words visitors use that the CV spells differently. Keys and values are stems.
const ALIAS = {
  gpu: ['l40s', 'a10g', 'nvidia', 'vram', 'vllm', 'inferenc', 'cuda'], видеокарт: ['gpu', 'l40s', 'a10g', 'nvidia', 'vllm', 'инференс'],
  host: ['self', 'vllm', 'tei', 'inferenc'], run: ['vllm', 'tei', 'inferenc', 'self'],
  graph: ['graphrag', 'neo4j', 'cypher'], граф: ['graphrag', 'neo4j', 'cypher'],
  vector: ['qdrant', 'hnsw', 'embedding'], вектор: ['qdrant', 'hnsw', 'эмбеддинг'],
  search: ['qdrant', 'hnsw', 'retriev'], поиск: ['qdrant', 'hnsw'],
  finetun: ['qlora', 'fine', 'tuned'], fine: ['qlora'], дообуч: ['qlora'], обучен: ['qlora', 'train'],
  train: ['qlora'], inferenc: ['vllm', 'tei', 'инференс'], инференс: ['vllm', 'tei'],
  serv: ['vllm', 'tei', 'inferenc'], deploy: ['vllm', 'docker', 'aws'],
  monitor: ['prometheus', 'grafana', 'observab'], мониторинг: ['prometheus', 'grafana', 'observab'],
  observab: ['prometheus', 'grafana'], devop: ['docker', 'compose', 'nginx', 'github', 'ci'],
  cloud: ['aws', 'ec2'], облак: ['aws', 'ec2'], golang: ['go'], го: ['go'],
  bim: ['ifc', 'fragment', 'neo4j'], ifc: ['bim', 'fragment'], строител: ['building', 'code', 'норм'],
  norm: ['building', 'code', 'compliance'], норм: ['building', 'compliance', 'строител'],
  complianc: ['норм', 'соответств'], rag: ['retriev', 'rerank', 'graphrag'],
  quantiz: ['fp8', 'bit', 'qlora'], квантован: ['fp8', 'bit'], router: ['intent', 'gate', 'rout'],
  роутер: ['intent', 'gate'], маршрутизац: ['intent', 'gate'],
  contact: ['email', 'phone', 'linkedin', 'github'], контакт: ['email', 'телефон', 'linkedin'],
  почт: ['email'], mail: ['email'], телефон: ['phone'], связ: ['email', 'телефон'],
  educat: ['university', 'gpa', 'bachelor', 'degree'], образован: ['university', 'gpa', 'бакалавр'],
  университет: ['university', 'gpa'], вуз: ['university', 'бакалавр', 'gpa'], учил: ['university', 'gpa'],
  degre: ['bachelor', 'university'], languag: ['kazakh', 'russian', 'english'], язык: ['казахск', 'русск', 'английск'],
  english: ['b2'], английск: ['b2'], test: ['coverage', 'тест'], тест: ['coverage', 'test'],
  speed: ['faster', 'latency'], latenc: ['ms', 'faster'], задержк: ['latency', 'мс'], fast: ['faster', 'latency'],
  startup: ['qush', 'mvp'], study: ['university', 'bachelor', 'degree', 'gpa'], studi: ['university', 'bachelor', 'gpa'],
  graduat: ['university', 'bachelor', '2025'], school: ['university', 'alem'], colleg: ['university'],
  current: ['present', 'currently'], now: ['present', 'currently'], сейчас: ['настоящ', 'сейчас'], текущ: ['настоящ'],
  bank: ['financ', 'credit', 'bureau'], банк: ['финансов', 'кредит', 'бюро'], financ: ['credit', 'bureau', 'fintech'],
  improv: ['reduc', 'faster', 'cut'], улучш: ['ускор', 'задержк', 'точност'], year: ['2', '3'], лет: ['год'],
  frontend: ['react'], фронтенд: ['react'], backend: ['fastapi', 'postgresql'], бэкенд: ['fastapi', 'postgresql'],
  databas: ['postgresql', 'mongodb', 'qdrant', 'neo4j'], баз: ['postgresql', 'mongodb', 'qdrant', 'neo4j'], стартап: ['qush', 'mvp'], fintech: ['minor'], military: ['reserve', 'officer'],
  армия: ['офицер', 'запас'], гис: ['geographic', 'геоинформац'], gis: ['geographic', 'геоинформац'],
};

const SECTION_HINT = [
  [/years of experience|how many years|сколько лет|лет опыта/, 'summary'],
  [/experien|work|job|employ|career|опыт|работ|карьер|компани/, 'experience'],
  [/educat|universit|degree|study|gpa|образован|университет|вуз|учеб|учил|диплом/, 'education'],
  [/skill|stack|tech|tool|навык|стек|технолог|инструмент|умеет/, 'skills'],
  [/contact|email|mail|phone|reach|hire|контакт|почт|телефон|связ|написать|нанять/, 'contact'],
  [/who|about|summary|yourself|years of|кто|о себе|профил|кратко|сколько лет|лет опыта/, 'summary'],
];

export function detectLang(text) {
  const s = String(text || '');
  const cyr = (s.match(/[а-яёәғқңөұүһі]/gi) || []).length;
  const lat = (s.match(/[a-z]/gi) || []).length;
  return cyr > lat ? 'ru' : 'en';
}

export function createIndex(lines) {
  const docs = lines.map((l) => {
    const terms = tokens([l.en, l.ru, l.ctx && l.ctx.en, l.ctx && l.ctx.ru].join(' '));
    const tf = new Map();
    for (const t of terms) tf.set(t, (tf.get(t) || 0) + 1);
    return { line: l, tf, len: terms.length };
  });
  const df = new Map();
  for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  const avg = docs.reduce((s, d) => s + d.len, 0) / Math.max(1, docs.length);
  const byId = new Map(lines.map((l) => [l.id, l]));
  return { docs, df, avg, n: docs.length, byId };
}

function expand(qTerms) {
  const out = new Map();
  for (const t of qTerms) {
    out.set(t, Math.max(out.get(t) || 0, 1));
    for (const [k, vals] of Object.entries(ALIAS)) {
      if (t.startsWith(k) || k.startsWith(t)) for (const v of vals) out.set(stem(v), Math.max(out.get(stem(v)) || 0, 0.6));
    }
  }
  return out;
}

// BM25 with prefix matching (so "латенси"/"latency" style partial stems still meet).
export function search(index, query, k = 5) {
  const qTerms = tokens(query);
  const weights = expand(qTerms);
  const hint = SECTION_HINT.find(([re]) => re.test(String(query).toLowerCase()));
  const K1 = 1.4, B = 0.6;
  const scored = index.docs.map((d) => {
    let s = 0;
    for (const [qt, w] of weights) {
      let tf = d.tf.get(qt) || 0;
      if (!tf && qt.length >= 4) for (const [t, c] of d.tf) if (t.startsWith(qt) || (t.length >= 4 && qt.startsWith(t))) tf += c * 0.7;
      if (!tf) continue;
      const df = index.df.get(qt) || 1;
      const idf = Math.log(1 + (index.n - df + 0.5) / (df + 0.5));
      s += w * idf * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * d.len) / index.avg)));
    }
    if (hint && d.line.section === hint[1]) s = s * 1.35 + 0.8;
    return { id: d.line.id, score: s, line: d.line };
  });
  scored.sort((a, b) => b.score - a.score);
  return { terms: [...weights.keys()], hits: scored.slice(0, k), section: hint ? hint[1] : null };
}

const GATE = 1.6; // below this the best line is too weak to answer from

// Extractive answer: the best lines, quoted, each with its id. No generation.
export function answerOffline(index, query, lang) {
  const t0 = performance.now();
  const { terms, hits, section } = search(index, query, 6);
  const top = hits[0] ? hits[0].score : 0;
  const keep = hits.filter((h) => h.score >= Math.max(GATE * 0.6, top * 0.55)).slice(0, section === 'skills' || section === 'contact' ? 2 : 3);
  // "where did he study", "how to reach him": the question names the section itself
  const named = section && ['summary', 'education', 'contact'].includes(section) && hits[0] && hits[0].line.section === section;
  const pass = top >= GATE || !!named;
  const ms = Math.max(1, Math.round(performance.now() - t0));
  let parts;
  if (!pass) {
    parts = [{ text: lang === 'ru'
      ? 'В моём резюме нет ответа на этот вопрос. Лучше спросите меня напрямую:'
      : 'My CV does not cover this. Best to ask me directly:' }, { cite: 'contact' }];
  } else {
    parts = [{ text: lang === 'ru' ? 'Из моего резюме:' : 'From my CV:' }];
    for (const h of keep) parts.push({ bullet: h.line[lang], cite: h.id });
  }
  return {
    parts,
    cites: pass ? keep.map((h) => h.id) : ['contact'],
    trace: { mode: 'offline', terms, candidates: hits.map((h) => ({ id: h.id, score: +h.score.toFixed(2) })), gate: { threshold: GATE, top: +top.toFixed(2), pass }, ms },
  };
}

// Model answers cite ids in [brackets]. Keep valid ids, repair unknown ones by
// retrieving the sentence they sit in, and report every change.
export function repairCitations(index, text) {
  const repairs = [];
  const out = String(text || '').replace(/\[([a-z]{2,6}-?[a-z0-9]*)\]/gi, (m, id, offset, whole) => {
    const key = id.toLowerCase();
    if (index.byId.has(key)) return '[' + key + ']';
    const start = Math.max(0, whole.lastIndexOf('.', offset) + 1);
    const sentence = whole.slice(start, offset);
    const best = search(index, sentence, 1).hits[0];
    if (best && best.score >= GATE) {
      repairs.push({ from: key, to: best.id });
      return '[' + best.id + ']';
    }
    repairs.push({ from: key, to: null });
    return '';
  });
  // a repaired id can land next to the same id: keep one
  return { text: out.replace(/(\[[a-z0-9-]+\])(?:\s*\1)+/g, '$1'), repairs };
}

// Splits text into plain and cited pieces for safe DOM rendering.
export function splitCited(text) {
  const pieces = [];
  const re = /\[([a-z]{2,6}(?:-[a-z0-9]+)?)\]/gi;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) pieces.push({ text: text.slice(last, m.index) });
    pieces.push({ cite: m[1].toLowerCase() });
    last = re.lastIndex;
  }
  if (last < text.length) pieces.push({ text: text.slice(last) });
  return pieces;
}

// Vacancy check: each requirement line of a job post is matched against the CV.
export function checkVacancy(index, jdText) {
  const reqs = String(jdText || '')
    .split(/\n|;|•|·|(?<=[.!?])\s+(?=[A-ZА-Я])/)
    .map((s) => s.replace(/^[\s\-–—*]+/, '').replace(/^\d{1,2}[.)]\s+/, '').trim())
    .filter((s) => s.length > 3 && !/:$/.test(s) && tokens(s).length > 0)
    .slice(0, 24);
  return reqs.map((req) => {
    const { hits } = search(index, req, 3);
    const top = hits[0] ? hits[0].score : 0;
    const status = top >= GATE * 2 ? 'match' : top >= GATE ? 'partial' : 'none';
    const cites = status === 'none' ? [] : hits.filter((h) => h.score >= top * 0.7).slice(0, 2).map((h) => h.id);
    return { req, status, score: +top.toFixed(2), cites };
  });
}
