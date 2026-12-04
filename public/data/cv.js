// Single source of truth for every fact on the site. Text is keyed by language
// ({ en }) and taken verbatim from the CV PDF in /cv. Every line has a stable id:
// the console cites these ids, the in-browser retrieval indexes them, and
// api/chat.js puts them into the model's system prompt.

export const CV = {
  name: { en: 'Abylaikhan Kairkhanov' },
  short: { en: 'Abylaikhan' },
  role: { en: 'AI Engineer' },
  location: { en: 'Astana, Kazakhstan' },
  contact: {
    email: 'kairkhanovabylai@gmail.com',
    linkedin: 'linkedin.com/in/abylai-kairkhanov-b8b59929a',
    github: 'github.com/kairsky',
    pdf: { en: 'cv/Abylaikhan_Kairkhanov_CV.pdf' },
  },

  summary: {
    id: 'sum',
    en: 'AI Engineer with 2+ years building LLM and RAG systems and 3+ years in software development. Specializing in RAG and GraphRAG pipelines, self-hosted LLM inference (vLLM, FP8 / 4-bit quantization) and vector and graph search (Qdrant, Neo4j) on AWS GPU infrastructure. Currently automating compliance checks against Kazakhstan building codes.',
  },

  experience: [
    {
      id: 'dan',
      org: { en: 'DAN and PARTNERS' },
      note: { en: 'architecture & engineering design' },
      role: { en: 'AI Engineer' },
      period: { en: 'Nov 2025 – Present' },
      start: '2025-11', end: null,
      bullets: [
        {
          id: 'dan-1',
          en: 'Designed and deployed a production-grade multi-stage RAG pipeline on AWS that automates compliance checks against Kazakhstan building codes, with a context-quality gate and citation repair for code-clause references.',
        },
        {
          id: 'dan-2',
          en: 'Self-hosted inference on one NVIDIA RTX PRO 6000 Blackwell (96 GB) on AWS EC2: Qwen3.6-35B-A3B (NVFP4) on vLLM, BGE-M3 and BGE-Reranker-v2-m3 on Hugging Face TEI, raising token throughput and cutting hosting costs.',
        },
        {
          id: 'dan-3',
          en: 'Built a low-latency Intent Gate on a quantized 4B LLM that classifies user intent and routes traffic between local models and fallback cloud APIs to optimize resource allocation.',
        },
        {
          id: 'dan-4',
          en: 'Built a hybrid GraphRAG subsystem on Neo4j: a Node.js IFC-to-Fragments converter ingests BIM models with millions of entities; spatial relationships between elements become Cypher queries for automated audits.',
        },
        {
          id: 'dan-5',
          en: 'Introduced production observability: optimized Docker Compose deployment profiles and Prometheus / Grafana dashboards with a GPU exporter tracking VRAM utilization and inference latency.',
        },
      ],
    },
    {
      id: 'ftt',
      org: { en: 'FTT AI' },
      note: null,
      role: { en: 'AI Engineer' },
      period: { en: 'Sep 2024 – Sep 2025' },
      start: '2024-09', end: '2025-09',
      bullets: [
        {
          id: 'ftt-1',
          en: 'Fine-tuned a Qwen LLM with QLoRA (4-bit) on a domain-specific corporate dataset, cutting training VRAM by 60% to fit on a single GPU and improving answer accuracy in the target domain by 15%.',
        },
        {
          id: 'ftt-2',
          en: 'Designed a text-analytics platform on a multi-stage RAG pipeline (multilingual-e5-large embeddings → Qdrant HNSW search → bge-reranker-large cross-encoder) for semantic analysis of 50,000+ unstructured documents.',
        },
        {
          id: 'ftt-3',
          en: 'Deployed vLLM inference on AWS EC2 g5.2xlarge (NVIDIA A10G, 24 GB), reducing response latency by 35% through continuous batching and PagedAttention.',
        },
        {
          id: 'ftt-4',
          en: 'Tuned Qdrant HNSW index parameters: semantic search latency under 150 ms at a 94% Top-10 hit rate.',
        },
      ],
    },
    {
      id: 'fcb',
      org: { en: 'First Credit Bureau' },
      note: { en: 'financial services · Almaty, Kazakhstan' },
      role: { en: 'Software Engineer Intern' },
      period: { en: 'Mar 2023 – Jul 2023' },
      start: '2023-03', end: '2023-07',
      bullets: [
        {
          id: 'fcb-1',
          en: 'Built a Go application for automated XML comparison and structural diff detection (REST API, CLI, OpenAPI).',
        },
        {
          id: 'fcb-2',
          en: 'Optimized the comparison algorithm, making checks of large XML files 5× faster than the original solution.',
        },
        {
          id: 'fcb-3',
          en: 'Implemented change notifications and PDF / Excel report generation with email delivery.',
        },
        {
          id: 'fcb-4',
          en: 'Set up CI/CD with GitHub Actions and Docker; covered critical logic with tests (~80%).',
        },
      ],
    },
    {
      id: 'qush',
      org: { en: 'QUSH' },
      note: { en: 'student startup' },
      role: { en: 'Software Engineer (Full-Stack)' },
      period: { en: 'Apr 2022 – Feb 2023' },
      start: '2022-04', end: '2023-02',
      bullets: [
        {
          id: 'qush-1',
          en: 'Co-developed QUSH, a sports-venue booking MVP that reached the final of a student research competition.',
        },
        {
          id: 'qush-2',
          en: 'Built the FastAPI / PostgreSQL backend and React frontend: venue search, time slots, payments, bookings.',
        },
        {
          id: 'qush-3',
          en: 'Containerized the service with Docker; added an analytics module for venue occupancy and service performance.',
        },
      ],
    },
  ],

  education: {
    id: 'edu',
    school: { en: 'Astana IT University' },
    year: '2025',
    place: { en: 'Astana, Kazakhstan' },
    lines: [
      {
        id: 'edu-1',
        en: "Bachelor's degree in Information Technology, Software Engineering. GPA: 3.33 / 4.0",
      },
      {
        id: 'edu-2',
        en: 'Minor in FinTech Development; Military Department: reserve officer, Geographic Information Systems',
      },
      {
        id: 'edu-3',
        en: 'Courses: Golang Developer Bootcamp, Alem School (2025); Decentrathon 2.0 hackathon, Blockchain & AI (2024)',
      },
    ],
  },

  skills: [
    {
      id: 'sk-llm',
      label: { en: 'LLM & NLP' },
      en: 'RAG, GraphRAG, vLLM, Hugging Face TEI, QLoRA fine-tuning, FP8 / 4-bit quantization, embeddings and rerankers (BGE-M3, BGE-Reranker, multilingual-e5), intent routing',
    },
    {
      id: 'sk-data',
      label: { en: 'Search & Data' },
      en: 'Qdrant (HNSW), Neo4j (Cypher), PostgreSQL, MongoDB, IFC / BIM data',
    },
    {
      id: 'sk-dev',
      label: { en: 'Development' },
      en: 'Python, Go, JavaScript, Node.js, FastAPI, REST API, OpenAPI, RabbitMQ, React, Git',
    },
    {
      id: 'sk-infra',
      label: { en: 'Infrastructure' },
      en: 'AWS EC2 (RTX PRO 6000, A10G), Docker, Docker Compose, Nginx, GitHub Actions, Prometheus, Grafana',
    },
    {
      id: 'sk-lang',
      label: { en: 'Languages' },
      en: 'Kazakh (native), Russian (C1), English (B2)',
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
    tag: { en: 'QLoRA' },
    label: { en: 'Training VRAM when fine-tuning Qwen' },
    note: { en: 'The fine-tune now fits on a single GPU.' },
  },
  {
    id: 'r-acc', src: 'ftt-1', kind: 'gain', before: 100, after: 115, value: '+15%',
    tag: { en: 'fine-tuned' },
    label: { en: 'Answer accuracy in the target domain' },
    note: { en: 'After fine-tuning on the corporate dataset.' },
  },
  {
    id: 'r-lat', src: 'ftt-3', kind: 'cut', before: 100, after: 65, value: '−35%',
    tag: { en: 'vLLM' },
    label: { en: 'Response latency on an A10G, 24 GB' },
    note: { en: 'Continuous batching and PagedAttention.' },
  },
  {
    id: 'r-xml', src: 'fcb-2', kind: 'speed', before: 1, after: 5, value: '5×',
    tag: { en: 'optimized' },
    label: { en: 'Checks of large XML files, in Go' },
    note: { en: 'Against the original solution.' },
  },
  {
    id: 'r-search', src: 'ftt-4', kind: 'level', level: 94, value: '94%',
    tag: { en: 'Top-10 hit' },
    label: { en: 'Semantic search under 150 ms, Qdrant HNSW' },
    note: { en: 'Hit rate after tuning the HNSW index parameters.' },
  },
  {
    id: 'r-tests', src: 'fcb-4', kind: 'level', level: 80, value: '~80%',
    tag: { en: 'covered' },
    label: { en: 'Critical logic covered by tests' },
    note: { en: 'With CI/CD on GitHub Actions and Docker.' },
  },
];

// Systems I built, each a view on the CV lines it comes from (src). No facts beyond those lines.
export const PROJECTS = [
  {
    id: 'p-comply', job: 'dan', src: ['dan-1'],
    name: { en: 'Building-code compliance RAG' },
    text: {
      en: 'A production multi-stage RAG pipeline on AWS that automates compliance checks against Kazakhstan building codes, with a context-quality gate and citation repair for code-clause references.',
    },
  },
  {
    id: 'p-graph', job: 'dan', src: ['dan-4'],
    name: { en: 'GraphRAG over BIM models' },
    text: {
      en: 'A hybrid GraphRAG subsystem on Neo4j. My Node.js IFC-to-Fragments converter ingests BIM models with millions of entities; spatial relationships between elements become Cypher queries for automated audits.',
    },
  },
  {
    id: 'p-infer', job: 'dan', src: ['dan-2', 'dan-5'],
    name: { en: 'Inference on one GPU' },
    text: {
      en: 'Qwen3.6-35B-A3B (NVFP4) on vLLM, with BGE-M3 and BGE-Reranker-v2-m3 on Hugging Face TEI, all on one NVIDIA RTX PRO 6000 Blackwell (96 GB) on AWS EC2. Prometheus and Grafana track VRAM utilization and inference latency.',
    },
  },
  {
    id: 'p-gate', job: 'dan', src: ['dan-3'],
    name: { en: 'Intent Gate' },
    text: {
      en: 'A low-latency router on a quantized 4B LLM. It classifies user intent and routes traffic between local models and fallback cloud APIs.',
    },
  },
  {
    id: 'p-text', job: 'ftt', src: ['ftt-2', 'ftt-4'],
    name: { en: 'Text-analytics platform' },
    text: {
      en: 'Semantic analysis of 50,000+ unstructured documents: multilingual-e5-large embeddings, Qdrant HNSW search, a bge-reranker-large cross-encoder. Search latency under 150 ms at a 94% Top-10 hit rate.',
    },
  },
  {
    id: 'p-qush', job: 'qush', src: ['qush-1', 'qush-2'],
    name: { en: 'QUSH, sports-venue booking' },
    text: {
      en: 'A student-startup MVP that reached the final of a student research competition. I built the FastAPI / PostgreSQL backend and the React frontend: venue search, time slots, payments, bookings.',
    },
  },
];

// Scale of the systems, as the CV states it.
export const FACTS = [
  { id: 'f-gpu', src: 'dan-2', value: '96 GB', label: { en: 'one NVIDIA RTX PRO 6000 Blackwell runs Qwen3.6-35B-A3B (NVFP4), BGE-M3 and BGE-Reranker-v2-m3' } },
  { id: 'f-gate', src: 'dan-3', value: '4B', label: { en: 'quantized LLM behind the Intent Gate router' } },
  { id: 'f-bim', src: 'dan-4', value: { en: 'millions' }, label: { en: 'of entities in the BIM models fed to Neo4j' } },
  { id: 'f-docs', src: 'ftt-2', value: '50,000+', label: { en: 'unstructured documents in semantic analysis' } },
];

// Every citable line, flattened: [{ id, section, en, ctx: { en } }].
// ctx says where the line sits (employer and role) so a line read alone still makes sense.
export function cvLines(cv = CV) {
  const out = [{ id: cv.summary.id, section: 'summary', en: cv.summary.en, ctx: { en: 'Summary' } }];
  for (const job of cv.experience) {
    const ctx = { en: `${job.role.en}, ${job.org.en}${job.note ? ' (' + job.note.en + ')' : ''}, ${job.period.en}` };
    for (const b of job.bullets) out.push({ id: b.id, section: 'experience', job: job.id, en: b.en, ctx });
  }
  const e = cv.education;
  for (const l of e.lines) {
    out.push({ id: l.id, section: 'education', en: l.en, ctx: { en: `${e.school.en}, ${e.year}` } });
  }
  for (const s of cv.skills) out.push({ id: s.id, section: 'skills', en: s.en, ctx: { en: s.label.en } });
  const c = cv.contact;
  out.push({
    id: 'contact', section: 'contact',
    en: `${cv.location.en}. Email ${c.email}, LinkedIn ${c.linkedin}, GitHub ${c.github}.`,
    ctx: { en: 'Contact' },
  });
  return out;
}
