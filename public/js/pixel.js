// pixel.js: the pixel-font name banner and the pixel card icons.
// Plain ES module, no dependencies, no DOM access: both functions return SVG markup strings.
//
//   bannerSVG(['ABYLAIKHAN KAIRKHANOV'])            one line
//   bannerSVG(['ABYLAIKHAN', 'KAIRKHANOV'])         stacked lines, left aligned
//   iconSVG('summary' | 'results' | 'experience' | 'projects' | 'skills' | 'education' | 'contact')
//
// Banner markup: every pixel is its own square with a thin gap, so the grid shows.
//   <svg class="banner__svg" viewBox=...>
//     <g class="banner__ch" style="--i:N">              one per letter; N counts letters across all lines
//       <rect class="banner__hit" .../>                 transparent box, so hovering a gap still counts
//       <rect class="banner__sh" style="--d" .../>     drop shadow: a solid cell, half a cell right of and below its pixel
//       <rect class="banner__px" style="--d;--g" .../>  the pixels
//     </g>
//   </svg>
// --d is the pixel's delay in the brick-laying build: letters left to right, each from its bottom row up.
// --g is the pixel's offset in the glint that sweeps diagonally across the name. CSS owns timing and colour.

// ---------------------------------------------------------------- geometry

const CELL = 10; // one pixel, in viewBox units
const GAP = 1.5; // empty space between neighbouring pixels: the grid stays visible
const DEPTH = 0.5; // the drop shadow sits this many cells right of and below each pixel
const ROWS = 7; // cap height
const TRACK = 1; // empty columns between glyphs
const SPACE = 3; // width of a space, in columns
const LEADING = 2; // empty rows between stacked lines

// Timing handed to CSS as per-pixel delays (CSS owns durations and easing).
const LETTER_MS = 55; // brick laying: the next letter starts this much later
const ROW_MS = 38; // inside a letter, each row up starts this much later (bricks go bottom up)
const GLINT_MS = 9; // the glint moves one diagonal step per this many ms

// ---------------------------------------------------------------- font
// Bold arcade face: rows top to bottom, '#' filled, '.' empty, cap height 7 rows.
// Stems are two columns wide, bars one row high, corners square; round letters lose one corner cell.
// Rows after the 7th hang below the baseline.

const FONT = {
  A: '.####. ##..## ##..## ###### ##..## ##..## ##..##',
  B: '#####. ##..## ##..## #####. ##..## ##..## #####.',
  C: '.##### ##.... ##.... ##.... ##.... ##.... .#####',
  D: '#####. ##..## ##..## ##..## ##..## ##..## #####.',
  E: '###### ##.... ##.... #####. ##.... ##.... ######',
  F: '###### ##.... ##.... #####. ##.... ##.... ##....',
  G: '.##### ##.... ##.... ##.### ##..## ##..## .#####',
  H: '##..## ##..## ##..## ###### ##..## ##..## ##..##',
  I: '###### ..##.. ..##.. ..##.. ..##.. ..##.. ######',
  J: '....## ....## ....## ....## ##..## ##..## .####.',
  K: '##..## ##.##. ####.. ###... ####.. ##.##. ##..##',
  L: '##.... ##.... ##.... ##.... ##.... ##.... ######',
  M: '##...## ###.### ####### ##.#.## ##...## ##...## ##...##',
  N: '##..## ###.## ###### ##.### ##..## ##..## ##..##',
  O: '.####. ##..## ##..## ##..## ##..## ##..## .####.',
  P: '#####. ##..## ##..## #####. ##.... ##.... ##....',
  Q: '.####. ##..## ##..## ##..## ##.### ##..## .###.# .....#',
  R: '#####. ##..## ##..## #####. ##.##. ##..## ##..##',
  S: '.##### ##.... ##.... .####. ....## ....## #####.',
  T: '###### ..##.. ..##.. ..##.. ..##.. ..##.. ..##..',
  U: '##..## ##..## ##..## ##..## ##..## ##..## .####.',
  V: '##..## ##..## ##..## ##..## ##..## .####. ..##..',
  W: '##...## ##...## ##...## ##.#.## ####### ###.### ##...##',
  X: '##..## ##..## .####. ..##.. .####. ##..## ##..##',
  Y: '##..## ##..## ##..## .####. ..##.. ..##.. ..##..',
  Z: '###### ....## ...##. ..##.. .##... ##.... ######',

  0: '.####. ##..## ##.### ###.## ##..## ##..## .####.',
  1: '..##.. .###.. ..##.. ..##.. ..##.. ..##.. ######',
  2: '.####. ##..## ....## ...##. ..##.. .##... ######',
  3: '#####. ....## ....## .####. ....## ....## #####.',
  4: '##..## ##..## ##..## ###### ....## ....## ....##',
  5: '###### ##.... ##.... #####. ....## ....## #####.',
  6: '.####. ##.... ##.... #####. ##..## ##..## .####.',
  7: '###### ....## ...##. ..##.. ..##.. ..##.. ..##..',
  8: '.####. ##..## ##..## .####. ##..## ##..## .####.',
  9: '.####. ##..## ##..## .##### ....## ....## .####.',

  '-': '.... .... .... #### .... .... ....',
  '.': '.. .. .. .. .. ## ##',
  ',': '.. .. .. .. .. ## ## #.',
  '!': '## ## ## ## ## .. ##',
  '?': '.####. ##..## ....## ...##. ..##.. ...... ..##..',
  ':': '.. ## ## .. ## ## ..',
  "'": '## ## .. .. .. .. ..',
  '/': '....## ....## ...##. ..##.. .##... ##.... ##....',
  '+': '...... ..##.. ..##.. ###### ..##.. ..##.. ......',
  _: '...... ...... ...... ...... ...... ...... ######',
  '>': '##.... .##... ..##.. ...##. ..##.. .##... ##....',
  '<': '....## ...##. ..##.. .##... ..##.. ...##. ....##',
};

function parseGlyph(src) {
  const rows = src.trim().split(/\s+/);
  const w = rows[0].length;
  const cells = [];
  rows.forEach((row, r) => {
    for (let c = 0; c < w; c++) if (row[c] === '#') cells.push([c, r]);
  });
  return { w, cells };
}

const glyphCache = new Map();
function glyph(ch) {
  if (glyphCache.has(ch)) return glyphCache.get(ch);
  const src = FONT[ch] ?? null;
  const g = src ? parseGlyph(src) : null;
  glyphCache.set(ch, g);
  return g;
}

// ---------------------------------------------------------------- banner

function layoutLine(text) {
  const glyphs = [];
  let x = 0;
  let bottom = ROWS - 1;
  for (const ch of text) {
    const g = ch === ' ' ? null : glyph(ch) ?? glyph('?');
    if (!g) { x += SPACE + TRACK; continue; }
    glyphs.push({ x, g });
    for (const [, r] of g.cells) if (r > bottom) bottom = r;
    x += g.w + TRACK;
  }
  return { glyphs, cols: Math.max(0, x - TRACK), bottom };
}

const escapeAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const num = (v) => Math.round(v * 100) / 100;

export function bannerSVG(lines) {
  const texts = (Array.isArray(lines) ? lines : [lines])
    .map((s) => String(s ?? '').normalize('NFC').toUpperCase().replace(/\s+/g, ' ').trim());
  const out = [];
  const size = num(CELL - GAP);
  let y = 0; // top row of the current line, in cells
  let cols = 0;
  let letter = 0; // counts letters across all lines: the build runs on from one line to the next
  texts.forEach((text) => {
    const line = layoutLine(text);
    cols = Math.max(cols, line.cols);
    for (const { x, g } of line.glyphs) {
      const i = letter++;
      const shadow = [];
      const pixels = [];
      for (const [c, r] of g.cells) {
        const px = (x + c) * CELL;
        const py = (y + r) * CELL;
        const delay = i * LETTER_MS + (ROWS - 1 - Math.min(r, ROWS - 1)) * ROW_MS + (c % 2) * 12;
        const glint = (x + c + y + r) * GLINT_MS;
        const style = `style="--d:${delay}ms;--g:${glint}ms"`;
        shadow.push(`<rect class="banner__sh" x="${px + DEPTH * CELL}" y="${py + DEPTH * CELL}" width="${CELL}" height="${CELL}" style="--d:${delay}ms"/>`);
        pixels.push(`<rect class="banner__px" x="${px}" y="${py}" width="${size}" height="${size}" ${style}/>`);
      }
      out.push(`<g class="banner__ch" style="--i:${i}">`
        + `<rect class="banner__hit" x="${x * CELL}" y="${y * CELL}" width="${(g.w + DEPTH) * CELL}" height="${(ROWS + DEPTH) * CELL}"/>`
        + shadow.join('') + pixels.join('') + '</g>');
    }
    y += line.bottom + 1 + LEADING;
  });
  const width = (cols + DEPTH) * CELL;
  const height = (y - LEADING + DEPTH) * CELL;
  const label = escapeAttr(texts.join(' '));
  return `<svg class="banner__svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMinYMid meet" role="img" aria-label="${label}" style="--cols:${cols};--letters:${letter}">`
    + out.join('')
    + '</svg>';
}

// ---------------------------------------------------------------- outline tracing
// Turns a set of grid cells into closed outline loops (outer edges clockwise, holes counter-clockwise),
// returned as lists of corner points in cell coordinates. Where two filled cells meet only at a corner,
// the walk takes the sharpest right turn and so stays on the cell it came along: an outline may touch
// itself at such a corner but never crosses itself, so both the stroke and a nonzero fill come out right.

const STEP = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // east, south, west, north (clockwise on screen)

function trace(cells) {
  const filled = new Set(cells.map(([x, y]) => x + ',' + y));
  const on = (x, y) => filled.has(x + ',' + y);
  const edges = [];
  const from = new Map();
  const add = (x, y, d) => {
    const i = edges.push({ x, y, d }) - 1;
    const k = x + ',' + y;
    if (!from.has(k)) from.set(k, []);
    from.get(k).push(i);
  };
  for (const [x, y] of cells) {
    if (!on(x, y - 1)) add(x, y, 0); // top side, heading east
    if (!on(x + 1, y)) add(x + 1, y, 1); // right side, heading south
    if (!on(x, y + 1)) add(x + 1, y + 1, 2); // bottom side, heading west
    if (!on(x - 1, y)) add(x, y + 1, 3); // left side, heading north
  }
  const used = new Uint8Array(edges.length);
  const loops = [];
  for (let s = 0; s < edges.length; s++) {
    if (used[s]) continue;
    const pts = [];
    let i = s;
    while (!used[i]) {
      used[i] = 1;
      const e = edges[i];
      const ex = e.x + STEP[e.d][0];
      const ey = e.y + STEP[e.d][1];
      const outs = from.get(ex + ',' + ey);
      let next = -1;
      for (const turn of [1, 0, 3]) { // right, straight on, left
        const want = (e.d + turn) % 4;
        const j = outs.find((k) => edges[k].d === want);
        if (j !== undefined) { next = j; break; }
      }
      if (edges[next].d !== e.d) pts.push([ex, ey]);
      i = next;
    }
    loops.push(pts);
  }
  return loops;
}

// Outline loops to SVG path data; X and Y map cell coordinates to viewBox units.
function pathData(loops, X, Y) {
  let d = '';
  for (const pts of loops) {
    d += 'M' + X(pts[0][0]) + ' ' + Y(pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      d += pts[i][0] !== pts[i - 1][0] ? 'H' + X(pts[i][0]) : 'V' + Y(pts[i][1]);
    }
    d += 'Z';
  }
  return d;
}

// ---------------------------------------------------------------- icons
// 12x12 drawings, one cell = 2px at the intended 24px size.

const ICONS = {
  // a smiling face under a hard hat (the mascot's own hat)
  summary: [
    '.....##.....',
    '...######...',
    '..########..',
    '############',
    '.#........#.',
    '.#.##..##.#.',
    '.#.##..##.#.',
    '.#........#.',
    '.#.#....#.#.',
    '.#..####..#.',
    '..#......#..',
    '...######...',
  ],
  // four bars rising on a base line
  results: [
    '............',
    '.........##.',
    '.........##.',
    '.........##.',
    '......##.##.',
    '......##.##.',
    '......##.##.',
    '...##.##.##.',
    '...##.##.##.',
    '##.##.##.##.',
    '##.##.##.##.',
    '############',
  ],
  // a briefcase: handle, solid case split by the seam, a latch across it
  experience: [
    '............',
    '....####....',
    '....#..#....',
    '.##########.',
    '############',
    '############',
    '############',
    '.....##.....',
    '############',
    '############',
    '.##########.',
    '............',
  ],
  // a chip: solid package, two pins a side, a framed die in the middle
  projects: [
    '....#..#....',
    '....#..#....',
    '..########..',
    '..########..',
    '####....####',
    '..##.##.##..',
    '..##.##.##..',
    '####....####',
    '..########..',
    '..########..',
    '....#..#....',
    '....#..#....',
  ],
  // a terminal window: title bar, prompt chevron, cursor
  skills: [
    '............',
    '############',
    '############',
    '#..........#',
    '#.##.......#',
    '#..##......#',
    '#...##.....#',
    '#..##......#',
    '#.##..####.#',
    '#..........#',
    '############',
    '............',
  ],
  // a mortarboard: the flat board with its button, the cap under it, the tassel on its cord
  education: [
    '.....##.....',
    '...######...',
    '.###....###.',
    '###..##..###',
    '.###....###.',
    '...######..#',
    '..#.####.#.#',
    '..#......#.#',
    '..#......#.#',
    '..########.#',
    '..........##',
    '..........##',
  ],
  // an envelope with its flap closed
  contact: [
    '............',
    '............',
    '############',
    '############',
    '#.########.#',
    '#..######..#',
    '#...####...#',
    '#....##....#',
    '#..........#',
    '############',
    '............',
    '............',
  ],
};

const iconCache = new Map();

export function iconSVG(name) {
  const rows = ICONS[name];
  if (!rows) return '';
  if (!iconCache.has(name)) {
    const cells = [];
    rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) if (row[c] === '#') cells.push([c, r]);
    });
    iconCache.set(name, pathData(trace(cells), (x) => x, (y) => y));
  }
  return `<svg class="pixel-icon pixel-icon--${name}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" width="24" height="24" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true" focusable="false"><path d="${iconCache.get(name)}"/></svg>`;
}
