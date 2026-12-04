// Single source of truth for every fact on the site, in English and Russian.
// Text is taken verbatim from the two CV PDFs in /cv. Every line has a stable id:
// the console cites these ids, the in-browser retrieval indexes them, and
// api/chat.js puts them into the model's system prompt.

export const CV = {
  name: { en: 'Abylaikhan Kairkhanov', ru: 'Каирханов Абылайхан' },
  short: { en: 'Abylaikhan', ru: 'Абылайхан' },
  role: { en: 'AI Engineer', ru: 'AI Engineer' },
  location: { en: 'Astana, Kazakhstan', ru: 'Астана, Казахстан' },
  contact: {
    email: 'kairkhanovabylai@gmail.com',
    phone: '+7 775 706 4732',
    phoneHref: '+77757064732',
    linkedin: 'linkedin.com/in/abylai-kairkhanov-b8b59929a',
    github: 'github.com/kairsky',
    pdf: { en: 'cv/Abylaikhan_Kairkhanov_CV_EN.pdf', ru: 'cv/Kairkhanov_Abylaikhan_CV_RU.pdf' },
  },

  summary: {
    id: 'sum',
    en: 'AI Engineer with 2+ years building LLM and RAG systems and 3+ years in software development. Specializing in RAG and GraphRAG pipelines, self-hosted LLM inference (vLLM, FP8 / 4-bit quantization) and vector and graph search (Qdrant, Neo4j) on AWS GPU infrastructure. Currently automating compliance checks against Kazakhstan building codes.',
    ru: 'AI Engineer: 2+ года разработки LLM- и RAG-систем, 3+ года в разработке ПО. Специализация — RAG- и GraphRAG-пайплайны, self-hosted инференс LLM (vLLM, квантование FP8 / 4-bit), векторный и графовый поиск (Qdrant, Neo4j) на AWS GPU. Сейчас автоматизирую проверку соответствия строительным нормам Казахстана.',
  },

  experience: [
    {
      id: 'dan',
      org: { en: 'DAN and PARTNERS', ru: 'DAN and PARTNERS' },
      note: { en: 'architecture & engineering design', ru: 'архитектура и проектирование' },
      role: { en: 'AI Engineer', ru: 'AI Engineer' },
      period: { en: 'Nov 2025 – Present', ru: 'Ноябрь 2025 – настоящее время' },
      start: '2025-11', end: null,
      bullets: [
        {
          id: 'dan-1',
          en: 'Designed and deployed a production-grade multi-stage RAG pipeline on AWS that automates compliance checks against Kazakhstan building codes, with a context-quality gate and citation repair for code-clause references.',
          ru: 'Спроектировал и запустил многоэтапный production-grade RAG-пайплайн проверки соответствия строительным нормам РК: фильтр качества контекста, citation repair (исправление ссылок на нормы).',
        },
        {
          id: 'dan-2',
          en: 'Self-hosted the inference stack on one AWS EC2 g6e.4xlarge (NVIDIA L40S, 48 GB): Qwen3.6-27B (FP8) on vLLM, BGE-M3 and BGE-Reranker-v2-m3 on Hugging Face TEI, increasing token throughput and cutting hosting costs.',
          ru: 'Развернул self-hosted инференс на одном AWS EC2 g6e.4xlarge (NVIDIA L40S, 48 ГБ): Qwen3.6-27B (FP8) на vLLM, BGE-M3 и BGE-Reranker-v2-m3 на Hugging Face TEI — выше throughput, ниже затраты на хостинг.',
        },
        {
          id: 'dan-3',
          en: 'Built a low-latency Intent Gate on a quantized 4B LLM that classifies user intent and routes traffic between local models and fallback cloud APIs to optimize resource allocation.',
          ru: 'Реализовал Intent Gate — low-latency роутер на квантованной 4B-LLM: классифицирует намерения пользователей и распределяет трафик между локальными моделями и резервными облачными API.',
        },
        {
          id: 'dan-4',
          en: 'Built a hybrid GraphRAG subsystem on Neo4j: a Node.js IFC-to-Fragments converter ingests BIM models with millions of entities; spatial relationships between elements become Cypher queries for automated audits.',
          ru: 'Построил гибридный GraphRAG на Neo4j: Node.js-конвертер IFC → Fragments для BIM-моделей с миллионами сущностей; пространственные связи — в Cypher-запросы для автоматизированного аудита.',
        },
        {
          id: 'dan-5',
          en: 'Introduced production observability: optimized Docker Compose deployment profiles and Prometheus / Grafana dashboards with a GPU exporter tracking VRAM utilization and inference latency.',
          ru: 'Настроил observability продакшна: оптимизированные профили Docker Compose, дашборды Prometheus и Grafana с GPU exporter (утилизация VRAM, задержки инференса).',
        },
      ],
    },
    {
      id: 'ftt',
      org: { en: 'FTT AI', ru: 'FTT AI' },
      note: null,
      role: { en: 'AI Engineer', ru: 'AI Engineer' },
      period: { en: 'Sep 2024 – Sep 2025', ru: 'Сентябрь 2024 – сентябрь 2025' },
      start: '2024-09', end: '2025-09',
      bullets: [
        {
          id: 'ftt-1',
          en: 'Fine-tuned a Qwen LLM with QLoRA (4-bit) on a domain-specific corporate dataset, cutting training VRAM by 60% to fit on a single GPU and improving answer accuracy in the target domain by 15%.',
          ru: 'Дообучил LLM семейства Qwen методом QLoRA (4-bit) на корпоративном датасете: VRAM при обучении −60% (обучение на одной GPU), точность ответов в целевом домене +15%.',
        },
        {
          id: 'ftt-2',
          en: 'Designed a text-analytics platform on a multi-stage RAG pipeline (multilingual-e5-large embeddings → Qdrant HNSW search → bge-reranker-large cross-encoder) for semantic analysis of 50,000+ unstructured documents.',
          ru: 'Спроектировал платформу текстовой аналитики на многоэтапном RAG (multilingual-e5-large → Qdrant HNSW → bge-reranker-large): семантический анализ 50 000+ неструктурированных документов.',
        },
        {
          id: 'ftt-3',
          en: 'Deployed vLLM inference on AWS EC2 g5.2xlarge (NVIDIA A10G, 24 GB), reducing response latency by 35% through continuous batching and PagedAttention.',
          ru: 'Развернул инференс на vLLM (AWS EC2 g5.2xlarge, NVIDIA A10G 24 ГБ): задержка генерации ответов −35% за счёт continuous batching и PagedAttention.',
        },
        {
          id: 'ftt-4',
          en: 'Tuned Qdrant HNSW index parameters: semantic search latency under 150 ms at a 94% Top-10 hit rate.',
          ru: 'Настроил HNSW-индекс Qdrant: задержка семантического поиска < 150 мс при Top-10 Hit Rate 94%.',
        },
      ],
    },
    {
      id: 'fcb',
      org: { en: 'First Credit Bureau', ru: 'Первое кредитное бюро' },
      note: { en: 'financial services · Almaty, Kazakhstan', ru: 'финансовый сектор · Алматы, Казахстан' },
      role: { en: 'Software Engineer Intern', ru: 'Software Engineer (стажировка)' },
      period: { en: 'Mar 2023 – Jul 2023', ru: 'Март 2023 – июль 2023' },
      start: '2023-03', end: '2023-07',
      bullets: [
        {
          id: 'fcb-1',
          en: 'Built a Go application for automated XML comparison and structural diff detection (REST API, CLI, OpenAPI).',
          ru: 'Разработал на Go сервис сравнения XML и выявления структурных различий (REST API, CLI, OpenAPI).',
        },
        {
          id: 'fcb-2',
          en: 'Optimized the comparison algorithm, making checks of large XML files 5× faster than the original solution.',
          ru: 'Ускорил алгоритм сравнения крупных XML-файлов в 5 раз относительно исходного решения.',
        },
        {
          id: 'fcb-3',
          en: 'Implemented change notifications and PDF / Excel report generation with email delivery.',
          ru: 'Реализовал уведомления об изменениях и генерацию отчётов в PDF / Excel с отправкой по e-mail.',
        },
        {
          id: 'fcb-4',
          en: 'Set up CI/CD with GitHub Actions and Docker; covered critical logic with tests (~80%).',
          ru: 'Настроил CI/CD (GitHub Actions) и Docker; покрыл критическую логику тестами (~80%).',
        },
      ],
    },
    {
      id: 'qush',
      org: { en: 'QUSH', ru: 'QUSH' },
      note: { en: 'student startup', ru: 'студенческий стартап' },
      role: { en: 'Software Engineer (Full-Stack)', ru: 'Software Engineer (Full-Stack)' },
      period: { en: 'Apr 2022 – Feb 2023', ru: 'Апрель 2022 – февраль 2023' },
      start: '2022-04', end: '2023-02',
      bullets: [
        {
          id: 'qush-1',
          en: 'Co-developed QUSH, a sports-venue booking MVP that reached the final of a student research competition.',
          ru: 'В команде разработал MVP QUSH — сервиса бронирования спортивных площадок; стартап вышел в финал конкурса научно-исследовательских работ студентов.',
        },
        {
          id: 'qush-2',
          en: 'Built the FastAPI / PostgreSQL backend and React frontend: venue search, time slots, payments, bookings.',
          ru: 'Реализовал backend (FastAPI, PostgreSQL) и frontend (React): поиск площадок, слоты, оплата, бронирование.',
        },
        {
          id: 'qush-3',
          en: 'Containerized the service with Docker; added an analytics module for venue occupancy and service performance.',
          ru: 'Контейнеризировал сервис в Docker; добавил аналитику загрузки площадок и эффективности сервиса.',
        },
      ],
    },
  ],

  education: {
    id: 'edu',
    school: { en: 'Astana IT University', ru: 'Astana IT University' },
    year: '2025',
    place: { en: 'Astana, Kazakhstan', ru: 'Астана, Казахстан' },
    lines: [
      {
        id: 'edu-1',
        en: "Bachelor's degree in Information Technology, Software Engineering. GPA: 3.33 / 4.0",
        ru: 'Бакалавр, информационные технологии, Software Engineering. GPA: 3.33 / 4.0',
      },
      {
        id: 'edu-2',
        en: 'Minor in FinTech Development; Military Department: reserve officer, Geographic Information Systems',
        ru: 'Майнор FinTech Developer; военная кафедра: офицер запаса, геоинформационные системы',
      },
      {
        id: 'edu-3',
        en: 'Courses: Golang Developer Bootcamp, Alem School (2025); Decentrathon 2.0 hackathon, Blockchain & AI (2024)',
        ru: 'Курсы: Golang Developer Bootcamp, Alem School (2025); хакатон Decentrathon 2.0, Blockchain & AI (2024)',
      },
    ],
  },

  skills: [
    {
      id: 'sk-llm',
      label: { en: 'LLM & NLP', ru: 'LLM и NLP' },
      en: 'RAG, GraphRAG, vLLM, Hugging Face TEI, QLoRA fine-tuning, FP8 / 4-bit quantization, embeddings and rerankers (BGE-M3, BGE-Reranker, multilingual-e5), intent routing',
      ru: 'RAG, GraphRAG, vLLM, Hugging Face TEI, дообучение QLoRA, квантование FP8 / 4-bit, эмбеддинги и реранкеры (BGE-M3, BGE-Reranker, multilingual-e5), маршрутизация запросов',
    },
    {
      id: 'sk-data',
      label: { en: 'Search & Data', ru: 'Поиск и данные' },
      en: 'Qdrant (HNSW), Neo4j (Cypher), PostgreSQL, MongoDB, IFC / BIM data',
      ru: 'Qdrant (HNSW), Neo4j (Cypher), PostgreSQL, MongoDB, IFC / BIM',
    },
    {
      id: 'sk-dev',
      label: { en: 'Development', ru: 'Разработка' },
      en: 'Python, Go, JavaScript, Node.js, FastAPI, REST API, OpenAPI, RabbitMQ, React, Git',
      ru: 'Python, Go, JavaScript, Node.js, FastAPI, REST API, OpenAPI, RabbitMQ, React, Git',
    },
    {
      id: 'sk-infra',
      label: { en: 'Infrastructure', ru: 'Инфраструктура' },
      en: 'AWS EC2 GPU (L40S, A10G), Docker, Docker Compose, Nginx, GitHub Actions, Prometheus, Grafana',
      ru: 'AWS EC2 GPU (L40S, A10G), Docker, Docker Compose, Nginx, GitHub Actions, Prometheus, Grafana',
    },
    {
      id: 'sk-lang',
      label: { en: 'Languages', ru: 'Языки' },
      en: 'Kazakh (native), Russian (C1), English (B2)',
      ru: 'казахский — родной, русский — C1, английский — B2',
    },
  ],
};

// Measured results, each tied to the CV line it comes from (src). Only numbers the CV states.
// kind: 'cut' (smaller is better, after = share of before), 'gain' (bigger is better),
// 'speed' (times faster), 'level' (a share reached, in `level` percent).
// tag names the "after" bar; the terminal draws before/after bars 32 blocks wide.
export const RESULTS = [
  {
    id: 'r-vram', src: 'ftt-1', kind: 'cut', before: 100, after: 40, value: '−60%',
    tag: { en: 'QLoRA', ru: 'QLoRA' },
    label: { en: 'Training VRAM when fine-tuning Qwen', ru: 'VRAM при дообучении Qwen' },
    note: { en: 'The fine-tune now fits on a single GPU.', ru: 'Дообучение помещается на одну GPU.' },
  },
  {
    id: 'r-acc', src: 'ftt-1', kind: 'gain', before: 100, after: 115, value: '+15%',
    tag: { en: 'fine-tuned', ru: 'после' },
    label: { en: 'Answer accuracy in the target domain', ru: 'Точность ответов в целевом домене' },
    note: { en: 'After fine-tuning on the corporate dataset.', ru: 'После дообучения на корпоративном датасете.' },
  },
  {
    id: 'r-lat', src: 'ftt-3', kind: 'cut', before: 100, after: 65, value: '−35%',
    tag: { en: 'vLLM', ru: 'vLLM' },
    label: { en: 'Response latency on an A10G, 24 GB', ru: 'Задержка ответа на A10G, 24 ГБ' },
    note: { en: 'Continuous batching and PagedAttention.', ru: 'Continuous batching и PagedAttention.' },
  },
  {
    id: 'r-xml', src: 'fcb-2', kind: 'speed', before: 1, after: 5, value: '5×',
    tag: { en: 'optimized', ru: 'после' },
    label: { en: 'Checks of large XML files, in Go', ru: 'Проверка крупных XML-файлов, Go' },
    note: { en: 'Against the original solution.', ru: 'Относительно исходного решения.' },
  },
  {
    id: 'r-search', src: 'ftt-4', kind: 'level', level: 94, value: '94%',
    tag: { en: 'Top-10 hit', ru: 'Top-10 hit' },
    label: { en: 'Semantic search under 150 ms, Qdrant HNSW', ru: 'Семантический поиск быстрее 150 мс, Qdrant HNSW' },
    note: { en: 'Hit rate after tuning the HNSW index parameters.', ru: 'Hit rate после настройки параметров HNSW-индекса.' },
  },
  {
    id: 'r-tests', src: 'fcb-4', kind: 'level', level: 80, value: '~80%',
    tag: { en: 'covered', ru: 'покрыто' },
    label: { en: 'Critical logic covered by tests', ru: 'Критическая логика покрыта тестами' },
    note: { en: 'With CI/CD on GitHub Actions and Docker.', ru: 'Вместе с CI/CD на GitHub Actions и Docker.' },
  },
];

// Systems I built, each a view on the CV lines it comes from (src). No facts beyond those lines.
export const PROJECTS = [
  {
    id: 'p-comply', job: 'dan', src: ['dan-1'],
    name: { en: 'Building-code compliance RAG', ru: 'RAG-проверка по нормам РК' },
    text: {
      en: 'A production multi-stage RAG pipeline on AWS that automates compliance checks against Kazakhstan building codes, with a context-quality gate and citation repair for code-clause references.',
      ru: 'Многоэтапный production RAG-пайплайн на AWS, который автоматизирует проверку соответствия строительным нормам РК: фильтр качества контекста и citation repair для ссылок на пункты норм.',
    },
  },
  {
    id: 'p-graph', job: 'dan', src: ['dan-4'],
    name: { en: 'GraphRAG over BIM models', ru: 'GraphRAG по BIM-моделям' },
    text: {
      en: 'A hybrid GraphRAG subsystem on Neo4j. My Node.js IFC-to-Fragments converter ingests BIM models with millions of entities; spatial relationships between elements become Cypher queries for automated audits.',
      ru: 'Гибридный GraphRAG на Neo4j. Мой Node.js-конвертер IFC → Fragments принимает BIM-модели с миллионами сущностей; пространственные связи элементов становятся Cypher-запросами для автоматизированного аудита.',
    },
  },
  {
    id: 'p-infer', job: 'dan', src: ['dan-2', 'dan-5'],
    name: { en: 'Inference on one GPU', ru: 'Инференс на одной GPU' },
    text: {
      en: 'Qwen3.6-27B (FP8) on vLLM, with BGE-M3 and BGE-Reranker-v2-m3 on Hugging Face TEI, all on one AWS EC2 g6e.4xlarge (NVIDIA L40S, 48 GB). Prometheus and Grafana track VRAM utilization and inference latency.',
      ru: 'Qwen3.6-27B (FP8) на vLLM, BGE-M3 и BGE-Reranker-v2-m3 на Hugging Face TEI — всё на одном AWS EC2 g6e.4xlarge (NVIDIA L40S, 48 ГБ). Prometheus и Grafana следят за утилизацией VRAM и задержками инференса.',
    },
  },
  {
    id: 'p-gate', job: 'dan', src: ['dan-3'],
    name: { en: 'Intent Gate', ru: 'Intent Gate' },
    text: {
      en: 'A low-latency router on a quantized 4B LLM. It classifies user intent and routes traffic between local models and fallback cloud APIs.',
      ru: 'Low-latency роутер на квантованной 4B-LLM. Классифицирует намерения пользователей и распределяет трафик между локальными моделями и резервными облачными API.',
    },
  },
  {
    id: 'p-text', job: 'ftt', src: ['ftt-2', 'ftt-4'],
    name: { en: 'Text-analytics platform', ru: 'Платформа текстовой аналитики' },
    text: {
      en: 'Semantic analysis of 50,000+ unstructured documents: multilingual-e5-large embeddings, Qdrant HNSW search, a bge-reranker-large cross-encoder. Search latency under 150 ms at a 94% Top-10 hit rate.',
      ru: 'Семантический анализ 50 000+ неструктурированных документов: эмбеддинги multilingual-e5-large, поиск Qdrant HNSW, кросс-энкодер bge-reranker-large. Задержка поиска < 150 мс при Top-10 Hit Rate 94%.',
    },
  },
  {
    id: 'p-qush', job: 'qush', src: ['qush-1', 'qush-2'],
    name: { en: 'QUSH, sports-venue booking', ru: 'QUSH, бронирование площадок' },
    text: {
      en: 'A student-startup MVP that reached the final of a student research competition. I built the FastAPI / PostgreSQL backend and the React frontend: venue search, time slots, payments, bookings.',
      ru: 'MVP студенческого стартапа, вышедший в финал конкурса научно-исследовательских работ студентов. Я сделал backend (FastAPI, PostgreSQL) и frontend (React): поиск площадок, слоты, оплата, бронирование.',
    },
  },
];

// Scale of the systems, as the CV states it.
export const FACTS = [
  { id: 'f-gpu', src: 'dan-2', value: '48 GB', label: { en: 'one NVIDIA L40S runs Qwen3.6-27B (FP8), BGE-M3 and BGE-Reranker-v2-m3', ru: 'одна NVIDIA L40S: Qwen3.6-27B (FP8), BGE-M3 и BGE-Reranker-v2-m3' } },
  { id: 'f-gate', src: 'dan-3', value: '4B', label: { en: 'quantized LLM behind the Intent Gate router', ru: 'квантованная LLM в роутере Intent Gate' } },
  { id: 'f-bim', src: 'dan-4', value: { en: 'millions', ru: 'миллионы' }, label: { en: 'of entities in the BIM models fed to Neo4j', ru: 'сущностей в BIM-моделях для Neo4j' } },
  { id: 'f-docs', src: 'ftt-2', value: '50,000+', valueRu: '50 000+', label: { en: 'unstructured documents in semantic analysis', ru: 'неструктурированных документов в семантическом анализе' } },
];

// Every citable line, flattened: [{ id, section, en, ru, ctx: { en, ru } }].
// ctx says where the line sits (employer and role) so a line read alone still makes sense.
export function cvLines(cv = CV) {
  const out = [{ id: cv.summary.id, section: 'summary', en: cv.summary.en, ru: cv.summary.ru, ctx: { en: 'Summary', ru: 'Профиль' } }];
  for (const job of cv.experience) {
    const ctx = {
      en: `${job.role.en}, ${job.org.en}${job.note ? ' (' + job.note.en + ')' : ''}, ${job.period.en}`,
      ru: `${job.role.ru}, ${job.org.ru}${job.note ? ' (' + job.note.ru + ')' : ''}, ${job.period.ru}`,
    };
    for (const b of job.bullets) out.push({ id: b.id, section: 'experience', job: job.id, en: b.en, ru: b.ru, ctx });
  }
  const e = cv.education;
  for (const l of e.lines) {
    out.push({ id: l.id, section: 'education', en: l.en, ru: l.ru, ctx: { en: `${e.school.en}, ${e.year}`, ru: `${e.school.ru}, ${e.year}` } });
  }
  for (const s of cv.skills) out.push({ id: s.id, section: 'skills', en: s.en, ru: s.ru, ctx: { en: s.label.en, ru: s.label.ru } });
  const c = cv.contact;
  out.push({
    id: 'contact', section: 'contact',
    en: `${cv.location.en}. Email ${c.email}, phone ${c.phone}, LinkedIn ${c.linkedin}, GitHub ${c.github}.`,
    ru: `${cv.location.ru}. E-mail ${c.email}, телефон ${c.phone}, LinkedIn ${c.linkedin}, GitHub ${c.github}.`,
    ctx: { en: 'Contact', ru: 'Контакты' },
  });
  return out;
}
