# Abylaikhan Kairkhanov, interactive CV

The CV of an AI engineer drawn as one sheet of a construction drawing set. The building is the CV: the foundation is education, the floors are the profile, experience, skills and results, the roof is contact. A tower crane installs a floor for each section you open. Next to the drawing, a console answers questions about his work from the CV only, and every answer cites the CV line it used.

Plain HTML, CSS and JavaScript (ES modules), with no build step and no framework. One serverless function, for the AI answers.

## How answers work

Every CV line has a stable id, such as `dan-2` or `ftt-1`. The console tries three sources in order and says which one answered:

1. **Claude inside claude.ai**, when the page runs as a claude.ai artifact.
2. **`/api/chat`**, a Vercel function that calls the Claude API with the whole CV as context. It needs `ANTHROPIC_API_KEY`.
3. **Search in the browser**: BM25 over the CV lines, with no model. It quotes the matching lines as written, and when nothing matches well enough it says the CV does not cover the question. This path always works, including on a static host with no key.

Model answers then go through the same citation check: unknown ids are replaced with the line that actually supports the sentence, or removed, and the console lists every repair. The trace above each answer shows the real stages: route, retrieve, context gate, generate, citations.

`check` (or the "Check a job post" chip) compares pasted job requirements with the CV, line by line, in the browser.

## Run locally

```bash
npm install
cp .env.example .env    # optional: add ANTHROPIC_API_KEY for AI answers
npm run dev             # http://localhost:5173
```

Without a key the site runs in browser-search mode.

## Deploy on Vercel

1. Import the repository in Vercel. Framework preset: **Other**. `vercel.json` already sets the output directory to `public`.
2. In **Project Settings → Environment Variables**, add `ANTHROPIC_API_KEY`.
3. Redeploy.

Optional variables:

| Variable | Default | What it does |
|---|---|---|
| `ANTHROPIC_MODEL` | `claude-opus-5-5` | Model for answers. `claude-haiku-5-5` costs much less. |
| `ANTHROPIC_EFFORT` | `low` | Reasoning effort for the short answers. |
| `CHAT_PER_MINUTE` | `6` | Questions per visitor per minute. |
| `CHAT_PER_DAY` | `60` | Questions per visitor per day. |
| `ALLOWED_ORIGINS` | the site's own host | Extra origins allowed to call `/api/chat`, comma-separated. |

The rate limit lives in the function's memory, so treat it as a brake rather than a guarantee. Set a monthly spend limit for the key in the Claude Console as well.

## Edit the CV

All facts live in [`public/data/cv.js`](public/data/cv.js), in English and Russian. Interface text lives in [`public/js/i18n.js`](public/js/i18n.js). After editing:

```bash
npm run check          # ids are unique, both languages are present, every number in Results appears in its source line
npm run build:static   # bakes the English CV into index.html, for search engines and visitors without JavaScript
```

The PDFs are in `public/cv/`.

## Files

```
api/chat.js            Claude API answers with citations (Vercel function)
public/index.html      the page; the CV block between cv:start and cv:end is generated
public/css/site.css    the sheet: light (paper) and dark (cyanotype) themes
public/data/cv.js      every fact on the site, with line ids
public/js/app.js       page glue: language, theme, console, drawing, CV sheets
public/js/scene.js     the SVG drawing: building, crane, revision clouds, stamp
public/js/console.js   commands, questions, answer trace, citations, job-post check
public/js/answer.js    answer chain: claude.ai, /api/chat, browser search
public/js/rag.js       BM25 retrieval, context gate, citation repair, job-post matching
public/js/render.js    CV sections as HTML, shared by the browser and build-static
scripts/               dev server, data check, static CV build
```

Keyboard: `/` focuses the console, ↑ and ↓ walk through earlier commands, Tab completes a command, Esc stops an answer. Try `help`.
