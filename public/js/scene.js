// The drawing: the CV as the elevation of a building that a tower crane assembles,
// one floor per section, as the visitor opens sections or asks questions. Plain SVG
// drawn at the container's real pixel size (no viewBox scaling), so hairlines stay
// hairlines and labels stay 10-12 px at every width. The floor buttons are HTML in
// index.html; this module only positions them over the floors.

const UP = ['summary', 'experience', 'skills', 'results', 'contact']; // above ground, bottom to top
export const FLOORS = ['education', ...UP];
const HM = { education: 1.8, summary: 3.3, experience: 4.2, skills: 3.3, results: 3.3, contact: 1.5 }; // storey heights, m
const BAYS = 4;
const BAY = 4; // bay width, m
const BW = BAYS * BAY; // building width, m
const PANEL_W = 3.6;
const PANEL_H = 0.32;
const HOOK = 1.5; // hook block and hook, m
const SLING = 1.1;

const f1 = (n) => Math.round(n * 10) / 10;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function geometry(W, H) {
  const narrow = W < 600;
  const labelsW = narrow ? 0 : 124;
  const padX = narrow ? 12 : 22;
  const padT = narrow ? 44 : 52;
  const padB = narrow ? 34 : 44;
  const gapM = narrow ? 6.4 : 8.4;
  const cjM = narrow ? 4.2 : 6.2;
  const overM = narrow ? 1.2 : 0; // jib overhang left of the building, inside the label column on wide screens
  const spanM = overM + BW + gapM + 1.6 + cjM;
  const tallM = 3.4 + 1.2 + 4.6 + 15.6 + 1.8;
  const k = Math.max(7, Math.min((W - 2 * padX - labelsW) / spanM, (H - padT - padB) / tallM, 30));
  const ex = Math.max(0, W - 2 * padX - labelsW - spanM * k);
  const ey = Math.max(0, H - padT - padB - tallM * k);
  const bx0 = padX + ex / 2 + labelsW + overM * k;
  const bx1 = bx0 + BW * k;
  const apexY = padT + ey * 0.45;
  const jibTop = apexY + 3.4 * k;
  const jibBot = jibTop + 1.2 * k;
  const roofY = jibBot + 4.6 * k;
  const groundY = roofY + 15.6 * k;
  const fndY = groundY + 1.8 * k;
  const mx = bx1 + gapM * k + 0.8 * k;
  const tipX = bx0 - 1.2 * k;
  const cjX = mx + 0.8 * k + cjM * k;
  const floors = {};
  let yb = groundY;
  for (const s of UP) {
    const top = yb - HM[s] * k;
    floors[s] = { x: bx0, y: top, w: BW * k, h: yb - top };
    yb = top;
  }
  floors.education = { x: bx0 - 0.4 * k, y: groundY, w: (BW + 0.8) * k, h: 1.8 * k };
  const stackL = narrow ? bx1 + 0.5 * k : bx1 + 3.7 * k;
  const stackR = mx - 1.5 * k;
  return {
    W, H, k, narrow, side: narrow ? 'in' : 'left', padX, padT, padB,
    bx0, bx1, apexY, jibTop, jibBot, roofY, groundY, fndY, mx, tipX, cjX, floors,
    stackX: (stackL + stackR) / 2,
    ropeY0: jibBot + 0.55 * k,
    txMin: tipX + 1.1 * k,
    txMax: mx - 3.4 * k,
    bayX: bx0 + (BW - BAY / 2) * k,
    rest: { tx: bx1 - 2 * k, L: 0.9 * k },
  };
}

// a revision cloud: arcs bulging outward along a rectangle, drawn clockwise
function cloudPath(x, y, w, h, r) {
  const edge = (len) => Math.max(2, Math.round(len / (r * 1.7)));
  const nx = edge(w);
  const ny = edge(h);
  const sx = w / nx;
  const sy = h / ny;
  let d = `M${f1(x)} ${f1(y)}`;
  const arc = (dx, dy, s) => { d += ` a${f1(s * 0.6)} ${f1(s * 0.6)} 0 0 1 ${f1(dx)} ${f1(dy)}`; };
  for (let i = 0; i < nx; i++) arc(sx, 0, sx);
  for (let i = 0; i < ny; i++) arc(0, sy, sy);
  for (let i = 0; i < nx; i++) arc(-sx, 0, sx);
  for (let i = 0; i < ny; i++) arc(0, -sy, sy);
  return d + 'Z';
}

function stdScale(k) {
  const den = 3779.5 / k; // px per metre at 96 dpi
  return [50, 100, 200, 250, 500, 1000].reduce((a, b) => (Math.abs(b - den) < Math.abs(a - den) ? b : a));
}

export function createScene({ svg, labels, live, t, getLang, reduced = false, onBuilt = () => {}, onComplete = () => {} }) {
  const host = svg.parentElement;
  const built = new Set();
  const queued = new Set();
  const jobs = [];
  let geo = null;
  let rev = 0;
  let busyAnim = null;
  let completeFired = false;
  let refs = {};
  const st = { tx: 0, L: 0, vx: 0, vL: 0, th: 0, om: 0, load: null };
  const target = { tx: 0, L: 0 };
  let pointer = null;
  let running = false;
  let lastT = 0;
  let waiters = [];
  let jobActive = false;
  const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // ---------- static drawing ----------
  function render() {
    const g = geo;
    const k = g.k;
    const lang = getLang();
    const out = [];
    out.push(`<defs>
      <pattern id="hp-earth" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" class="sc-hatch"/></pattern>
      <pattern id="hp-conc" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" class="sc-hatch"/></pattern>
      <pattern id="hp-steel" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line x1="0" y1="0" x2="0" y2="4" class="sc-hatch"/></pattern>
    </defs>`);

    // view title, underlined like a drawing view, and its scale
    const view = esc(t('ui.scene.view'));
    out.push(`<g class="sc-cap"><text x="${g.padX}" y="22" class="sc-cap-t">${view}</text>
      <line x1="${g.padX}" x2="${g.padX + Math.max(60, view.length * 7.6)}" y1="27" y2="27" class="sc-ink" stroke-width="1.5"/>
      <text x="${g.padX}" y="41" class="sc-label">${esc(t('ui.tb.scale'))} 1:${stdScale(k)}</text></g>`);

    // grid axes 1-5 with bubbles under the foundation
    const by = g.fndY + 0.6 * k + (g.narrow ? 9 : 11);
    const br = g.narrow ? 8 : 10;
    for (let i = 0; i <= BAYS; i++) {
      const x = f1(g.bx0 + i * BAY * k);
      out.push(`<line x1="${x}" x2="${x}" y1="${f1(g.roofY - 0.9 * k)}" y2="${f1(by - br)}" class="sc-axis"/>`);
      out.push(`<circle cx="${x}" cy="${f1(by)}" r="${br}" class="sc-bubble"/><text x="${x}" y="${f1(by + 3.8)}" text-anchor="middle" class="sc-label-b">${i + 1}</text>`);
    }

    // ground with earth hatching, and the crane's foundation block
    out.push(`<rect x="${f1(g.padX / 2)}" y="${f1(g.groundY)}" width="${f1(g.W - g.padX)}" height="${f1(0.5 * k)}" fill="url(#hp-earth)"/>`);
    out.push(`<rect x="${f1(g.mx - 1.6 * k)}" y="${f1(g.groundY - 0.15 * k)}" width="${f1(3.2 * k)}" height="${f1(1.1 * k)}" class="sc-fill" stroke-width="1.2" stroke="var(--line)"/>
      <rect x="${f1(g.mx - 1.6 * k)}" y="${f1(g.groundY - 0.15 * k)}" width="${f1(3.2 * k)}" height="${f1(1.1 * k)}" fill="url(#hp-conc)"/>`);

    // floors: a dashed planned outline, and the installed floor in four bays
    for (const sec of FLOORS) out.push(floorSvg(sec));
    out.push(`<line x1="${f1(g.padX / 2)}" x2="${f1(g.W - g.padX / 2)}" y1="${f1(g.groundY)}" y2="${f1(g.groundY)}" class="sc-ink" stroke-width="2"/>`);

    // elevation marks on the right of the building
    if (!g.narrow) {
      const fmt = (m) => (m === 0 ? '±' : m > 0 ? '+' : '−') + Math.abs(m).toFixed(3).replace('.', lang === 'ru' ? ',' : '.');
      const levels = [[g.fndY, -1.8], [g.groundY, 0]];
      let m = 0;
      for (const s of UP) { m += HM[s]; levels.push([g.floors[s].y, m]); }
      for (const [y, val] of levels) {
        const x0 = g.bx1 + (val < 0 ? 0.4 * k : 0) + 3;
        const tip = x0 + 0.5 * k + 6;
        out.push(`<g class="sc-mark"><line x1="${f1(x0)}" x2="${f1(tip + 0.2 * k)}" y1="${f1(y)}" y2="${f1(y)}" class="sc-thin"/>
          <path d="M${f1(tip)} ${f1(y)} l-5 -7 h10 z" class="sc-fill" stroke="var(--line)" stroke-width="1"/>
          <line x1="${f1(tip + 5)}" x2="${f1(tip + 5 + 2.7 * k)}" y1="${f1(y - 7)}" y2="${f1(y - 7)}" class="sc-thin"/>
          <text x="${f1(tip + 7)}" y="${f1(y - 10)}" class="sc-label">${fmt(val)}</text></g>`);
      }
    }

    out.push('<g class="sc-stack"></g>');
    out.push(craneSvg());
    out.push('<g class="sc-clouds"></g><g class="sc-fx"></g>');
    // moving parts: trolley, rope, hook with its load
    out.push(`<g class="sc-trolley"><rect x="${f1(-0.7 * k)}" y="${f1(g.jibBot + 0.05 * k)}" width="${f1(1.4 * k)}" height="${f1(0.5 * k)}" class="sc-fill" stroke="var(--line)" stroke-width="1.2"/>
        <circle cx="${f1(-0.4 * k)}" cy="${f1(g.jibBot + 0.05 * k)}" r="${f1(0.16 * k)}" class="sc-fill" stroke="var(--line)"/><circle cx="${f1(0.4 * k)}" cy="${f1(g.jibBot + 0.05 * k)}" r="${f1(0.16 * k)}" class="sc-fill" stroke="var(--line)"/></g>
      <line class="sc-rope sc-rope-l"/><line class="sc-rope sc-rope-r"/>
      <g class="sc-hook">
        <g class="sc-load" visibility="hidden">
          <path d="M${f1(-0.24 * k)} ${f1(1.29 * k)} L${f1(-PANEL_W / 2 * k)} ${f1((HOOK + SLING) * k)} M${f1(-0.24 * k)} ${f1(1.29 * k)} L${f1(PANEL_W / 2 * k)} ${f1((HOOK + SLING) * k)}" class="sc-thin"/>
          <rect x="${f1(-PANEL_W / 2 * k)}" y="${f1((HOOK + SLING) * k)}" width="${f1(PANEL_W * k)}" height="${f1(PANEL_H * k)}" class="sc-fill" stroke="var(--line)" stroke-width="1.2"/>
          <rect x="${f1(-PANEL_W / 2 * k)}" y="${f1((HOOK + SLING) * k)}" width="${f1(PANEL_W * k)}" height="${f1(PANEL_H * k)}" fill="url(#hp-conc)"/>
        </g>
        <rect x="${f1(-0.42 * k)}" y="0" width="${f1(0.84 * k)}" height="${f1(0.85 * k)}" class="sc-fill" stroke="var(--line)" stroke-width="1.2"/>
        <circle cx="0" cy="${f1(0.32 * k)}" r="${f1(0.2 * k)}" class="sc-thin"/>
        <path d="M0 ${f1(0.85 * k)} V${f1(1.05 * k)} A${f1(0.24 * k)} ${f1(0.24 * k)} 0 1 1 ${f1(-0.48 * k)} ${f1(1.05 * k)} V${f1(0.92 * k)}" class="sc-ink" stroke-width="1.6"/>
      </g>`);
    svg.innerHTML = out.join('');
    refs = {
      trolley: svg.querySelector('.sc-trolley'),
      ropeL: svg.querySelector('.sc-rope-l'),
      ropeR: svg.querySelector('.sc-rope-r'),
      hook: svg.querySelector('.sc-hook'),
      load: svg.querySelector('.sc-load'),
      stack: svg.querySelector('.sc-stack'),
      clouds: svg.querySelector('.sc-clouds'),
      fx: svg.querySelector('.sc-fx'),
    };
    for (const sec of built) svg.querySelector(`[data-floor="${sec}"]`)?.classList.add('is-built');
    refs.load.setAttribute('visibility', st.load ? 'visible' : 'hidden');
    renderStack();
    placeLabels();
    if (completeFired) stamp(false);
    draw();
  }

  function floorSvg(sec) {
    const g = geo;
    const k = g.k;
    const r = g.floors[sec];
    const parts = [`<g class="floor" data-floor="${sec}">`];
    // planned: dashed outline and bay lines
    parts.push(`<g class="fl-plan"><rect x="${f1(r.x)}" y="${f1(r.y)}" width="${f1(r.w)}" height="${f1(r.h)}" class="sc-plan"/>`);
    if (sec !== 'education') for (let i = 1; i < BAYS; i++) parts.push(`<line x1="${f1(r.x + i * BAY * k)}" x2="${f1(r.x + i * BAY * k)}" y1="${f1(r.y)}" y2="${f1(r.y + r.h)}" class="sc-plan"/>`);
    parts.push('</g><g class="fl-done">');
    const bw = r.w / BAYS;
    for (let i = 0; i < BAYS; i++) {
      const x = r.x + i * bw;
      const y0 = r.y;
      const y1 = r.y + r.h;
      parts.push(`<g class="bay" data-bay="${i}">`);
      parts.push(`<rect x="${f1(x)}" y="${f1(y0)}" width="${f1(bw)}" height="${f1(r.h)}" class="sc-fill"/>`);
      if (sec === 'education') {
        parts.push(`<rect x="${f1(x)}" y="${f1(y0)}" width="${f1(bw)}" height="${f1(r.h)}" fill="url(#hp-conc)"/>`);
      } else {
        parts.push(`<rect x="${f1(x)}" y="${f1(y1 - 0.3 * k)}" width="${f1(bw)}" height="${f1(0.3 * k)}" fill="url(#hp-conc)"/>`);
        parts.push(`<line x1="${f1(x)}" x2="${f1(x + bw)}" y1="${f1(y1 - 0.3 * k)}" y2="${f1(y1 - 0.3 * k)}" class="sc-thin"/>`);
        parts.push(openings(sec, i, x, y1 - 0.3 * k, k));
      }
      parts.push(`<rect x="${f1(x)}" y="${f1(y0)}" width="${f1(bw)}" height="${f1(r.h)}" class="sc-ink" stroke-width="1.4"/>`);
      parts.push('</g>');
    }
    if (sec === 'contact') {
      // a radio mast on the roof: the contact floor sends the signal
      const ax = r.x + r.w / 2;
      const top = r.y - 3.1 * k;
      parts.push(`<g class="bay sc-antenna" data-bay="4">
        <line x1="${f1(ax)}" x2="${f1(ax)}" y1="${f1(r.y)}" y2="${f1(top)}" class="sc-ink" stroke-width="1.6"/>
        <line x1="${f1(ax - 0.6 * k)}" x2="${f1(ax + 0.6 * k)}" y1="${f1(top + 0.9 * k)}" y2="${f1(top + 0.9 * k)}" class="sc-ink" stroke-width="1.2"/>
        <line x1="${f1(ax - 0.4 * k)}" x2="${f1(ax + 0.4 * k)}" y1="${f1(top + 1.6 * k)}" y2="${f1(top + 1.6 * k)}" class="sc-ink" stroke-width="1.2"/>
        <circle cx="${f1(ax)}" cy="${f1(top)}" r="2.6" class="sc-red-f"/>
        <path d="M${f1(ax - 0.9 * k)} ${f1(top - 0.6 * k)} a${f1(1.1 * k)} ${f1(1.1 * k)} 0 0 0 0 ${f1(1.2 * k)} M${f1(ax + 0.9 * k)} ${f1(top - 0.6 * k)} a${f1(1.1 * k)} ${f1(1.1 * k)} 0 0 1 0 ${f1(1.2 * k)}" class="sc-red sc-wave" stroke-width="1.4"/>
        <path d="M${f1(ax - 1.5 * k)} ${f1(top - 1.0 * k)} a${f1(1.8 * k)} ${f1(1.8 * k)} 0 0 0 0 ${f1(2.0 * k)} M${f1(ax + 1.5 * k)} ${f1(top - 1.0 * k)} a${f1(1.8 * k)} ${f1(1.8 * k)} 0 0 1 0 ${f1(2.0 * k)}" class="sc-red sc-wave w2" stroke-width="1.4"/>
      </g>`);
    }
    parts.push('</g></g>');
    return parts.join('');
  }

  // windows, the entrance, the parapet coping: one bay at a time
  function openings(sec, i, x, slab, k) {
    const win = (w, h, sill, transom) => {
      const wx = x + (BAY - w) / 2 * k;
      const wy = slab - (sill + h) * k;
      let s = `<rect x="${f1(wx)}" y="${f1(wy)}" width="${f1(w * k)}" height="${f1(h * k)}" class="sc-glass"/>`;
      s += `<rect x="${f1(wx)}" y="${f1(wy)}" width="${f1(w * k)}" height="${f1(h * k)}" class="sc-win"/>`;
      s += `<line x1="${f1(wx + w * k / 2)}" x2="${f1(wx + w * k / 2)}" y1="${f1(wy)}" y2="${f1(wy + h * k)}" class="sc-win"/>`;
      if (transom) s += `<line x1="${f1(wx)}" x2="${f1(wx + w * k)}" y1="${f1(wy + h * k * 0.3)}" y2="${f1(wy + h * k * 0.3)}" class="sc-win"/>`;
      s += `<line x1="${f1(wx - 0.15 * k)}" x2="${f1(wx + (w + 0.15) * k)}" y1="${f1(wy + h * k)}" y2="${f1(wy + h * k)}" class="sc-thin"/>`;
      return s;
    };
    if (sec === 'summary' && i === 1) {
      const dx = x + 1.1 * k;
      const dy = slab - 2.4 * k;
      return `<rect x="${f1(dx)}" y="${f1(dy)}" width="${f1(1.8 * k)}" height="${f1(2.4 * k)}" class="sc-glass"/>
        <rect x="${f1(dx)}" y="${f1(dy)}" width="${f1(1.8 * k)}" height="${f1(2.4 * k)}" class="sc-win"/>
        <line x1="${f1(dx + 0.9 * k)}" x2="${f1(dx + 0.9 * k)}" y1="${f1(dy)}" y2="${f1(slab)}" class="sc-win"/>
        <line x1="${f1(x + 0.6 * k)}" x2="${f1(x + 3.4 * k)}" y1="${f1(dy - 0.3 * k)}" y2="${f1(dy - 0.3 * k)}" class="sc-ink" stroke-width="2.4"/>`;
    }
    if (sec === 'experience') return win(2.4, 2.7, 0.75, true);
    if (sec === 'contact') return `<line x1="${f1(x)}" x2="${f1(x + BAY * k)}" y1="${f1(slab - 1.0 * k)}" y2="${f1(slab - 1.0 * k)}" class="sc-thin"/>`;
    return win(2.2, 1.6, 0.9, false);
  }

  function craneSvg() {
    const g = geo;
    const k = g.k;
    const s = [];
    const mL = g.mx - 0.8 * k;
    const mR = g.mx + 0.8 * k;
    const mTop = g.jibBot + 0.8 * k;
    // mast: lattice of two chords and zigzag bracing
    let zig = `M${f1(mL)} ${f1(g.groundY - 0.15 * k)}`;
    let left = true;
    for (let y = g.groundY - 0.15 * k; y > mTop + 0.1; y -= 1.6 * k) {
      const ny = Math.max(mTop, y - 1.6 * k);
      zig += ` L${f1(left ? mR : mL)} ${f1(ny)}`;
      left = !left;
    }
    s.push(`<g class="sc-crane">
      <line x1="${f1(mL)}" x2="${f1(mL)}" y1="${f1(g.groundY - 0.15 * k)}" y2="${f1(mTop)}" class="sc-ink" stroke-width="1.6"/>
      <line x1="${f1(mR)}" x2="${f1(mR)}" y1="${f1(g.groundY - 0.15 * k)}" y2="${f1(mTop)}" class="sc-ink" stroke-width="1.6"/>
      <path d="${zig}" class="sc-thin"/>`);
    // slewing unit and the operator's cab
    s.push(`<rect x="${f1(g.mx - 1.0 * k)}" y="${f1(g.jibBot)}" width="${f1(2.0 * k)}" height="${f1(0.8 * k)}" class="sc-fill" stroke="var(--line)" stroke-width="1.4"/>
      <rect x="${f1(g.mx - 2.5 * k)}" y="${f1(g.jibBot + 0.05 * k)}" width="${f1(1.5 * k)}" height="${f1(1.5 * k)}" class="sc-fill" stroke="var(--line)" stroke-width="1.4"/>
      <rect x="${f1(g.mx - 2.3 * k)}" y="${f1(g.jibBot + 0.25 * k)}" width="${f1(1.1 * k)}" height="${f1(0.7 * k)}" class="sc-glass"/>
      <rect x="${f1(g.mx - 2.3 * k)}" y="${f1(g.jibBot + 0.25 * k)}" width="${f1(1.1 * k)}" height="${f1(0.7 * k)}" class="sc-win"/>`);
    // jib: two chords with zigzag bracing, from the tip to the mast
    let jz = `M${f1(g.tipX)} ${f1(g.jibBot)}`;
    let up = true;
    for (let x = g.tipX; x < g.mx - 0.1; x += 1.2 * k) {
      const nx = Math.min(g.mx, x + 1.2 * k);
      jz += ` L${f1(nx)} ${f1(up ? g.jibTop : g.jibBot)}`;
      up = !up;
    }
    s.push(`<line x1="${f1(g.tipX)}" x2="${f1(g.mx)}" y1="${f1(g.jibTop)}" y2="${f1(g.jibTop)}" class="sc-ink" stroke-width="1.5"/>
      <line x1="${f1(g.tipX)}" x2="${f1(g.mx)}" y1="${f1(g.jibBot)}" y2="${f1(g.jibBot)}" class="sc-ink" stroke-width="1.5"/>
      <line x1="${f1(g.tipX)}" x2="${f1(g.tipX)}" y1="${f1(g.jibTop)}" y2="${f1(g.jibBot)}" class="sc-ink" stroke-width="1.5"/>
      <path d="${jz}" class="sc-thin"/>`);
    // counter-jib with railing and counterweights
    const cTop = g.jibTop + 0.3 * k;
    const cDeck = g.jibBot - 0.1 * k;
    let cz = '';
    for (let x = g.mx + 0.8 * k; x < g.cjX - 0.1; x += 1.4 * k) cz += `M${f1(x)} ${f1(cDeck)} L${f1(Math.min(g.cjX, x + 1.4 * k))} ${f1(cTop)} `;
    s.push(`<line x1="${f1(g.mx)}" x2="${f1(g.cjX)}" y1="${f1(cDeck)}" y2="${f1(cDeck)}" class="sc-ink" stroke-width="1.5"/>
      <line x1="${f1(g.mx)}" x2="${f1(g.cjX)}" y1="${f1(cTop)}" y2="${f1(cTop)}" class="sc-ink" stroke-width="1.2"/>
      <path d="${cz}" class="sc-thin"/>
      <rect x="${f1(g.cjX - 2.2 * k)}" y="${f1(cDeck)}" width="${f1(2.0 * k)}" height="${f1(1.9 * k)}" class="sc-fill" stroke="var(--line)" stroke-width="1.4"/>
      <rect x="${f1(g.cjX - 2.2 * k)}" y="${f1(cDeck)}" width="${f1(2.0 * k)}" height="${f1(1.9 * k)}" fill="url(#hp-steel)"/>
      <line x1="${f1(g.cjX - 2.2 * k)}" x2="${f1(g.cjX - 0.2 * k)}" y1="${f1(cDeck + 0.95 * k)}" y2="${f1(cDeck + 0.95 * k)}" class="sc-ink" stroke-width="1.2"/>`);
    // apex and pendant ties
    const tieX = g.mx - 0.62 * (g.mx - g.tipX);
    s.push(`<path d="M${f1(g.mx - 0.8 * k)} ${f1(g.jibTop)} L${f1(g.mx)} ${f1(g.apexY)} L${f1(g.mx + 0.8 * k)} ${f1(g.jibTop)}" class="sc-ink" stroke-width="1.5"/>
      <line x1="${f1(g.mx)}" x2="${f1(g.mx)}" y1="${f1(g.apexY)}" y2="${f1(g.jibTop)}" class="sc-thin"/>
      <line x1="${f1(g.mx)}" x2="${f1(tieX)}" y1="${f1(g.apexY)}" y2="${f1(g.jibTop)}" class="sc-thin"/>
      <line x1="${f1(g.mx)}" x2="${f1(g.cjX - 0.6 * k)}" y1="${f1(g.apexY)}" y2="${f1(cTop)}" class="sc-thin"/>
      <circle cx="${f1(g.tipX + 0.2 * k)}" cy="${f1(g.jibTop - 3)}" r="2.4" class="sc-lamp"/>
      <circle cx="${f1(g.mx)}" cy="${f1(g.apexY - 3)}" r="2.4" class="sc-lamp"/>
    </g>`);
    return s.join('');
  }

  // panels waiting on the ground between the building and the crane
  function renderStack() {
    const g = geo;
    const k = g.k;
    const n = FLOORS.filter((f) => !built.has(f)).length - (st.load ? 1 : 0);
    const count = Math.max(0, n);
    const w = PANEL_W * k;
    const x = g.stackX - w / 2;
    let s = `<rect x="${f1(x + 0.3 * k)}" y="${f1(g.groundY - 0.3 * k)}" width="${f1(0.5 * k)}" height="${f1(0.3 * k)}" class="sc-fill" stroke="var(--line)"/>
      <rect x="${f1(x + w - 0.8 * k)}" y="${f1(g.groundY - 0.3 * k)}" width="${f1(0.5 * k)}" height="${f1(0.3 * k)}" class="sc-fill" stroke="var(--line)"/>`;
    for (let i = 0; i < count; i++) {
      const y = g.groundY - 0.3 * k - (i + 1) * PANEL_H * k;
      s += `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(PANEL_H * k)}" class="sc-fill" stroke="var(--line)" stroke-width="1.1"/>
        <rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(PANEL_H * k)}" fill="url(#hp-conc)"/>`;
    }
    refs.stack.innerHTML = s;
    refs.stackTop = g.groundY - 0.3 * k - count * PANEL_H * k;
  }

  function placeLabels() {
    if (!labels) return;
    labels.dataset.side = geo.side;
    for (const li of labels.querySelectorAll('li')) {
      const b = li.querySelector('[data-sec]');
      const r = geo.floors[b.dataset.sec];
      if (!r) continue;
      li.style.setProperty('--x', f1(r.x) + 'px');
      li.style.setProperty('--y', f1(r.y) + 'px');
      li.style.setProperty('--w', f1(r.w) + 'px');
      li.style.setProperty('--h', f1(r.h) + 'px');
      b.dataset.built = String(built.has(b.dataset.sec));
    }
  }

  // ---------- motion ----------
  const ropeEnd = () => geo.ropeY0 + st.L;
  const lFor = (panelTop) => panelTop - (HOOK + SLING) * geo.k - geo.ropeY0;

  function draw() {
    if (!geo) return;
    const k = geo.k;
    refs.trolley.setAttribute('transform', `translate(${f1(st.tx)} 0)`);
    const hx = st.tx + st.L * Math.sin(st.th);
    const hy = geo.ropeY0 + st.L * Math.cos(st.th);
    const off = 0.12 * k;
    refs.ropeL.setAttribute('x1', f1(st.tx - off)); refs.ropeL.setAttribute('y1', f1(geo.ropeY0));
    refs.ropeL.setAttribute('x2', f1(hx - off)); refs.ropeL.setAttribute('y2', f1(hy));
    refs.ropeR.setAttribute('x1', f1(st.tx + off)); refs.ropeR.setAttribute('y1', f1(geo.ropeY0));
    refs.ropeR.setAttribute('x2', f1(hx + off)); refs.ropeR.setAttribute('y2', f1(hy));
    refs.hook.setAttribute('transform', `translate(${f1(hx)} ${f1(hy)}) rotate(${(-st.th * 180 / Math.PI).toFixed(2)})`);
  }

  function axis(p, v, goal, dt, vmax, amax) {
    const d = goal - p;
    if (Math.abs(d) < 0.4 && Math.abs(v) < 4) return [goal, 0, -v / Math.max(dt, 1e-3)];
    const dir = Math.sign(d);
    const stop = (v * v) / (2 * amax);
    const a = Math.sign(v) === dir && stop >= Math.abs(d) ? -dir * amax : dir * amax;
    let nv = Math.max(-vmax, Math.min(vmax, v + a * dt));
    let np = p + nv * dt;
    if ((goal - np) * d < 0) { np = goal; nv = 0; }
    return [np, nv, (nv - v) / Math.max(dt, 1e-3)];
  }

  function tick(now) {
    if (!running) return;
    const speed = 1 + Math.min(1.2, jobs.length * 0.45);
    const dt = Math.min(1 / 30, Math.max(0.001, (now - lastT) / 1000)) * speed;
    lastT = now;
    const k = geo.k;
    if (!jobActive) {
      if (pointer && canHover) {
        target.tx = Math.max(geo.txMin, Math.min(geo.txMax, pointer.x));
        target.L = Math.max(0.6 * k, Math.min(geo.groundY - geo.ropeY0 - 2.4 * k, pointer.y - geo.ropeY0 - 1.3 * k));
      } else {
        target.tx = geo.rest.tx;
        target.L = geo.rest.L;
      }
    }
    const [tx, vx, ax] = axis(st.tx, st.vx, target.tx, dt, 34 * k, 60 * k);
    const [L, vL] = axis(st.L, st.vL, target.L, dt, 20 * k, 70 * k);
    st.tx = tx; st.vx = vx; st.L = L; st.vL = vL;
    // the hook swings like a pendulum driven by the trolley's acceleration
    const g = 9.81 * k * 3;
    const le = Math.max(st.L + HOOK * k, 1.5 * k);
    const alpha = -(g / le) * Math.sin(st.th) - 0.05 * (ax / le) * Math.cos(st.th) - 1.8 * st.om;
    st.om += alpha * dt;
    st.th = Math.max(-0.4, Math.min(0.4, st.th + st.om * dt));
    draw();
    const still = Math.abs(st.tx - target.tx) < 0.5 && Math.abs(st.L - target.L) < 0.5 && Math.abs(st.vx) < 3 && Math.abs(st.vL) < 3;
    const calm = Math.abs(st.th) < 0.004 && Math.abs(st.om) < 0.004;
    waiters = waiters.filter((w) => {
      if (still && (!w.settle || Math.abs(st.th) < 0.05)) { w.resolve(); return false; }
      if (now - w.t0 > w.max) { w.resolve(); return false; }
      return true;
    });
    if (still && calm && !jobActive) { running = false; return; }
    requestAnimationFrame(tick);
  }

  function wake() {
    if (running || reduced || !geo) return;
    running = true;
    lastT = performance.now();
    requestAnimationFrame(tick);
  }

  function move(goal, { settle = false } = {}) {
    if (goal.tx != null) target.tx = goal.tx;
    if (goal.L != null) target.L = Math.max(0.5 * geo.k, goal.L);
    if (reduced) { st.tx = target.tx; st.L = target.L; draw(); return Promise.resolve(); }
    return new Promise((resolve) => { waiters.push({ resolve, settle, t0: performance.now(), max: 5000 }); wake(); });
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));

  // ---------- building ----------
  async function runJobs() {
    if (jobActive) return;
    jobActive = true;
    wake();
    while (jobs.length) {
      const sec = jobs.shift();
      try { await buildOne(sec); } catch {}
      queued.delete(sec);
    }
    jobActive = false;
    wake();
  }

  async function buildOne(sec) {
    if (built.has(sec)) return;
    const k = () => geo.k;
    if (reduced) { install(sec, false); return; }
    // to the stack, pick up the top panel, hoist clear of the roof
    await move({ tx: geo.stackX, L: Math.max(0.6 * k(), (geo.roofY - 1.2 * k()) - (HOOK + SLING) * k() - geo.ropeY0) });
    await move({ L: lFor(refs.stackTop) });
    await wait(140);
    st.load = sec;
    refs.load.setAttribute('visibility', 'visible');
    renderStack();
    await move({ L: lFor(geo.roofY - 1.0 * k() - PANEL_H * k()) });
    await move({ tx: geo.bayX }, { settle: true });
    const r = geo.floors[sec];
    await move({ L: lFor(r.y + r.h - PANEL_H * k()) }, { settle: true });
    await wait(120);
    st.load = null;
    refs.load.setAttribute('visibility', 'hidden');
    install(sec, true);
    await wait(380);
    await move({ L: geo.rest.L });
  }

  function install(sec, animate) {
    built.add(sec);
    const g = svg.querySelector(`[data-floor="${sec}"]`);
    g?.classList.add('is-built');
    if (animate && g && !reduced) {
      const bays = [...g.querySelectorAll('.bay')];
      const order = (b) => (b.dataset.bay === '4' ? -1 : Number(b.dataset.bay)); // the landed bay first, then the array leftwards, the mast last
      bays.sort((a, b) => order(b) - order(a));
      bays.forEach((bay, i) => bay.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 260, delay: i * 90, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' }));
      setTimeout(() => check(sec), bays.length * 90 + 200);
    } else if (animate) check(sec);
    renderStack();
    placeLabels();
    const n = lineCount(sec);
    onBuilt(sec, n);
    if (live) live.textContent = t('ui.built')(t('ui.floors.' + sec), n);
    if (!completeFired && FLOORS.every((f) => built.has(f))) {
      completeFired = true;
      setTimeout(() => { stamp(true); onComplete(); }, reduced ? 0 : 900);
    }
  }

  let counts = {};
  function lineCount(sec) { return counts[sec] || 0; }

  // the redline check: a red line sweeps the floor, then a tick with the line count
  function check(sec) {
    const r = geo.floors[sec];
    if (!r) return;
    const k = geo.k;
    const ns = 'http://www.w3.org/2000/svg';
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', f1(r.x)); line.setAttribute('x2', f1(r.x));
    line.setAttribute('y1', f1(r.y - 0.25 * k)); line.setAttribute('y2', f1(r.y + r.h + 0.25 * k));
    line.setAttribute('class', 'sc-scan');
    refs.fx.append(line);
    const tag = document.createElementNS(ns, 'g');
    tag.setAttribute('class', 'sc-tag');
    const n = lineCount(sec);
    const text = geo.narrow ? t('ui.scene.short')(n) : t('ui.scene.lines')(n);
    const w = text.length * 6.4 + 14;
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    tag.innerHTML = `<rect x="${f1(cx - w / 2)}" y="${f1(cy - 10)}" width="${f1(w)}" height="20" class="sc-tag-bg"/><text x="${f1(cx)}" y="${f1(cy + 4)}" text-anchor="middle" class="sc-redtext">${esc(text)}</text>`;
    if (reduced) {
      line.remove();
      refs.fx.append(tag);
      setTimeout(() => tag.remove(), 2600);
      return;
    }
    line.animate([{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${f1(r.w)}px)`, opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.4,0,.2,1)' }).finished.then(() => {
      line.remove();
      refs.fx.append(tag);
      tag.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: 2600, easing: 'linear' }).finished.then(() => tag.remove()).catch(() => tag.remove());
    }).catch(() => line.remove());
  }

  function stamp(animate) {
    refs.fx.querySelector('.stamp')?.remove();
    const g = geo;
    const k = g.k;
    const ns = 'http://www.w3.org/2000/svg';
    const el = document.createElementNS(ns, 'g');
    el.setAttribute('class', 'stamp');
    const w = Math.max(130, Math.min(230, BW * k * 0.62));
    const h = 54;
    const cx = g.bx0 + BW * k / 2;
    const cy = g.floors.experience.y + g.floors.experience.h / 2;
    el.setAttribute('transform', `translate(${f1(cx)} ${f1(cy)}) rotate(-7)`);
    el.innerHTML = `<rect x="${f1(-w / 2)}" y="${-h / 2}" width="${f1(w)}" height="${h}" class="stamp-bg"/>
      <rect x="${f1(-w / 2 + 3)}" y="${-h / 2 + 3}" width="${f1(w - 6)}" height="${h - 6}" class="stamp-in"/>
      <text x="0" y="-2" text-anchor="middle" class="stamp-t">${esc(t('ui.accepted'))}</text>
      <text x="0" y="15" text-anchor="middle" class="stamp-s">${esc(t('ui.scene.stampSub'))}</text>`;
    refs.fx.append(el);
    if (animate && !reduced) {
      el.animate([{ opacity: 0, transform: `translate(${f1(cx)}px, ${f1(cy)}px) rotate(-7deg) scale(1.7)` }, { opacity: 1, transform: `translate(${f1(cx)}px, ${f1(cy)}px) rotate(-7deg) scale(1)` }], { duration: 240, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    }
  }

  // ---------- public ----------
  function show(sec) {
    if (!geo || !FLOORS.includes(sec)) return;
    labels?.querySelectorAll('[data-sec]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.sec === sec)));
    if (built.has(sec)) { check(sec); return; }
    if (queued.has(sec)) return;
    queued.add(sec);
    jobs.push(sec);
    runJobs();
  }

  // revision clouds around the floors an answer cited, numbered like drawing revisions
  function inspect(secs, { build = true } = {}) {
    if (!geo) return;
    const list = [...new Set(secs)].filter((s) => FLOORS.includes(s));
    refs.clouds.replaceChildren();
    if (!list.length) return;
    rev++;
    const k = geo.k;
    const ns = 'http://www.w3.org/2000/svg';
    const runs = [];
    for (const sec of FLOORS) {
      if (!list.includes(sec)) continue;
      const last = runs[runs.length - 1];
      if (last && FLOORS.indexOf(last[last.length - 1]) === FLOORS.indexOf(sec) - 1) last.push(sec);
      else runs.push([sec]);
    }
    for (const run of runs) {
      const rs = run.map((sec) => geo.floors[sec]);
      const x0 = Math.min(...rs.map((q) => q.x));
      const x1 = Math.max(...rs.map((q) => q.x + q.w));
      const y0 = Math.min(...rs.map((q) => q.y));
      const y1 = Math.max(...rs.map((q) => q.y + q.h));
      const r = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
      const o = 0.35 * k;
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', cloudPath(r.x - o, r.y - o, r.w + 2 * o, r.h + 2 * o, Math.max(6, Math.min(12, 0.5 * k))));
      p.setAttribute('class', 'sc-cloud');
      p.setAttribute('pathLength', '1');
      const tri = document.createElementNS(ns, 'g');
      tri.setAttribute('class', 'sc-rev');
      const tx = r.x - o;
      const ty = r.y - o;
      tri.innerHTML = `<path d="M${f1(tx)} ${f1(ty - 9)} l8.5 14.5 h-17 z" class="sc-rev-t"/><text x="${f1(tx)}" y="${f1(ty + 3.5)}" text-anchor="middle" class="sc-rev-n">${rev}</text>`;
      refs.clouds.append(p, tri);
      if (!reduced) {
        p.animate([{ strokeDashoffset: 1, fillOpacity: 0 }, { strokeDashoffset: 0, fillOpacity: 0, offset: 0.7 }, { strokeDashoffset: 0, fillOpacity: 1 }], { duration: 700, easing: 'ease-out' });
        tri.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 500, fill: 'backwards' });
      }
    }
    if (build) for (const sec of list) if (!built.has(sec)) show(sec);
  }

  function busy(on) {
    if (!geo) return;
    refs.fx.querySelector('.sc-busy')?.remove();
    busyAnim?.cancel();
    busyAnim = null;
    if (!on) return;
    refs.clouds.replaceChildren();
    const g = geo;
    const k = g.k;
    const ns = 'http://www.w3.org/2000/svg';
    const el = document.createElementNS(ns, 'g');
    el.setAttribute('class', 'sc-busy');
    const x0 = g.bx0 - 0.6 * k;
    const x1 = g.bx1 + 0.6 * k;
    el.innerHTML = `<line x1="${f1(x0)}" x2="${f1(x1)}" y1="${f1(g.roofY)}" y2="${f1(g.roofY)}" class="sc-scan"/>
      <text x="${f1(x1 + 4)}" y="${f1(g.roofY + 4)}" class="sc-redtext">${esc(t('ui.scene.checking'))}</text>`;
    refs.fx.append(el);
    if (!reduced) {
      busyAnim = el.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${f1(g.fndY - g.roofY)}px)` }], { duration: 1500, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    }
  }

  function prebuild(secs) {
    for (const s of secs) { built.add(s); svg.querySelector(`[data-floor="${s}"]`)?.classList.add('is-built'); }
    renderStack();
    placeLabels();
  }

  function relayout(force = false) {
    const w = Math.round(host.clientWidth);
    const h = Math.round(host.clientHeight);
    if (!w || !h) return;
    if (!force && geo && geo.W === w && geo.H === h) return;
    const first = !geo;
    geo = geometry(w, h);
    if (first || !jobActive) {
      st.tx = geo.rest.tx; st.L = geo.rest.L; st.th = 0; st.om = 0; st.vx = 0; st.vL = 0;
      target.tx = st.tx; target.L = st.L;
    } else {
      st.tx = Math.max(geo.txMin, Math.min(geo.txMax, st.tx));
    }
    render();
  }

  host.addEventListener('pointermove', (e) => {
    if (!canHover || e.pointerType !== 'mouse') return;
    const b = svg.getBoundingClientRect();
    pointer = { x: e.clientX - b.left, y: e.clientY - b.top };
    wake();
  });
  host.addEventListener('pointerleave', () => { pointer = null; wake(); });

  new ResizeObserver(() => relayout()).observe(host);
  relayout(true);

  return {
    show,
    inspect,
    busy,
    prebuild,
    setCounts(c) { counts = c; },
    setLang() { if (geo) render(); },
    isBuilt: (s) => built.has(s),
    builtCount: () => built.size,
  };
}
