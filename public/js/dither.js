/* Dithered pictures in little windows, for the terminal log.
 *
 *   import { artWindow, ART_CSS } from './dither.js';
 *   log.append(artWindow('astana', { title: 'astana.bmp' }));
 *
 * Every picture is rendered procedurally as an 88×88 grey-level image of shaded 3D forms (a tiny
 * orthographic ray caster for boxes, cylinders and ellipsoids; analytic spheres for the globe and
 * the ball), then turned into pixels with ordered 8×8 Bayer dithering in the accent colour on
 * black and scaled up with image-rendering: pixelated. Animated pictures redraw at about 12 fps,
 * only while the canvas is on screen and the tab is visible; with reduced motion they draw one
 * still frame.
 */

const N = 88;
const NN = N * N;
const FRAME_MS = 1000 / 12;
const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const fract = (v) => v - Math.floor(v);

export const ART_NAMES = ['astana', 'hardhat', 'tower', 'gpu', 'ledger', 'ball', 'cap', 'mail'];

/* The window frame. The page pastes this into its stylesheet; --art-c is set per window. */
export const ART_CSS = `
.art{--art-c:#e4643c;box-sizing:border-box;flex:none;width:208px;margin:0;border:1.5px solid var(--art-c);background:#000;color:#1c1a19}
.art__bar{display:flex;align-items:center;gap:4px;height:22px;padding:0 6px 1px 7px;background:var(--art-c);color:#1c1a19;font:600 11px/1 "Martian Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:0;user-select:none}
.art__bar span{flex:1;min-width:0;margin-right:2px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.art__bar i{flex:none;box-sizing:border-box;width:9px;height:9px;border:1.5px solid currentColor}
.art--sm{width:132px}
.art--sm .art__bar{padding:0 5px 1px 6px}
.art--sm .art__bar span{margin-right:0;letter-spacing:-.3px}
.art canvas{display:block;width:100%;height:auto;aspect-ratio:1;background:#000;image-rendering:crisp-edges;image-rendering:pixelated}
`.trim();

/* ------------------------------------------------------------------ buffers, dithering */

const G = new Float32Array(NN); // grey level: 0 black … 1 full accent
const ID = new Int16Array(NN); // surface under each pixel (-1 = background), for outlines
const Z = new Float32Array(NN); // ray distance under each pixel
const MK = new Uint8Array(NN); // scratch marks
const BITS = new Uint8Array(NN);

// 8×8 Bayer matrix, as thresholds (i + 0.5) / 64
const BAYER = (() => {
  let m = [[0]];
  for (let s = 1; s < 8; s <<= 1) {
    const q = [[0, 2], [3, 1]];
    const next = [];
    for (let y = 0; y < 2 * s; y++) {
      next.push([]);
      for (let x = 0; x < 2 * s; x++) next[y].push(4 * m[y % s][x % s] + q[(y / s) | 0][(x / s) | 0]);
    }
    m = next;
  }
  const t = new Float32Array(64);
  for (let i = 0; i < 64; i++) t[i] = (m[i >> 3][i & 7] + 0.5) / 64;
  return t;
})();

function dither() {
  for (let y = 0; y < N; y++) {
    const row = (y & 7) << 3;
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      BITS[i] = G[i] > BAYER[row | (x & 7)] ? 1 : 0;
    }
  }
  return BITS;
}

function set(x, y, v) {
  if (x >= 0 && y >= 0 && x < N && y < N) G[y * N + x] = v;
}

// one-pixel line (Bresenham)
function line(x0, y0, x1, y1, v) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy;
  for (;;) {
    set(x0, y0, v);
    if (x0 === x1 && y0 === y1) return;
    const e2 = 2 * e;
    if (e2 >= dy) { e += dy; x0 += sx; }
    if (e2 <= dx) { e += dx; y0 += sy; }
  }
}

/* ------------------------------------------------------------------ tiny ray caster */

const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
// key light in camera space: upper left, a little in front
const LIGHT = norm(-0.55, 0.62, 0.56);
const HALF = norm(LIGHT[0], LIGHT[1], LIGHT[2] + 1);

// Orthographic camera: world → camera = Rz(roll)·Rx(pitch)·Ry(yaw); y up, z toward the viewer.
function camera(yaw, pitch, scale, cx = 44, cy = 44, roll = 0) {
  const a = yaw * DEG, b = pitch * DEG, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  let r0 = [ca, 0, sa], r1 = [sb * sa, cb, -sb * ca];
  const r2 = [-cb * sa, sb, cb * ca];
  if (roll) {
    const cr = Math.cos(roll * DEG), sr = Math.sin(roll * DEG);
    [r0, r1] = [r0.map((v, k) => cr * v - sr * r1[k]), r0.map((v, k) => sr * v + cr * r1[k])];
  }
  return { r0, r1, r2, s: scale, cx, cy };
}

// world point → [screen x, screen y]
function proj(c, x, y, z) {
  return [
    c.cx + c.s * (c.r0[0] * x + c.r0[1] * y + c.r0[2] * z),
    c.cy - c.s * (c.r1[0] * x + c.r1[1] * y + c.r1[2] * z),
  ];
}

function line3(c, a, b, v) {
  const p = proj(c, a[0], a[1], a[2]), q = proj(c, b[0], b[1], b[2]);
  line(p[0] - 0.5, p[1] - 0.5, q[0] - 0.5, q[1] - 0.5, v);
}

// Lambert + Blinn-Phong for a world-space normal
function lit(c, nx, ny, nz, amb, dif, spec = 0, shin = 24) {
  const x = c.r0[0] * nx + c.r0[1] * ny + c.r0[2] * nz;
  const y = c.r1[0] * nx + c.r1[1] * ny + c.r1[2] * nz;
  const z = c.r2[0] * nx + c.r2[1] * ny + c.r2[2] * nz;
  const d = x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2];
  let v = amb + dif * (d > 0 ? d : 0);
  if (spec) {
    const h = x * HALF[0] + y * HALF[1] + z * HALF[2];
    if (h > 0) v += spec * h ** shin;
  }
  return v;
}

// hit record: t, x, y, z, nx, ny, nz, face
const H = new Float64Array(8);
const HB = new Float64Array(8);
function hit(t, x, y, z, nx, ny, nz, f) {
  H[0] = t; H[1] = x; H[2] = y; H[3] = z; H[4] = nx; H[5] = ny; H[6] = nz; H[7] = f;
  return true;
}

// Ellipsoid, optionally cut below ymin (then the inside shows as face 1).
function ellipsoid(cx, cy, cz, rx, ry, rz, shade, ymin = -Infinity) {
  return {
    shade,
    hit(O, D, tmax) {
      const ox = (O[0] - cx) / rx, oy = (O[1] - cy) / ry, oz = (O[2] - cz) / rz;
      const dx = D[0] / rx, dy = D[1] / ry, dz = D[2] / rz;
      const a = dx * dx + dy * dy + dz * dz, b = ox * dx + oy * dy + oz * dz, k = ox * ox + oy * oy + oz * oz - 1;
      const disc = b * b - a * k;
      if (disc < 0) return false;
      const s = Math.sqrt(disc);
      let t = (-b - s) / a, f = 0;
      if (O[1] + t * D[1] < ymin) {
        t = (-b + s) / a; f = 1;
        if (O[1] + t * D[1] < ymin) return false;
      }
      if (t <= 0 || t >= tmax) return false;
      const x = O[0] + t * D[0], y = O[1] + t * D[1], z = O[2] + t * D[2];
      const n = norm((x - cx) / (rx * rx), (y - cy) / (ry * ry), (z - cz) / (rz * rz));
      const g = f ? -1 : 1;
      return hit(t, x, y, z, n[0] * g, n[1] * g, n[2] * g, f);
    },
  };
}

// Axis-aligned box. Faces: 0 −x, 1 +x, 2 −y, 3 +y, 4 −z, 5 +z. clip(x, y, z) → true cuts a hole.
function box(x0, y0, z0, x1, y1, z1, shade, clip) {
  const lo = [x0, y0, z0], hi = [x1, y1, z1];
  return {
    shade,
    hit(O, D, tmax) {
      let tn = -Infinity, tf = Infinity, ax = 0, sg = -1;
      for (let k = 0; k < 3; k++) {
        if (Math.abs(D[k]) < 1e-12) {
          if (O[k] < lo[k] || O[k] > hi[k]) return false;
          continue;
        }
        let ta = (lo[k] - O[k]) / D[k], tb = (hi[k] - O[k]) / D[k], s = -1;
        if (ta > tb) { const q = ta; ta = tb; tb = q; s = 1; }
        if (ta > tn) { tn = ta; ax = k; sg = s; }
        if (tb < tf) tf = tb;
      }
      if (tn > tf || tn <= 0 || tn >= tmax) return false;
      const x = O[0] + tn * D[0], y = O[1] + tn * D[1], z = O[2] + tn * D[2];
      if (clip && clip(x, y, z)) return false;
      return hit(tn, x, y, z, ax === 0 ? sg : 0, ax === 1 ? sg : 0, ax === 2 ? sg : 0, ax * 2 + (sg > 0 ? 1 : 0));
    },
  };
}

// Upright elliptic cylinder with caps. Faces: 0 side, 1 top, 2 bottom.
function cylinder(cx, cz, rx, rz, y0, y1, shade) {
  return {
    shade,
    hit(O, D, tmax) {
      let bt = tmax, f = -1;
      const ox = (O[0] - cx) / rx, oz = (O[2] - cz) / rz, dx = D[0] / rx, dz = D[2] / rz;
      const a = dx * dx + dz * dz;
      if (a > 1e-12) {
        const b = ox * dx + oz * dz, k = ox * ox + oz * oz - 1, disc = b * b - a * k;
        if (disc >= 0) {
          const t = (-b - Math.sqrt(disc)) / a, y = O[1] + t * D[1];
          if (t > 0 && t < bt && y >= y0 && y <= y1) { bt = t; f = 0; }
        }
      }
      if (Math.abs(D[1]) > 1e-12) {
        for (let c = 1; c <= 2; c++) {
          const t = ((c === 1 ? y1 : y0) - O[1]) / D[1];
          if (t > 0 && t < bt) {
            const u = (O[0] + t * D[0] - cx) / rx, w = (O[2] + t * D[2] - cz) / rz;
            if (u * u + w * w <= 1) { bt = t; f = c; }
          }
        }
      }
      if (f < 0) return false;
      const x = O[0] + bt * D[0], y = O[1] + bt * D[1], z = O[2] + bt * D[2];
      if (f === 0) {
        const n = norm((x - cx) / (rx * rx), 0, (z - cz) / (rz * rz));
        return hit(bt, x, y, z, n[0], 0, n[2], 0);
      }
      return hit(bt, x, y, z, 0, f === 1 ? 1 : -1, 0, f);
    },
  };
}

// Cast one ray per pixel; writes G (only where something is hit), ID and Z.
function cast(c, prims) {
  const O = [0, 0, 0], D = [-c.r2[0], -c.r2[1], -c.r2[2]];
  for (let py = 0; py < N; py++) {
    const ay = (c.cy - py - 0.5) / c.s;
    for (let px = 0; px < N; px++) {
      const ax = (px + 0.5 - c.cx) / c.s, i = py * N + px;
      O[0] = ax * c.r0[0] + ay * c.r1[0] + 40 * c.r2[0];
      O[1] = ax * c.r0[1] + ay * c.r1[1] + 40 * c.r2[1];
      O[2] = ax * c.r0[2] + ay * c.r1[2] + 40 * c.r2[2];
      let tmax = Infinity, best = -1;
      for (let k = 0; k < prims.length; k++) {
        if (prims[k].hit(O, D, tmax)) { tmax = H[0]; best = k; HB.set(H); }
      }
      if (best < 0) { ID[i] = -1; Z[i] = Infinity; continue; }
      ID[i] = best * 8 + HB[7];
      Z[i] = tmax;
      G[i] = prims[best].shade(HB, c);
    }
  }
}

// Ink lines: `sil` on pixels at the edge of a form (next to background), `inner` where two
// surfaces meet (drawn on the nearer one). 'auto' picks black on light tones, accent on dark.
function outline(sil = 1, inner = 'auto') {
  MK.fill(0);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x, a = ID[i];
      if (a < 0) continue;
      if (x === 0 || y === 0 || x === N - 1 || y === N - 1 || ID[i - 1] < 0 || ID[i + 1] < 0 || ID[i - N] < 0 || ID[i + N] < 0) {
        MK[i] = 1;
        continue;
      }
      for (const j of [i + 1, i + N]) {
        if (ID[j] !== a) {
          const k = Z[i] <= Z[j] ? i : j;
          if (!MK[k]) MK[k] = 2;
        }
      }
    }
  }
  for (let i = 0; i < NN; i++) {
    if (MK[i] === 1 && sil !== null) G[i] = sil;
    else if (MK[i] === 2 && inner !== null) G[i] = inner === 'auto' ? (G[i] > 0.42 ? 0 : 1) : inner;
  }
}

/* ------------------------------------------------------------------ astana: the globe */

// Hand-made land mask, 5° cells: row 0 is 90–85° N, column 0 is 180–175° W. '#' = land.
const LAND = [
  '........................................................................',
  '...................############.........................................',
  '...............######.##########......###...............#...............',
  '...........##########....#######..............##..#############.........',
  '#..#################.##..#####..#......###########.#####################',
  '...###############........##.........##.###############################.',
  '....##..#########....###...........#..#..#######################...##...',
  '..........#########.#####.........##.############################..#....',
  '...........############.#..........##############################.......',
  '...........###########............###.#.##..##.###############..#.......',
  '...........##########.............##....######.###############.#........',
  '............########..............#####.#..#################..#.........',
  '.............####..#.............#############.#############............',
  '...............##.###............##########.####..#########.#...........',
  '................###..#...........###########.##....##..##...#...........',
  '..................#..............############......#....##..#...........',
  '...................#####.........#############......#...#...#...........',
  '....................######............#######..........##.##............',
  '....................########..........######............#.#.#.##........',
  '....................#########.........######.............##....###......',
  '....................#########..........#####..................#.#.......',
  '......................######..........######.#..............#####.......',
  '......................######...........####..#.............#######......',
  '......................####.............####................########.....',
  '......................####..............##.................##..####.....',
  '.....................####.......................................##.....#',
  '.....................##..........................................#....#.',
  '.....................##.................................................',
  '.....................#..................................................',
  '........................................................................',
  '.......................##...............................................',
  '......................##.....................####....##############.....',
  '.....................###..........#####################################.',
  '....#################################################################...',
  '########################################################################',
  '########################################################################',
];
const MASK = new Uint8Array(72 * 36);
LAND.forEach((row, r) => { for (let c = 0; c < 72; c++) MASK[r * 72 + c] = row.charCodeAt(c) === 35 ? 1 : 0; });

// bilinear between cell centres, so coastlines come out rounded rather than stepped
function landAt(lat, lon) {
  const fx = (lon + 180) / 5 - 0.5, fy = (90 - lat) / 5 - 0.5;
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const ya = Math.max(0, Math.min(35, y0)) * 72, yb = Math.max(0, Math.min(35, y0 + 1)) * 72;
  const xa = (x0 + 72) % 72, xb = (x0 + 73) % 72;
  return (MASK[ya + xa] * (1 - tx) + MASK[ya + xb] * tx) * (1 - ty) + (MASK[yb + xa] * (1 - tx) + MASK[yb + xb] * tx) * ty;
}

const ASTANA = [51.17, 71.43];
const GLOBE = { R: 38.5, cx: 44, cy: 44, tilt: 24 * DEG, turn: 12 /* degrees a second */ };
const IN = new Uint8Array(NN); // 0 outside, 1 disc, 2 limb
const LND = new Uint8Array(NN);
const DIF = new Float32Array(NN);
const LAT = new Float32Array(NN);
const LON = new Float32Array(NN);
const GL_L = norm(-0.42, 0.5, 0.76); // the globe is lit more from the front, so most of it reads
const GL_H = norm(GL_L[0], GL_L[1], GL_L[2] + 1);
const STARS = [[6, 8, 0.4], [13, 3, 2.1], [80, 6, 3.3], [84, 16, 1.2], [4, 81, 4.6], [81, 80, 5.7], [74, 86, 2.8]];

function drawGlobe(t, still) {
  const { R, cx, cy } = GLOBE, ct = Math.cos(GLOBE.tilt), st = Math.sin(GLOBE.tilt);
  const lc = ASTANA[1] - t * GLOBE.turn; // centre meridian moves west: the Earth turns eastward
  const limb = (1 - 1.5 / R) ** 2;
  G.fill(0);
  for (let py = 0; py < N; py++) {
    for (let px = 0; px < N; px++) {
      const i = py * N + px, dx = (px + 0.5 - cx) / R, dy = (cy - py - 0.5) / R, d2 = dx * dx + dy * dy;
      if (d2 >= 1) { IN[i] = 0; continue; }
      const nz = Math.sqrt(1 - d2), wy = dy * ct + nz * st, wz = nz * ct - dy * st;
      const lat = Math.asin(clamp(wy, -1, 1)) / DEG;
      let lon = lc + Math.atan2(dx, wz) / DEG;
      lon = ((((lon + 180) % 360) + 360) % 360) - 180;
      LAT[i] = lat; LON[i] = lon;
      const land = landAt(lat, lon) > 0.5 ? 1 : 0;
      const dif = clamp(dx * GL_L[0] + dy * GL_L[1] + nz * GL_L[2]);
      const h = dx * GL_H[0] + dy * GL_H[1] + nz * GL_H[2];
      LND[i] = land; DIF[i] = dif; IN[i] = d2 > limb ? 2 : 1;
      G[i] = land ? 0.6 + 0.5 * dif : h > 0 ? 0.95 * h ** 60 : 0;
    }
  }
  // bright coastlines and a dotted 30° graticule over the sea, from neighbour comparisons so
  // every line stays one pixel wide
  for (let py = 1; py < N - 1; py++) {
    for (let px = 1; px < N - 1; px++) {
      const i = py * N + px;
      if (IN[i] !== 1) continue;
      if (LND[i]) {
        if ((IN[i - 1] && !LND[i - 1]) || (IN[i + 1] && !LND[i + 1]) || (IN[i - N] && !LND[i - N]) || (IN[i + N] && !LND[i + N])) G[i] = 1;
        continue;
      }
      const nz2 = 1 - (((px + 0.5 - cx) / R) ** 2 + ((cy - py - 0.5) / R) ** 2);
      if (nz2 < 0.06) continue;
      let grid = false;
      for (const j of [i + 1, i + N]) {
        if (IN[j] !== 1) continue;
        if (Math.floor(LAT[i] / 30) !== Math.floor(LAT[j] / 30)) grid = true;
        else if (Math.abs(LAT[i]) < 75 && Math.floor(LON[i] / 30) !== Math.floor(LON[j] / 30)) grid = true;
      }
      if (grid) G[i] = Math.max(G[i], DIF[i] > 0.15 ? 0.5 : 0.26);
    }
  }
  for (let i = 0; i < NN; i++) if (IN[i] === 2) G[i] = 1;
  // Astana: a blinking dot with a dark keep-out square, so it never melts into land or grid
  const pa = ASTANA[0] * DEG, la = (ASTANA[1] - lc) * DEG;
  const wx = Math.cos(pa) * Math.sin(la), wy = Math.sin(pa), wz = Math.cos(pa) * Math.cos(la);
  const vx = wx, vy = wy * ct - wz * st, vz = wy * st + wz * ct;
  if (vz > 0.18) {
    const sx = Math.floor(cx + vx * R), sy = Math.floor(cy - vy * R);
    const on = still || fract(t / 1.25) < 0.7;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (IN[(sy + y) * N + sx + x] === 1) set(sx + x, sy + y, 0);
    if (on) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) set(sx + x, sy + y, 1);
  }
  for (const [x, y, ph] of STARS) if (still || Math.sin(t * 1.7 + ph * 3) > -0.4) set(x, y, 1);
}

/* ------------------------------------------------------------------ hardhat */

function drawHat() {
  G.fill(0);
  const c = camera(-24, 21, 27, 44, 56);
  const shell = (h, c) => {
    if (h[7] === 1) return 0.05;
    const v = 0.2 + 0.9 * lit(c, h[4], h[5], h[6], 0, 1, 0.9, 30);
    // two shallow side ribs, parallel to the ridge: dark grooves in the light, glints in the shade
    if (Math.abs(Math.abs(h[1]) - 0.5) < 0.035 && h[2] > 0.18) return v > 0.5 ? v * 0.3 : v + 0.3;
    return v;
  };
  const dome = ellipsoid(0, 0, 0, 1, 1.08, 1.18, shell, 0);
  const ridge = ellipsoid(0, 0, 0, 0.16, 1.16, 1.26, shell, 0);
  const brim = cylinder(0, 0.27, 1.2, 1.56, -0.08, 0, (h, c) => (h[7] === 0 ? 0.22 : 0.22 + 0.9 * lit(c, h[4], h[5], h[6], 0, 1, 0.4, 16)));
  cast(c, [dome, ridge, brim]);
  outline(1, 0);
}

/* ------------------------------------------------------------------ tower: a stepped office tower */

const plain = (h, c) => 0.08 + 0.92 * lit(c, h[4], h[5], h[6], 0, 1);

// black glass strips between piers, a spandrel band every few floors; the piers carry the light
function facade(h, c) {
  const f = h[7], base = plain(h, c);
  if (f === 2 || f === 3) return base;
  const u = f < 2 ? h[3] : h[1];
  const col = fract((u + 0.78) / 0.26), fl = fract((h[2] - 0.32) / 0.62);
  return col > 0.5 && fl > 0.12 ? 0.02 : clamp(base * 1.3);
}

function drawTower(t) {
  G.fill(0);
  const c = camera(35 + t * 15, 13, 17.5, 44, 78);
  cast(c, [
    box(-0.98, 0, -0.98, 0.98, 0.32, 0.98, (h, c) => (h[7] === 3 ? 0.3 * plain(h, c) : clamp(plain(h, c) * 1.3))),
    box(-0.78, 0.32, -0.78, 0.78, 2.4, 0.78, facade),
    box(-0.6, 2.4, -0.6, 0.6, 3.0, 0.6, facade),
    box(-0.42, 3.0, -0.42, 0.42, 3.45, 0.42, facade),
    box(-0.2, 3.45, -0.2, 0.2, 3.66, 0.2, plain),
    cylinder(0, 0, 0.045, 0.045, 3.66, 4.3, () => 1),
  ]);
  outline(1, 'auto');
  const [bx, by] = proj(c, 0, 4.36, 0);
  if (fract(t / 1.6) < 0.55) set(Math.floor(bx), Math.floor(by), 1);
}

/* ------------------------------------------------------------------ gpu: a graphics card */

function ring3(c, cx, cy, z, r, v) {
  let prev = null;
  for (let k = 0; k <= 48; k++) {
    const a = (k / 48) * TAU, p = proj(c, cx + r * Math.cos(a), cy + r * Math.sin(a), z);
    if (prev) line(prev[0] - 0.5, prev[1] - 0.5, p[0] - 0.5, p[1] - 0.5, v);
    prev = p;
  }
}

function drawGpu(t) {
  G.fill(0);
  const c = camera(20, 22, 24, 45.5, 45);
  const spin = t * 1.5, FR = 0.5, FX = [-0.78, 0.78], FZ = 0.36;
  const shroud = box(-1.6, -0.58, -0.1, 1.6, 0.58, FZ, (h, c) => {
    const f = h[7], base = plain(h, c);
    if (f === 3) return fract((h[1] + 1.6) / 0.1) < 0.5 ? 0.25 + 0.75 * base : 0.03; // heatsink fins
    if (f !== 5) return base * 0.5;
    for (const fx of FX) {
      const dx = h[1] - fx, dy = h[2], r = Math.hypot(dx, dy) / FR;
      if (r >= 1.1) continue;
      if (r > 1) return 0;
      if (r < 0.34) return r > 0.27 ? 0 : 0.95;
      const a = Math.atan2(dy, dx) - spin + 1.2 * r;
      return fract((a * 7) / TAU) < 0.56 ? 0.45 + 0.55 * base : 0;
    }
    return 0.18 + 0.4 * base; // shroud plastic
  });
  const pcb = box(-1.58, -0.74, -0.16, 1.52, 0.56, -0.1, (h, c) => 0.05 + 0.4 * plain(h, c));
  const fingers = box(-0.72, -0.88, -0.15, 0.52, -0.74, -0.11, (h, c) => (fract((h[1] + 0.72) / 0.1) < 0.55 ? 1 : 0.05));
  const bracket = box(-1.76, -0.92, -0.2, -1.68, 0.7, 0.4, (h, c) => {
    const v = plain(h, c);
    return h[7] === 0 && fract((h[2] + 0.92) / 0.16) < 0.45 && Math.abs(h[3] - 0.1) < 0.18 ? 0.04 : v;
  });
  cast(c, [shroud, pcb, fingers, bracket]);
  outline(1, 'auto');
  for (const fx of FX) ring3(c, fx, 0, FZ, 1.14 * FR, 1);
}

/* ------------------------------------------------------------------ ledger: a document with a chart */

const BARS = [0.38, 0.62, 0.5, 0.9];

function barGrowth(t, k) {
  const tc = t % 5.2;
  if (tc > 4.5) return clamp(1 - (tc - 4.5) / 0.35);
  const g = clamp((tc - k * 0.16) / 0.6);
  return 1 - (1 - g) ** 3;
}

function drawLedger(t) {
  G.fill(0);
  const c = camera(-24, 10, 33, 44, 45);
  const X0 = -0.78, X1 = 0.78, Y0 = -1.08, Y1 = 1.0, F = 0.34, ZF = 0.03;
  const bars = BARS.map((v, k) => ({ x: -0.44 + k * 0.27, w: 0.18, h: 0.86 * v * barGrowth(t, k) }));
  const BASE = -0.8;
  // bright paper, black ink
  const page = box(X0, Y0, 0, X1, Y1, ZF, (h, c) => {
    const base = plain(h, c);
    if (h[7] !== 5) return base * 0.5;
    const x = h[1], y = h[2];
    if (x > X1 - F && y > Y1 - F) return 0.3; // the folded corner, its back in shadow
    for (const b of bars) if (x >= b.x && x <= b.x + b.w && y >= BASE && y <= BASE + b.h) return 0;
    return 0.72 + 0.25 * base + 0.04 * (y - Y0);
  }, (x, y) => x + y > X1 + Y1 - F);
  const under = box(X0 + 0.16, Y0 + 0.12, -0.16, X1 + 0.16, Y1 + 0.12, -0.13, (h, c) => 0.05 + 0.4 * plain(h, c));
  cast(c, [page, under]);
  outline(1, 1);
  const z = ZF;
  // heading and three lines of text
  line3(c, [-0.6, 0.78, z], [0.14, 0.78, z], 0);
  line3(c, [-0.6, 0.74, z], [0.14, 0.74, z], 0);
  [[0.57, 0.52], [0.46, 0.34], [0.35, 0.1]].forEach(([y, x]) => line3(c, [-0.6, y, z], [x, y, z], 0));
  // axes
  line3(c, [-0.56, BASE, z], [-0.56, 0.18, z], 0);
  line3(c, [-0.56, BASE, z], [0.62, BASE, z], 0);
  // the dog-ear: fold line catching the light, flap edges in ink
  line3(c, [X1 - F, Y1 - F, z], [X1, Y1 - F, z], 0);
  line3(c, [X1 - F, Y1, z], [X1 - F, Y1 - F, z], 0);
  line3(c, [X1 - F, Y1, z], [X1, Y1 - F, z], 1);
}

/* ------------------------------------------------------------------ ball: a football */

// Truncated icosahedron: 12 pentagons on the icosahedron's vertices, 20 hexagons on its faces.
// A point on the sphere belongs to the face whose plane its ray from the centre crosses first.
const SOCCER = (() => {
  const p = (1 + Math.sqrt(5)) / 2;
  const V = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) V.push([0, a, b * p], [a, b * p, 0], [b * p, 0, a]);
  const d2 = (u, v) => (u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2 + (u[2] - v[2]) ** 2;
  const adj = (i, j) => Math.abs(d2(V[i], V[j]) - 4) < 1e-6;
  const T = []; // vertices of the truncated solid: thirds of every edge
  const F = [];
  for (let i = 0; i < 12; i++) {
    for (let j = i + 1; j < 12; j++) {
      if (!adj(i, j)) continue;
      for (const s of [1 / 3, 2 / 3]) T.push(V[i].map((v, k) => v + (V[j][k] - v) * s));
      for (let k = j + 1; k < 12; k++) if (adj(i, k) && adj(j, k)) F.push([0, 1, 2].map((q) => V[i][q] + V[j][q] + V[k][q]));
    }
  }
  const dirs = [...V, ...F].map((v) => norm(v[0], v[1], v[2]));
  const w = dirs.map((n) => 1 / Math.max(...T.map((v) => v[0] * n[0] + v[1] * n[1] + v[2] * n[2])));
  return { dirs, w };
})();
const FACE = new Int8Array(NN);

function rotation(ax, ay, az, a) {
  const [x, y, z] = norm(ax, ay, az), c = Math.cos(a), s = Math.sin(a), k = 1 - c;
  return [
    c + x * x * k, x * y * k - z * s, x * z * k + y * s,
    y * x * k + z * s, c + y * y * k, y * z * k - x * s,
    z * x * k - y * s, z * y * k + x * s, c + z * z * k,
  ];
}

function drawBall(t) {
  G.fill(0);
  const R = 32.5, cx = 44, cy = 41;
  // soft shadow on the ground, pushed away from the light
  for (let py = 70; py < N; py++) {
    for (let px = 0; px < N; px++) {
      const ex = (px + 0.5 - 49) / 27, ey = (py + 0.5 - 80) / 4.6, e = ex * ex + ey * ey;
      if (e < 1) G[py * N + px] = 0.3 * (1 - e);
    }
  }
  const m = rotation(0.35, 1, 0.25, 0.5 + t * 0.55);
  const { dirs, w } = SOCCER;
  const limb = (1 - 1.5 / R) ** 2;
  for (let py = 0; py < N; py++) {
    for (let px = 0; px < N; px++) {
      const i = py * N + px, dx = (px + 0.5 - cx) / R, dy = (cy - py - 0.5) / R, d2 = dx * dx + dy * dy;
      if (d2 >= 1) { FACE[i] = -1; continue; }
      const nz = Math.sqrt(1 - d2);
      const qx = m[0] * dx + m[1] * dy + m[2] * nz, qy = m[3] * dx + m[4] * dy + m[5] * nz, qz = m[6] * dx + m[7] * dy + m[8] * nz;
      let best = 0, bv = -Infinity;
      for (let k = 0; k < 32; k++) {
        const d = dirs[k], v = (qx * d[0] + qy * d[1] + qz * d[2]) * w[k];
        if (v > bv) { bv = v; best = k; }
      }
      FACE[i] = best;
      const dif = clamp(dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2]);
      const h = Math.max(0, dx * HALF[0] + dy * HALF[1] + nz * HALF[2]) ** 28;
      G[i] = d2 > limb ? 1 : best < 12 ? 0.02 + 0.08 * dif + 0.5 * h : 0.48 + 0.6 * dif + 0.3 * h;
    }
  }
  for (let py = 0; py < N - 1; py++) {
    for (let px = 0; px < N - 1; px++) {
      const i = py * N + px;
      if (FACE[i] < 0 || G[i] === 1) continue;
      if ((FACE[i + 1] >= 0 && FACE[i + 1] !== FACE[i]) || (FACE[i + N] >= 0 && FACE[i + N] !== FACE[i])) G[i] = 0;
    }
  }
}

/* ------------------------------------------------------------------ cap: a mortarboard */

function drawCap(t) {
  G.fill(0);
  const c = camera(40, 20, 26, 44, 38, -4);
  const S = 1.08, TOP = 0.075;
  // the board catches a sheen from the left corner
  const board = box(-S, 0, -S, S, TOP, S, (h, c) => (h[7] === 3 ? 1.02 - 0.24 * ((h[1] + h[3]) / S + 2) / 2 - 0.2 * Math.max(0, (h[1] - h[3]) / S - 0.6) : 0.3 * plain(h, c)));
  const skull = cylinder(0, 0, 0.64, 0.64, -0.78, 0, (h, c) => 0.12 + 0.9 * lit(c, h[4], h[5], h[6], 0, 1, 0.35, 12));
  const button = cylinder(0, 0, 0.08, 0.08, TOP, TOP + 0.05, () => 1);
  cast(c, [board, skull, button]);
  outline(1, 'auto');
  // the cord runs to the front-right edge and hangs down; the tassel sways a little
  const anchor = [0.45, TOP, S];
  line3(c, [0, TOP + 0.05, 0], anchor, 1);
  const [ax, ay] = proj(c, anchor[0], anchor[1], anchor[2]);
  const sway = Math.sin(t * 1.9) * 1.6;
  const kx = ax + sway, ky = ay + 17;
  for (const o of [-1, 1]) line(ax - 0.5 + o, ay, kx - 0.5 + o, ky, 0);
  line(ax - 0.5, ay, kx - 0.5, ky, 1);
  for (let y = 0; y <= 2; y++) for (let x = -1; x <= 1; x++) set(Math.round(kx - 0.5) + x, Math.round(ky) + y, 1);
  for (let k = -2; k <= 2; k++) line(kx - 0.5 + k * 0.4, ky + 3, kx - 0.5 + k * 1.1 + sway * 0.4, ky + 11, 1);
}

/* ------------------------------------------------------------------ mail: an envelope */

// line art: bright folds over sparse fills, a solid wax seal
function drawMail() {
  G.fill(0);
  const c = camera(-18, 9, 28, 44, 43);
  const W = 1.3, Hh = 0.82, TIP = -0.04, z = 0.05;
  const env = box(-W, -Hh, -z, W, Hh, z, (h, c) => {
    const base = plain(h, c);
    if (h[7] !== 5) return base * 0.4;
    const x = h[1], y = h[2], ax = Math.abs(x) / W, r = Math.hypot(x, y - TIP);
    if (r < 0.2) return 1; // wax seal
    if (r < 0.29) return 0; // a dark gap round it
    if (y > TIP + ax * (Hh - TIP)) return 0.5 * base + 0.1 * (y - TIP); // top flap, catching the light
    if (y < -Hh + (1 - ax) * (Hh + 0.12)) return 0.3 * base; // bottom flap
    return 0.16 * base; // side flaps
  });
  cast(c, [env]);
  outline(1, 1);
  // the flap's edges stop at the seal's dark gap
  const k = 1 - 0.31 / Math.hypot(W, Hh - TIP);
  line3(c, [-W, Hh, z], [-W * (1 - k), TIP + (Hh - TIP) * (1 - k), z], 1);
  line3(c, [W, Hh, z], [W * (1 - k), TIP + (Hh - TIP) * (1 - k), z], 1);
  line3(c, [-W, -Hh, z], [-0.3, 0.07, z], 1);
  line3(c, [W, -Hh, z], [0.3, 0.07, z], 1);
}

/* ------------------------------------------------------------------ scenes, windows, animation */

const SCENES = {
  astana: { anim: true, t0: 0, draw: drawGlobe },
  hardhat: { anim: false, t0: 0, draw: drawHat },
  tower: { anim: true, t0: 0, draw: drawTower },
  gpu: { anim: true, t0: 0, draw: drawGpu },
  ledger: { anim: true, t0: 2.6, draw: drawLedger },
  ball: { anim: true, t0: 0, draw: drawBall },
  cap: { anim: true, t0: 0, draw: drawCap },
  mail: { anim: false, t0: 0, draw: drawMail },
};

const STILL = new Map(); // name → dithered still frame
function frame(name, t, still) {
  const sc = SCENES[name];
  if (!sc) { BITS.fill(0); return BITS; }
  if (still || !sc.anim) {
    let b = STILL.get(name);
    if (!b) {
      sc.draw(sc.t0, true);
      b = dither().slice();
      STILL.set(name, b);
    }
    return b;
  }
  sc.draw(t, false);
  return dither();
}

let IMG = null;
function blit(ctx, bits, rgb) {
  IMG ||= new ImageData(N, N);
  const px = new Uint32Array(IMG.data.buffer);
  const on = ((255 << 24) | (rgb[2] << 16) | (rgb[1] << 8) | rgb[0]) >>> 0, off = 0xff000000;
  for (let i = 0; i < NN; i++) px[i] = bits[i] ? on : off;
  ctx.putImageData(IMG, 0, 0);
}

let probe = null;
function rgbOf(color) {
  let s0 = String(color).trim();
  // a custom property (var(--brick-hi)) is read from :root, so the pixels match the frame
  const v = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(s0);
  if (v) s0 = getComputedStyle(document.documentElement).getPropertyValue(v[1]).trim() || (v[2] || '').trim() || '#e4643c';
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s0);
  let hex = m && m[1];
  if (!hex) {
    probe ||= document.createElement('canvas').getContext('2d');
    probe.fillStyle = '#e4643c';
    probe.fillStyle = s0;
    const s = probe.fillStyle;
    if (s[0] === '#') hex = s.slice(1);
    else return (s.match(/[\d.]+/g) || [228, 100, 60]).slice(0, 3).map(Number);
  }
  if (hex.length === 3) hex = hex.replace(/./g, '$&$&');
  return [0, 2, 4].map((k) => parseInt(hex.slice(k, k + 2), 16));
}

/** Draw one frame of a picture into any 88×88 canvas (lab pages, previews).
 *  grey: true shows the grey-level image before dithering. */
export function paintArt(canvas, name, { t, color = '#e4643c', grey = false } = {}) {
  const ctx = canvas.getContext('2d');
  const rgb = rgbOf(color);
  if (!grey) return blit(ctx, frame(name, t ?? SCENES[name]?.t0 ?? 0, t === undefined), rgb);
  const sc = SCENES[name];
  if (!sc) return;
  sc.draw(t ?? sc.t0, t === undefined);
  IMG ||= new ImageData(N, N);
  for (let i = 0; i < NN; i++) {
    const v = clamp(G[i]);
    IMG.data.set([rgb[0] * v, rgb[1] * v, rgb[2] * v, 255], i * 4);
  }
  ctx.putImageData(IMG, 0, 0);
}

const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const byCanvas = new WeakMap();
const onScreen = new Set();
const watched = new Set();
let io = null;
let raf = 0;
let last = 0;

const moving = (a) => a.scene.anim && !(a.reduced ?? (motionQuery ? motionQuery.matches : false));

function paint(a) {
  blit(a.ctx, frame(a.name, a.t, !moving(a)), a.rgb);
}

function tick(now) {
  raf = 0;
  if (document.visibilityState !== 'visible') return;
  const live = [...onScreen].filter(moving);
  if (!live.length) return;
  if (now - last >= FRAME_MS - 4) {
    const dt = Math.min(now - last, 250) / 1000;
    last = now;
    for (const a of live) { a.t += dt; paint(a); }
  }
  raf = requestAnimationFrame(tick);
}

function kick() {
  if (raf || document.visibilityState !== 'visible') return;
  last = performance.now();
  raf = requestAnimationFrame(tick);
}

function watch(canvas) {
  if (!io) {
    if (typeof IntersectionObserver !== 'function') return;
    io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const a = byCanvas.get(e.target);
        if (!a) continue;
        if (e.target.isConnected) a.seen = true;
        if (e.isIntersecting) onScreen.add(a);
        else onScreen.delete(a);
      }
      // windows that were on the page and have been taken off it (a cleared log, say) are let go,
      // so the observer does not keep them alive; one not inserted yet keeps waiting
      for (const a of watched) {
        if (a.seen && !a.ctx.canvas.isConnected) {
          io.unobserve(a.ctx.canvas);
          watched.delete(a);
          onScreen.delete(a);
        }
      }
      kick();
    }, { rootMargin: '48px' });
    document.addEventListener('visibilitychange', kick);
    if (motionQuery && motionQuery.addEventListener) {
      motionQuery.addEventListener('change', () => { onScreen.forEach(paint); kick(); });
    }
  }
  watched.add(byCanvas.get(canvas));
  io.observe(canvas);
}

/**
 * A dithered picture in a little window:
 * <figure class="art"><figcaption class="art__bar"><span>{title}</span><i></i><i></i><i></i></figcaption><canvas></canvas></figure>
 * names: astana, hardhat, tower, gpu, ledger, ball, cap, mail.
 * `reduced` overrides prefers-reduced-motion (true = always still).
 */
export function artWindow(name, { title, small = false, color = '#e4643c', reduced } = {}) {
  const fig = document.createElement('figure');
  fig.className = small ? 'art art--sm' : 'art';
  fig.style.setProperty('--art-c', color);
  fig.setAttribute('aria-hidden', 'true');
  const bar = document.createElement('figcaption');
  bar.className = 'art__bar';
  const label = document.createElement('span');
  label.textContent = title ?? `${name}.bmp`;
  bar.append(label, document.createElement('i'), document.createElement('i'), document.createElement('i'));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  fig.append(bar, canvas);
  const scene = SCENES[name];
  if (!scene) {
    console.warn(`artWindow: unknown picture "${name}"`);
    return fig;
  }
  const a = { name, scene, ctx: canvas.getContext('2d'), rgb: rgbOf(color), reduced, t: scene.t0 };
  byCanvas.set(canvas, a);
  paint(a);
  if (scene.anim) watch(canvas);
  return fig;
}
