// pixel.js: the pixel-font name banner and the pixel card icons.
// Plain ES module, no dependencies, no DOM access: both functions return SVG markup strings.
//
//   bannerSVG(['ABYLAIKHAN KAIRKHANOV'])            one line
//   bannerSVG(['ABYLAIKHAN', 'KAIRKHANOV'])         stacked lines, left aligned
//   iconSVG('summary' | 'results' | 'experience' | 'projects' | 'skills' | 'education' | 'contact')
//
// Banner markup:
//   <svg class="banner__svg" viewBox=...>
//     <g class="banner__edges">  <path class="banner__edge" style="--c:N" .../> one per glyph </g>
//     <g class="banner__fill">   <rect style="--c:N" .../> ... </g>
//   </svg>
// Every fill rect covers one vertical run of cells inside one column; --c is that column's index
// counted from the start of its line, so CSS can reveal the name column by column. Each edge path
// carries the index of its glyph's last column, so a glyph's outline appears together with its last column.
// The edge is the outline of the glyph shape shifted down and right, drawn behind the fill: the 3D look.
// Colours default to currentColor; the stroke is 1.25px and does not scale with the banner.

// ---------------------------------------------------------------- geometry

const CW = 10; // cell width in viewBox units
const CH = 13; // cell height: cells are a little taller than wide, which makes the letters tall and chunky
const DEPTH = 6; // the edge outline sits DEPTH units right of and below the fill
const TRACK = 1; // empty columns between glyphs
const SPACE = 3; // width of a space, in columns
const LEADING = 2; // empty rows between stacked lines, measured from ink to ink
const PAD = 2; // extra room at the right and bottom so the edge stroke is never clipped

// ---------------------------------------------------------------- font
// Rows top to bottom, '#' filled, '.' empty. Row 0 is the cap line and the cap height is 8 rows.
// "n|" in front lifts the glyph n rows above the cap line (accents); rows after the 8th hang below the baseline.
// Horizontal bars are two rows thick, side stems one column, centred stems and diagonals two columns.

const FONT = {
  A: '.####. ###### #....# #....# ###### ###### #....# #....#',
  B: '#####. ###### #....# #####. #####. #....# ###### #####.',
  C: '.##### ###### #..... #..... #..... #..... ###### .#####',
  D: '#####. ###### #....# #....# #....# #....# ###### #####.',
  E: '###### ###### #..... #####. #####. #..... ###### ######',
  F: '###### ###### #..... #####. #####. #..... #..... #.....',
  G: '.##### ###### #..... #..### #..### #....# ###### .#####',
  H: '#....# #....# #....# ###### ###### #....# #....# #....#',
  I: '###### ###### ..##.. ..##.. ..##.. ..##.. ###### ######',
  J: '.....# .....# .....# .....# .....# #....# ###### .####.',
  K: '#....# #...## #..##. ####.. ####.. #..##. #...## #....#',
  L: '#..... #..... #..... #..... #..... #..... ###### ######',
  M: '#.....# ##...## ###.### #.###.# #..#..# #.....# #.....# #.....#',
  N: '#....# ##...# ###..# #.##.# #..### #...## #....# #....#',
  O: '.####. ###### #....# #....# #....# #....# ###### .####.',
  P: '#####. ###### #....# ###### #####. #..... #..... #.....',
  Q: '.####. ###### #....# #....# #..#.# #...## ###### .##### .....#',
  R: '#####. ###### #....# ###### #####. #..##. #...## #....#',
  S: '.##### ###### #..... #####. .##### .....# ###### #####.',
  T: '###### ###### ..##.. ..##.. ..##.. ..##.. ..##.. ..##..',
  U: '#....# #....# #....# #....# #....# #....# ###### .####.',
  V: '#....# #....# #....# #....# ##..## .####. ..##.. ..##..',
  W: '#.....# #.....# #.....# #..#..# #.###.# ###.### ##...## #.....#',
  X: '#....# ##..## .####. ..##.. ..##.. .####. ##..## #....#',
  Y: '#....# #....# ##..## .####. ..##.. ..##.. ..##.. ..##..',
  Z: '###### ###### ....## ...##. ..##.. .##... ###### ######',

  0: '.####. ###### #...## #..#.# #.#..# ##...# ###### .####.',
  1: '..##.. ####.. ..##.. ..##.. ..##.. ..##.. ###### ######',
  2: '#####. ###### .....# .##### #####. #..... ###### ######',
  3: '#####. ###### .....# ..###. ..#### .....# ###### #####.',
  4: '#...#. #...#. #...#. ###### ###### ....#. ....#. ....#.',
  5: '###### ###### #..... #####. ###### .....# ###### #####.',
  6: '.##### ###### #..... #####. ###### #....# ###### .####.',
  7: '###### ###### .....# ....## ...##. ..##.. ..##.. ..##..',
  8: '.####. ###### #....# .####. ###### #....# ###### .####.',
  9: '.####. ###### #....# ###### .##### .....# ###### #####.',

  '-': '.... .... .... #### #### .... .... ....',
  '.': '.. .. .. .. .. .. ## ##',
  ',': '.. .. .. .. .. .. ## ## #.',
  '!': '## ## ## ## ## .. ## ##',
  '?': '#####. ###### ....## ..###. ..##.. ...... ..##.. ..##..',
  ':': '.. ## ## .. .. ## ## ..',
  "'": '## ## #. .. .. .. .. ..',
  '/': '....## ...##. ...##. ..##.. ..##.. .##... .##... ##....',
  '+': '...... ..##.. ..##.. ###### ###### ..##.. ..##.. ......',
  _: '...... ...... ...... ...... ...... ...... ###### ######',
  '>': '..... ##... .##.. ..##. ...## ..##. .##.. ##...',
  '<': '..... ...## ..##. .##.. ##... .##.. ..##. ...##',

  Б: '###### ###### #..... #####. ###### #....# ###### #####.',
  Г: '###### ###### #..... #..... #..... #..... #..... #.....',
  Д: '..#### .##### .#...# .#...# .#...# ##...# ###### ###### #....#',
  Ё: '2|.#..#. ...... ###### ###### #..... #####. #####. #..... ###### ######',
  Ж: '#...#...# ##..#..## .##.#.##. ..#####.. ..#####.. .##.#.##. ##..#..## #...#...#',
  И: '#....# #....# #...## #..### #.##.# ###..# ##...# #....#',
  Й: '2|.#..#. ..##.. #....# #....# #...## #..### #.##.# ###..# ##...# #....#',
  Л: '..#### .##### .#...# .#...# .#...# .#...# ##...# #....#',
  П: '###### ###### #....# #....# #....# #....# #....# #....#',
  У: '#....# #....# #....# ###### .##### .....# ###### #####.',
  Ф: '...##... .######. ######## #..##..# #..##..# ######## .######. ...##...',
  Ц: '#....# #....# #....# #....# #....# #....# ###### ###### .....#',
  Ч: '#....# #....# #....# ###### .##### .....# .....# .....#',
  Ш: '#..#..# #..#..# #..#..# #..#..# #..#..# #..#..# ####### #######',
  Щ: '#..#..# #..#..# #..#..# #..#..# #..#..# #..#..# ####### ####### ......#',
  Ъ: '##.... ##.... .#.... .####. .##### .#...# .##### .####.',
  Ы: '#.....# #.....# #.....# ####..# #####.# #...#.# #####.# ####..#',
  Ь: '#..... #..... #..... #####. ###### #....# ###### #####.',
  Э: '#####. ###### .....# ..#### ..#### .....# ###### #####.',
  Ю: '#...###. #..##### #..#...# ####...# ####...# #..#...# #..##### #...###.',
  Я: '.##### ###### #....# ###### .##### .##..# ##...# #....#',

  Ә: '.####. ###### .....# ###### ###### #....# ###### .####.',
  Ғ: '.##### .##### .#.... ###... ###... .#.... .#.... .#....',
  Қ: '#....# #...## #..##. ####.. ####.. #..##. #...## #....# .....#',
  Ң: '#....# #....# #....# ###### ###### #....# #....# #....# .....#',
  Ө: '.####. ###### #....# ###### ###### #....# ###### .####.',
  Ұ: '#....# #....# ##..## .####. ..##.. .####. ..##.. ..##..',
  Һ: '#..... #..... #..... #####. ###### #....# #....# #....#',
};

// Cyrillic letters drawn exactly like a Latin letter or a digit.
const SAME = {
  А: 'A', В: 'B', Е: 'E', З: '3', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X', І: 'I', Ү: 'Y',
};

function parseGlyph(src) {
  let lift = 0;
  let body = src;
  const bar = src.indexOf('|');
  if (bar > 0) {
    lift = Number(src.slice(0, bar));
    body = src.slice(bar + 1);
  }
  const rows = body.trim().split(/\s+/);
  const w = rows[0].length;
  const cells = [];
  rows.forEach((row, r) => {
    for (let c = 0; c < w; c++) if (row[c] === '#') cells.push([c, r - lift]);
  });
  return { w, cells, loops: trace(cells) };
}

const glyphCache = new Map();
function glyph(ch) {
  if (glyphCache.has(ch)) return glyphCache.get(ch);
  const src = FONT[ch] ?? FONT[SAME[ch]] ?? null;
  const g = src ? parseGlyph(src) : null;
  glyphCache.set(ch, g);
  return g;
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

// ---------------------------------------------------------------- banner

function layoutLine(text) {
  const glyphs = [];
  let x = 0;
  let top = 0;
  let bottom = 7;
  for (const ch of text) {
    const g = ch === ' ' ? null : glyph(ch) ?? glyph('?');
    if (!g) { x += SPACE + TRACK; continue; }
    glyphs.push({ x, g });
    for (const [, r] of g.cells) {
      if (r < top) top = r;
      if (r > bottom) bottom = r;
    }
    x += g.w + TRACK;
  }
  return { glyphs, cols: Math.max(0, x - TRACK), top, bottom };
}

const escapeAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function bannerSVG(lines) {
  const texts = (Array.isArray(lines) ? lines : [lines])
    .map((s) => String(s ?? '').normalize('NFC').toUpperCase().replace(/\s+/g, ' ').trim());
  const edges = [];
  const fill = [];
  let y = 0; // viewBox units: top of the current line's ink
  let cols = 0;
  texts.forEach((text) => {
    const line = layoutLine(text);
    const y0 = y - line.top * CH; // viewBox y of the cap line
    cols = Math.max(cols, line.cols);

    for (const { x, g } of line.glyphs) {
      const d = pathData(g.loops, (c) => (x + c) * CW + DEPTH, (r) => y0 + r * CH + DEPTH);
      edges.push(`<path class="banner__edge" vector-effect="non-scaling-stroke" style="--c:${x + g.w - 1}" d="${d}"/>`);
    }

    const byCol = new Map();
    for (const { x, g } of line.glyphs) {
      for (const [c, r] of g.cells) {
        const k = x + c;
        if (!byCol.has(k)) byCol.set(k, []);
        byCol.get(k).push(r);
      }
    }
    for (const col of [...byCol.keys()].sort((a, b) => a - b)) {
      const rows = byCol.get(col).sort((a, b) => a - b);
      let start = rows[0];
      for (let i = 1; i <= rows.length; i++) {
        if (rows[i] === rows[i - 1] + 1) continue;
        fill.push(`<rect x="${col * CW}" y="${y0 + start * CH}" width="${CW}" height="${(rows[i - 1] - start + 1) * CH}" style="--c:${col}"/>`);
        start = rows[i];
      }
    }

    y = y0 + (line.bottom + 1) * CH + LEADING * CH;
  });
  const width = cols * CW + DEPTH + PAD;
  const height = Math.max(CH * 8, y - LEADING * CH) + DEPTH + PAD;
  const label = escapeAttr(texts.join(' '));
  return `<svg class="banner__svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMinYMid meet" role="img" aria-label="${label}" style="--cols:${cols}">`
    + `<g class="banner__edges" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linejoin="miter">${edges.join('')}</g>`
    + `<g class="banner__fill" fill="currentColor" shape-rendering="crispEdges">${fill.join('')}</g>`
    + '</svg>';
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
