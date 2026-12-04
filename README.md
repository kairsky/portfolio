# Abylaikhan Kairkhanov, interactive CV
nLive: https://portfolio-amber-beta-16.vercel.app

An AI engineer's CV as a small playfield. Seven cards along the top hold the CV sections. Below them lives a hand-drawn engineer in a red hard hat; under him is a dark terminal that prints the CV.

Pick a card and he runs to it, fires at it, and the terminal types the command and prints that section. Type a command yourself, or ask a question in your own words: the terminal answers from the CV only, and every answer cites the CV line it used. Click the engineer to talk to him.

Plain HTML, CSS and JavaScript (ES modules), with no build step and no framework. One serverless function, for the AI answers.

## How answers work

Every CV line has a stable id, such as `dan-2` or `ftt-1`. The terminal tries three sources in order and says which one answered:

1. **Claude inside claude.ai**, when the page runs as a claude.ai artifact.
2. **`/api/chat`**, a Vercel function that calls the Claude API with the whole CV as context. It needs `ANTHROPIC_API_KEY`.
3. **Search in the browser**: BM25 over the CV lines, with no model. It quotes the matching lines as written, and when nothing matches well enough it says the CV does not cover the question. This path always works, including on a static host with no key.

Model answers then go through the same citation check: unknown ids are replaced with the line that actually supports the sentence, or removed, and the terminal lists every repair. Above each answer a short trace shows the real stages: route, retrieve, gate, generate, cite. Click an id to print its line (`source dan-2`).

The AI speaks in the first person, as the engineer on the page, and says it is an AI answering from the CV if asked.

`check` compares pasted job requirements with the CV, line by line, in the browser.

## Commands

`whoami` `results` `experience` `projects` `skills` `education` `contact` print the sections. Also: `help`, `ls`, `check`, `cv` (PDFs), `email`, `linkedin`, `github`, `talk`, `snow`, `lang ru` / `lang en`, `source <id>`, `clear`, and `hire` (try `sudo hire`). Anything else is a question.

Keyboard: `/` focuses the prompt, ↑ and ↓ walk through earlier commands, Tab completes a command, Esc stops an answer and closes the speech bubble.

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

All facts live in [`public/data/cv.js`](public/data/cv.js), in English and Russian: the CV lines, the measured results, the scale facts and the projects (each project names the CV lines it comes from). Interface text and the engineer's lines live in [`public/js/i18n.js`](public/js/i18n.js). After editing:

```bash
npm run check          # unique ids, both languages, every number in Results and Projects appears in its source line
npm run build:static   # bakes the English CV and the card icons into index.html, for search engines and visitors without JavaScript
```

The PDFs are in `public/cv/`.

## Files

```
api/chat.js            Claude API answers with citations (Vercel function)
public/index.html      the page; the CV between cv:start and cv:end is generated
public/css/site.css    page, cards, stage, speech bubble, terminal
public/data/cv.js      every fact on the site, with line ids
public/js/app.js       page glue: cards, language, the engineer, the terminal
public/js/mascot.js    the engineer in the hard hat: drawing, moods, running, firing, snow
public/js/console.js   commands, questions, answer trace, citations, job-post check
public/js/render.js    CV sections as terminal output, shared by the browser and build-static
public/js/pixel.js     pixel font for the name banner, and the card icons
public/js/dither.js    dithered pictures in little windows
public/js/answer.js    answer chain: claude.ai, /api/chat, browser search
public/js/rag.js       BM25 retrieval, context gate, citation repair, job-post matching
scripts/               dev server, data check, static build
```

Motion follows `prefers-reduced-motion`: with it on, the engineer stands still, nothing types or snows, and every section prints at once.
