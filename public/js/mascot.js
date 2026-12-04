/* public/js/mascot.js: the hard-hat stickman, his stage and the weather.
 *
 * createMascot({ field, stage, canvas, hit, bubble, ambient, reduced, lines, onTalk })
 *   → { say, hush, goTo, fireAt, setActivity, cheer, snow, wake, destroy, debug: { pose, freeze } }
 * Contract: docs/redesign-spec.md, section "mascot.js". Plain ES module, no dependencies.
 *
 * How he is drawn. A skeletal rig: every pose is a set of joint angles, and forward kinematics turns
 * them into joints (hips, knees, ankles, shoulders, elbows, hands, neck, head). Poses tween with easing.
 * Walk and run are procedural cycles driven by a phase that advances with the distance covered, so a
 * planted foot does not slide. A few hands use two-bone IK (hand to chin, clipboard, keyboard, hip).
 * Ink lines are canvas paths with round caps and joins; a small wobble is re-rolled 12 times a second
 * ("on twos"), so the drawing boils a little while the motion itself stays smooth.
 *
 * What the page provides (CSS is the page's job):
 *   field   position:relative container of the cards and the stage; the canvas covers it
 *   canvas  position:absolute; inset:0; pointer-events:none; above the cards (particles fly over them)
 *   hit     transparent <button>, position:absolute; the module sets left/top/width/height in px
 *   bubble  position:absolute; left:0; top:0 inside field, with [data-bubble-text] and [data-bubble-opts].
 *           The module toggles bubble.hidden and the class is-open (plus is-talk for menus), sets left/top
 *           in px, data-side="right"|"left" (which side of the head it sits on, the tail points back at
 *           the head) and the CSS variable --tail-y (px from the bubble's top to the tail's tip).
 *           Option buttons are <button class="bubble__opt">.
 *   ambient position:fixed; inset:0 behind the page (transparent stage, so the ground line, the drifts
 *           and the snow show through). May be null: then there is no snow and the ground line is drawn
 *           on the field canvas.
 */

const TAU = Math.PI * 2;
const INK = '#1c1a19';
const PAPER = '#fbf6ef';
const FACE_IN = '#fbe2cc', FACE_MID = '#fff3e8', FACE_OUT = '#fffaf4';
const BRICK = '#c94a28', BRICK_D = '#a93d1f', BRICK_HI = '#e4643c', BRICK_L = '#ff9b7d';
const HAT_RIDGE = '#da653e', HAT_BRIM = '#a93d1f';
const SPARK_COLORS = [BRICK, BRICK_HI, BRICK_D, BRICK_L, BRICK_HI];
const RULE = '#ded2c3';
const FLAKE_FILL = '#fffdfa', FLAKE_EDGE = 'rgba(176, 163, 150, 0.62)', FLAKE_DOT = 'rgba(176, 163, 150, 0.5)';
const DRIFT_FILL = '#ffffff', DRIFT_EDGE = '#d3c7ba';

// Rig, in px at scale 1. Standing with the hat he is about 128 px tall; the head is a third of that.
const R = 23;                // head radius
const NECK = 4.4;
const TORSO = 29;
const UA = 16.5, FA = 15;    // upper arm, forearm
const TH = 19, SH = 19;      // thigh, shin
const ANK = 2.4;             // ankle above the sole
const HIP_W = 3.5, SHO_W = 6.4;
const LAP = 1.18; // laptop size
const LW = { head: 2.6, hat: 2.2, arm: 3.5, leg: 4.1, foot: 4.8, neck: 3.2, torso: 2.2, face: 1.85, hand: 2.35 };

// Gaits, in px at scale 1. cycle = distance for two steps, beta = share of the cycle a foot is planted.
const WALK = { cycle: 58, beta: 0.62, lift: 6.5, h0: 36.3, hA: 1.0, hp: 0.31, lean: 0.07, arm: 0.42, elbow: 0.3 };
const RUN = { cycle: 104, beta: 0.37, lift: 15, h0: 35.4, hA: -2.4, hp: 0.185, lean: 0.21, arm: 0.82, elbow: 1.45 };
const WALK_V = 92, RUN_V = 370;   // px/s at scale 1

const THINK_AFTER = 8, SLEEP_AFTER = 18, HI_EVERY = 12, STARTLE_EVERY = 8;

// Every pose is a set of targets over NEUTRAL. Angles in radians.
//   arms  aS/aE: the arm on the side he faces, bS/bE: the other one. Shoulder angle is measured from
//         straight down toward the facing side (relative to the spine), elbow bend is added on top.
//   legs  lH/lK: facing-side leg, mH/mK: the other. Hip angle from down toward the facing side, the shin
//         points along (hip - knee). fA/fB: direction of each shoe (0 = toward the facing side).
//   face  turn: how far the face is turned to the facing side, look*: eyes, eye: lids (1 open),
//         brow: -1 cross … +1 raised, open: mouth opening, smile: -1 … 1, happy: ^ ^ eyes, wide: round eyes.
//   front 1 = both arms are in front of the body (drawn over the torso with a paper halo).
const NEUTRAL = {
  lean: 0, lift: 0, tilt: 0, turn: 0.5, lookX: 0, lookY: 0, side: 0, sit: 0, front: 0,
  aS: 0.24, aE: -0.16, bS: -0.24, bE: 0.16,
  lH: 0.085, lK: 0, mH: -0.085, mK: 0, fA: 0, fB: Math.PI,
  brow: 0, browT: 0, open: 0, smile: 0.5, eye: 1, happy: 0, wide: 0, squint: 0,
  hatLift: 0, hatRot: 0, hatDown: 0,
};
// seated on the ground, side view: knees up, both feet planted (solved with leg IK)
const SIT = { sit: 1, side: 1, fA: 0, fB: 0, legIK: { a: 25, b: 19, h: 4 } };
// seated cross-legged, front view, mostly hidden behind the laptop
const CROSS = { sit: 1, front: 1, lH: 1.42, lK: 2.86, mH: -1.42, mK: -2.86, fA: 1.95, fB: 1.19 };
const POSES = {
  idle: {},
  think: { ...SIT, lean: 0.2, tilt: 0.05, turn: 0.9, lookX: 0.5, lookY: -0.85, brow: 0.35, browT: 0.9, smile: -0.3, ik: { a: 'chin', b: 'kneeB' } },
  sleep: { ...SIT, legIK: { a: 22, b: 17, h: 4 }, lean: 0.36, tilt: 0.3, turn: 0.75, lookY: 0.6, eye: 0, smile: 0.2, open: 0.22, hatRot: 0.32, hatDown: 4.5, ik: { a: 'shinA', b: 'shinB' } },
  read: { front: 1, tilt: 0.12, turn: 0.45, lookX: 0.15, lookY: 0.95, eye: 0.62, brow: -0.15, smile: 0.25, prop: 'clipboard', ik: { a: 'pencil', b: 'board' } },
  type: { ...CROSS, tilt: 0.05, turn: 0.22, lookY: 0.65, eye: 0.8, brow: -0.85, smile: -0.05, prop: 'laptop', ik: { a: 'keyA', b: 'keyB' } },
  aim: { lean: -0.15, tilt: -0.08, turn: 0.85, lookX: 0.6, lookY: -0.75, aE: 0.02, bS: -0.5, lH: 0.26, mH: -0.2, brow: -0.6, smile: 0.1, squint: 1, ik: { b: 'hip' } },
  cheer: { aS: 2.28, aE: 0.3, bS: -2.28, bE: -0.3, brow: 0.8, smile: 1, happy: 1, open: 0.8, turn: 0.1 },
  startle: { aS: 2.05, aE: 0.75, bS: -2.05, bE: -0.75, lH: 0.2, lK: 0.5, mH: -0.2, mK: -0.5, wide: 1, brow: 1, open: 0.8, smile: 0, turn: 0.06 },
  wave: { aS: 1.58, aE: 1.0, tilt: -0.08, turn: 0.25, brow: 0.55, smile: 1, open: 0.32 },
  talk: { aS: 0.5, aE: 1.4, tilt: 0.04, turn: 0.6, brow: 0.2, smile: 0.65 },
  call: { lean: 0.06, turn: 1, lookX: 0.7, bS: -0.28, brow: 0.6, open: 0.75, smile: 0.1, ik: { a: 'mouth' } },
  wakeup: { aS: 0.55, aE: 0.3, bS: -0.55, bE: -0.3, wide: 1, brow: 1, open: 0.45, smile: 0 },
};

// ---------------------------------------------------------------- small math
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const approach = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));
const wrapPi = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const near = (a, ref) => ref + wrapPi(a - ref);
const bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)));
function hash(a, b) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x165667b1, 0x85ebca77);
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
const jit = (id, k) => (hash(id, k) - 0.5) * 2;
const rnd = (a, b) => a + Math.random() * (b - a);

function legFK(hx, hy, h, k) {
  const kx = hx + TH * Math.sin(h), ky = hy + TH * Math.cos(h);
  const a = h - k;
  return { kx, ky, ax: kx + SH * Math.sin(a), ay: ky + SH * Math.cos(a) };
}

// Two-bone IK. Angles are "from straight down toward +x". The pole point picks the bend side.
function ik2(rx, ry, tx, ty, l1, l2, px, py) {
  let dx = tx - rx, dy = ty - ry;
  let d = Math.hypot(dx, dy);
  if (d < 1e-4) { dx = 0; dy = 1; d = 1e-4; }
  const dc = clamp(d, Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01);
  const base = Math.atan2(dx, dy);
  const a = Math.acos(clamp((l1 * l1 + dc * dc - l2 * l2) / (2 * l1 * dc), -1, 1));
  const c1 = base + a, c2 = base - a;
  const e1x = rx + l1 * Math.sin(c1), e1y = ry + l1 * Math.cos(c1);
  const e2x = rx + l1 * Math.sin(c2), e2y = ry + l1 * Math.cos(c2);
  const first = (e1x - px) ** 2 + (e1y - py) ** 2 <= (e2x - px) ** 2 + (e2y - py) ** 2;
  const t1 = first ? c1 : c2, ex = first ? e1x : e2x, ey = first ? e1y : e2y;
  const hx = rx + Math.sin(base) * dc, hy = ry + Math.cos(base) * dc;
  return [t1, Math.atan2(hx - ex, hy - ey)];
}

export function createMascot({
  field, stage, canvas, hit = null, bubble = null, ambient = null,
  reduced = false, lines = () => ({}), onTalk = () => {},
} = {}) {
  if (!field || !stage || !canvas) throw new Error('createMascot: field, stage and canvas are required');
  const ctx = canvas.getContext('2d');
  const actx = ambient ? ambient.getContext('2d') : null;
  const textEl = bubble ? bubble.querySelector('[data-bubble-text]') : null;
  const optsEl = bubble ? bubble.querySelector('[data-bubble-opts]') : null;
  const mqNarrow = window.matchMedia('(max-width: 760px)');
  const mqTouch = window.matchMedia('(hover: none), (pointer: coarse)');
  const isTouch = () => mqTouch.matches;
  const isPhone = () => mqNarrow.matches && mqTouch.matches;

  const say0 = { hi: 'Hi!', startle: 'Whoa!', comeBack: 'Come back!', think: '…', sleep: 'z z z' };
  const L = () => {
    let o = null;
    try { o = lines && lines(); } catch { o = null; }
    return { ...say0, ...(o || {}) };
  };

  // ---------------------------------------------------------------- state
  let W = 300, FH = 200, ground = 150, s = 1, dpr = 1, fl = 0, ft = 0, lastMeasure = -9;
  let VW = 0, VH = 0, gV = 150;
  let T = 0, last = 0, raf = 0, frozen = false, dead = false, onScreen = true;
  let tabHidden = document.visibilityState === 'hidden';
  const ch = { x: 0, vel: 0, m: 1, fs: 1, phase: 0.1, gw: 0, run: 0, target: null, wantRun: false, placed: false, kick: 0 };
  let cur = { ...NEUTRAL }, from = { ...NEUTRAL }, to = { ...NEUTRAL };
  let tw = { t0: -9, d: 0.001, key: 'idle', ik: {}, prop: null, prevProp: null, ease: easeInOut };
  let userAct = 'idle', rest = 'stand', restT0 = 0, lastAct = 0, lastHi = -99, lastStartle = -99;
  let emote = null, action = null, forced = null, talkOpen = false, followOn = false, autoX = null, standUntil = 0;
  let blinkAt = 1.6, blinkDur = 0.14;
  const ptr = { x: -1, y: -1, in: false, hist: [], leftAt: -99 };
  const parts = [], sparks = [], rings = [];
  let flash = null;
  const bub = { open: false, talk: false, until: 0, speakUntil: 0, w: 0, h: 0, natW: 0, maxW: 0, side: '', left: NaN, top: NaN, tail: NaN, timer: 0, kind: '' };
  const hitBox = { l: NaN, t: NaN, w: NaN, h: NaN };
  const B = {};        // solved body, local coordinates (y down, ground at 0, +x = the side he faces)
  const J = {};        // the same joints in field coordinates, with the line boil applied
  const snowS = { on: !!actx, flakes: [], cols: null, cell: 3, gusts: [], kicks: [], nextGust: rnd(5, 9), nextMelt: 2 };

  // ---------------------------------------------------------------- layout
  const minX = () => 30 * s + 8;
  const maxX = () => Math.max(minX(), W - 30 * s - 8);

  function measure() {
    const fr = field.getBoundingClientRect();
    const sr = stage.getBoundingClientRect();
    W = Math.max(40, fr.width); FH = Math.max(40, fr.height);
    fl = fr.left; ft = fr.top;
    ground = sr.bottom - fr.top - 1;
    s = clamp(Math.min(0.8 + (W - 380) * 0.2 / 560, (sr.height - 8) / 132), 0.62, 1);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.round(W * dpr), chh = Math.round(FH * dpr);
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== chh) canvas.height = chh;
    gV = sr.bottom - 1;
    if (ambient) {
      const vw = window.innerWidth, vh = window.innerHeight;
      const aw = Math.round(vw * dpr), ah = Math.round(vh * dpr);
      if (ambient.width !== aw) ambient.width = aw;
      if (ambient.height !== ah) ambient.height = ah;
      if (vw !== VW || vh !== VH || !snowS.cols) { VW = vw; VH = vh; initSnow(); }
    }
    if (!ch.placed) { ch.x = W * (isPhone() ? 0.5 : 0.5); ch.placed = true; }
    ch.x = clamp(ch.x, minX(), maxX());
    if (autoX != null) autoX = clamp(autoX, minX(), maxX());
    lastMeasure = T;
    if (bub.open) measureNatural();
  }

  // ---------------------------------------------------------------- poses
  function composePose(key) {
    const [base, em] = key.split('+');
    const b = POSES[base] || {}, e = (em && POSES[em]) || {};
    const p = { ...NEUTRAL, ...b, ...e };
    const ik = { ...(b.ik || {}) };
    if ('aS' in e && !(e.ik && e.ik.a)) delete ik.a;
    if ('bS' in e && !(e.ik && e.ik.b)) delete ik.b;
    if (e.ik) Object.assign(ik, e.ik);
    p.ik = ik;
    p.prop = e.prop || b.prop || null;
    p.legIK = e.legIK || b.legIK || null;
    if (em && b.sit) { p.lean = b.lean || 0; } // arm-and-face emotes keep a sitting body as it is
    return p;
  }

  function setPose(key, d = 0.3, ease = easeInOut) {
    if (key === tw.key) return;
    const p = composePose(key);
    from = { ...cur };
    to = p;
    tw = { t0: T, d: Math.max(0.001, d), key, ik: p.ik, legIK: p.legIK, prop: p.prop, prevProp: tw.prop, ease };
  }

  function snapPose(key) {
    const p = composePose(key);
    from = { ...p }; to = p; cur = { ...p };
    tw = { t0: T - 10, d: 0.001, key, ik: p.ik, legIK: p.legIK, prop: p.prop, prevProp: null, ease: easeInOut };
  }

  function poseDur(key, prev) {
    const sitNow = !!(POSES[key.split('+')[0]] || {}).sit, sitBefore = !!(POSES[prev.split('+')[0]] || {}).sit;
    if (sitNow && !sitBefore) return 0.6;
    if (!sitNow && sitBefore) return 0.42;
    if (key.endsWith('+wave') || key === 'aim') return 0.22;
    if (key.includes('startle') || key.includes('wakeup')) return 0.1;
    return 0.3;
  }

  function blendPose() {
    const k = tw.ease(clamp((T - tw.t0) / tw.d, 0, 1));
    for (const key in NEUTRAL) cur[key] = lerp(from[key], to[key], k);
    return k;
  }

  function face(dir) {
    if (!dir || dir === ch.m) return;
    ch.m = dir > 0 ? 1 : -1;
  }

  // ---------------------------------------------------------------- behaviour
  function effectiveActivity() {
    if (userAct === 'read' || userAct === 'type') return userAct;
    if (isPhone() && !talkOpen && T > standUntil && !action) return 'type';
    return 'idle';
  }

  function startEmote(name, dur) { emote = { name, t0: T, until: T + dur }; }

  function finishAction(ok) {
    const a = action;
    action = null;
    if (a && a.resolve && !a.done) { a.done = true; a.resolve(ok); }
    if (isPhone()) standUntil = T + 5;
  }

  function wake() {
    lastAct = T;
    if (rest === 'sleep') { rest = 'stand'; startEmote('wakeup', 0.75); if (bub.kind === 'rest') hush(); }
    else if (rest === 'think') { rest = 'stand'; if (bub.kind === 'rest') hush(); }
  }

  function behave() {
    if (bub.open && T >= bub.until) hush();
    if (emote && T >= emote.until) emote = null;
    if (forced) return;
    const touch = isTouch();
    const act = effectiveActivity();
    const idleFor = T - lastAct;
    if (!action && act === 'idle' && !touch && !talkOpen && !emote && Math.abs(ch.vel) < 1 && autoX == null) {
      if (rest === 'stand' && idleFor > THINK_AFTER) { rest = 'think'; restT0 = T; sayAuto(L().think, 'rest', 5200); }
      else if (rest === 'think' && idleFor > SLEEP_AFTER) { rest = 'sleep'; restT0 = T; sayAuto(L().sleep, 'rest', 4200); }
    }

    ch.target = null; ch.wantRun = false;
    if (action && action.type === 'move') { ch.target = action.x; ch.wantRun = action.run; }
    else if (autoX != null && !action) {
      ch.target = autoX; ch.wantRun = Math.abs(autoX - ch.x) > 220 * s;
      if (Math.abs(autoX - ch.x) < 1.5) autoX = null;
    } else if (!action && !touch && act === 'idle' && rest === 'stand' && !talkOpen && ptr.in) {
      const px = ptr.x - fl, py = ptr.y - ft;
      const goal = clamp(px, minX(), maxX());
      const dx = goal - ch.x;
      if (!followOn && Math.abs(dx) > 72 * s) followOn = true;
      if (followOn && Math.abs(dx) < 24 * s) followOn = false;
      if (followOn && !emote) {
        ch.target = goal;
        ch.wantRun = Math.abs(dx) > 380 * s || (ch.run > 0.5 && Math.abs(dx) > 110 * s);
      } else if (Math.abs(px - ch.x) > 14 * s && Math.abs(ch.vel) < 5 && (!emote || emote.name !== 'call')) {
        face(Math.sign(px - ch.x));
      }
      const hx = ch.x, hy = ground - 92 * s;
      if (!reduced && !emote && T - lastHi > HI_EVERY && Math.hypot(px - hx, py - hy) < 104 * s && !bub.talk) {
        lastHi = T;
        face(Math.sign(px - hx) || ch.m);
        startEmote('wave', 1.9);
        sayAuto(L().hi, 'hi', 4200);
      }
    }

    // once he has stopped, he talks toward his speech bubble
    if (talkOpen && bub.open && bub.side && ch.target == null && Math.abs(ch.vel) < 1 && !action) face(bub.side === 'left' ? -1 : 1);

    let base = act === 'type' ? 'type' : act === 'read' ? 'read' : rest === 'stand' ? 'idle' : rest;
    if (action) base = 'idle';
    let key = base;
    if (action && action.type === 'fire') key = 'aim';
    else if (action && action.type === 'cheer') key = action.armsDown ? 'idle' : 'cheer';
    else if (emote) key = base + '+' + emote.name;
    else if (talkOpen) key = base + '+talk';
    if (key !== tw.key) setPose(key, poseDur(key, tw.key));
  }

  function locomote(dt) {
    if (forced) {
      if (forced === 'walk' || forced === 'run') {
        const run = forced === 'run';
        ch.gw = 1; ch.run = run ? 1 : 0; ch.vel = 0;
        ch.phase = (ch.phase + dt * (run ? RUN_V : WALK_V) / (run ? RUN.cycle : WALK.cycle)) % 1;
      } else { ch.gw = 0; ch.vel = 0; }
      ch.fs = approach(ch.fs, ch.m, dt * 6);
      return;
    }
    let want = 0;
    if (ch.target != null) {
      const d = ch.target - ch.x;
      if (Math.abs(d) > 0.75) {
        const vmax = (ch.wantRun ? RUN_V : WALK_V) * s;
        const dec = (ch.wantRun ? 1300 : 520) * s;
        want = Math.sign(d) * Math.min(vmax, Math.sqrt(2 * dec * Math.abs(d)));
      }
    }
    const acc = (ch.wantRun ? 1500 : 650) * s;
    ch.vel = approach(ch.vel, want, acc * dt);
    if (ch.target != null && Math.abs(ch.target - ch.x) <= Math.abs(ch.vel * dt) + 0.2 && Math.abs(want) < 30 * s) {
      ch.x = ch.target; ch.vel = 0;
    } else ch.x += ch.vel * dt;
    const lo = minX(), hi = maxX();
    if (ch.x < lo || ch.x > hi) { ch.x = clamp(ch.x, lo, hi); ch.vel = 0; }
    if (action && action.type === 'move' && Math.abs(ch.x - action.x) < 1 && Math.abs(ch.vel) < 1) finishAction(true);

    const sp = Math.abs(ch.vel) / s;
    ch.run = approach(ch.run, clamp((sp - 105) / 120, 0, 1), dt * 4);
    ch.gw = approach(ch.gw, clamp(sp / 26, 0, 1), dt * 7);
    const cycle = lerp(WALK.cycle, RUN.cycle, ch.run);
    ch.phase = (ch.phase + sp * dt / cycle) % 1;
    if (sp > 6) face(Math.sign(ch.vel));
    ch.fs = approach(ch.fs, ch.m, dt * 6);
    ch.kick += sp * dt;
  }

  // Timelines that are pure functions of time since they started.
  function cheerAt(t) {
    const o = { lift: 0, crouch: 0, tuck: 0, hatY: 0, hatRot: 0, watch: 0, squash: 0, hatSquash: 0 };
    if (t < 0.15) o.crouch = smooth(t / 0.15);
    else if (t < 0.63) { const u = (t - 0.15) / 0.48; o.lift = 26 * 4 * u * (1 - u); o.tuck = Math.sin(Math.PI * u); o.crouch = Math.max(0, 1 - u * 5); }
    else o.squash = bump(t, 0.63, 0.8);
    if (t >= 0.13 && t < 1.1) { const w = (t - 0.13) / 0.97; o.hatY = 56 * 4 * w * (1 - w); o.hatRot = -TAU * easeInOut(w); }
    o.watch = t > 0.55 && t < 1.12 ? 1 : 0;
    o.hatSquash = bump(t, 1.1, 1.26);
    return o;
  }
  function startleAt(t) {
    const o = { lift: 0, crouch: 0, hatY: 0, hatRot: 0, squash: 0, mark: 0 };
    o.crouch = bump(t, 0, 0.12) * 0.7;
    if (t >= 0.07 && t < 0.43) { const u = (t - 0.07) / 0.36; o.lift = 13 * 4 * u * (1 - u); }
    else if (t >= 0.43) o.squash = bump(t, 0.43, 0.56) * 0.8;
    if (t >= 0.05 && t < 0.62) { const w = (t - 0.05) / 0.57; o.hatY = 17 * 4 * w * (1 - w); o.hatRot = 0.3 * Math.sin(Math.PI * w); }
    o.mark = t < 0.95 ? smooth(t / 0.08) : 0;
    return o;
  }
  function wakeAt(t) {
    const o = { lift: 0, hatY: 0, mark: 0 };
    if (t < 0.32) { const u = t / 0.32; o.lift = 5 * 4 * u * (1 - u); }
    if (t < 0.4) { const w = t / 0.4; o.hatY = 8 * 4 * w * (1 - w); }
    o.mark = t < 0.7 ? smooth(t / 0.06) * 0.8 : 0;
    return o;
  }

  function timelines() {
    if (forced) return;
    if (action && action.type === 'cheer') {
      const t = T - action.t0;
      if (t > 1.28 && !action.armsDown) action.armsDown = true;
      if (t > 1.65) finishAction(true);
    }
    if (action && action.type === 'fire') {
      const t = T - action.t0;
      const a = action;
      if (!a.fired && t >= 0.26) { a.fired = true; spawnBurst(a); }
      if (a.hitT && T > a.hitT + 0.5) finishAction(true);
      else if (!a.hitT && t > 2) finishAction(true);
    }
  }

  // ---------------------------------------------------------------- per-frame derived pose
  function overlay() {
    const P = { ...cur };
    const fx = { lift: 0, hatY: 0, hatRot: 0, squash: 0, hatSquash: 0, mark: 0, crouch: 0, tuck: 0, watch: 0, recoil: 0 };
    // blinks
    if (!frozen && T > blinkAt + blinkDur) {
      blinkAt = T + rnd(2.2, 5.2);
      if (Math.random() < 0.18) blinkDur = 0.36; else blinkDur = 0.14;
    }
    let lid = 1;
    const bt = T - blinkAt;
    if (bt >= 0 && bt <= blinkDur) {
      if (blinkDur > 0.3) lid = Math.min(Math.abs((bt % 0.18) / 0.09 - 1), 1); // double blink
      else lid = Math.abs(bt / blinkDur * 2 - 1);
    }
    P.eye *= lid;

    const tl = forced ? forcedTimeline() : null;
    if (tl) Object.assign(fx, tl);
    else {
      if (action && action.type === 'cheer') Object.assign(fx, cheerAt(T - action.t0));
      if (emote && emote.name === 'startle') Object.assign(fx, startleAt(T - emote.t0));
      if (emote && emote.name === 'wakeup') Object.assign(fx, wakeAt(T - emote.t0));
    }
    P.lift += fx.lift;
    if (fx.crouch) {
      // front-view squat: knees go out, feet stay under the hips, arms swing down for the wind-up
      const c = 0.5 * fx.crouch;
      P.lH += c; P.lK += 2 * c; P.mH -= c; P.mK -= 2 * c;
      P.aS -= 1.1 * fx.crouch; P.bS += 1.1 * fx.crouch;
    }
    if (fx.tuck) { P.lH += 0.34 * fx.tuck; P.mH -= 0.34 * fx.tuck; P.lK += 0.22 * fx.tuck; P.mK -= 0.22 * fx.tuck; P.fA -= 0.5 * fx.tuck; P.fB += 0.5 * fx.tuck; }
    if (fx.watch) { P.lookY = -0.9; P.happy = 0; P.eye = Math.max(P.eye, 0.95 * lid); P.open = 0.55; P.lookX = 0; }
    P.hatLift += fx.hatY;
    P.hatRot += fx.hatRot;

    const em = forced ? forcedEmote() : emote && emote.name;
    const et = forced ? (forced === 'wave' ? 0.25 : T) : emote ? T - emote.t0 : 0;
    if (em === 'wave') {
      const env = forced ? 1 : smooth(et / 0.25) * smooth((emote.until - T) / 0.3);
      P.aE += 0.42 * Math.sin(et * TAU * 2.4) * env;
      P.aS += 0.07 * Math.sin(et * TAU * 2.4 + 1) * env;
    }
    const isTalk = forced ? forced === 'talk' : talkOpen && !emote;
    if (isTalk) { P.aS += 0.08 * Math.sin(T * 3.1); P.aE += 0.12 * Math.sin(T * 2.3 + 1); }
    // speaking: the mouth moves while the line is being said
    if ((bub.open && T < bub.speakUntil) || forced === 'talk') {
      const v = forced === 'talk' ? 0.7 : Math.abs(Math.sin(T * 13.5) * Math.sin(T * 5.1 + 1.3));
      P.open = Math.max(P.open, 0.12 + 0.62 * v);
    }
    // recoil after a shot
    if (action && action.type === 'fire' && action.fired) {
      const r = bump(T - action.t0, 0.26, 0.42);
      fx.recoil = r;
      P.aS += 0.22 * r; P.lean -= 0.05 * r;
    }
    const pose = tw.key.split('+')[0];
    if (pose === 'think') P.tilt += 0.035 * Math.sin(T * 1.2);
    if (pose === 'type') P.tilt += 0.018 * Math.sin(T * 4.3);
    if (pose === 'sleep') P.tilt += 0.03 * Math.sin(T * TAU / 4.2);
    if (forced === 'aim' || (action && action.type === 'fire')) {
      // point the arm at the target
      const ang = aimAngle();
      P.aS = lerp(P.aS, ang - P.lean, clamp((T - tw.t0) / tw.d, 0, 1)) + 0.22 * fx.recoil;
    }
    P.fx = fx;
    return P;
  }

  function aimAngle() {
    // angle (from down toward the facing side) from his shoulder to the target, in local coordinates
    let tx, ty;
    if (action && action.type === 'fire') { tx = action.tx; ty = action.ty; }
    else { tx = ch.x + ch.m * 120 * s; ty = ground - 220 * s; }
    const sx = ch.x + ch.m * SHO_W * s, sy = ground - 70 * s;
    const lx = (tx - sx) * ch.m, ly = ty - sy;
    return Math.atan2(lx, ly);
  }

  // ---------------------------------------------------------------- the rig
  function gaitPose(phase, run, hipW) {
    const g = (k) => lerp(WALK[k], RUN[k], run);
    const cycle = g('cycle'), beta = g('beta'), lift = g('lift');
    const reach = beta * cycle / 2;
    const o = { ph: g('h0') + g('hA') * Math.cos(2 * TAU * (phase - g('hp'))) };
    o.lean = g('lean') + 0.03 * run * Math.sin(2 * TAU * phase);
    for (let i = 0; i < 2; i++) {
      const q = (phase + i * 0.5) % 1, hx = i ? -hipW : hipW;
      let fx, fy, fa;
      if (q < beta) {
        const u = q / beta;
        fx = reach * (1 - 2 * u);
        const heel = smooth((u - 0.68) / 0.32);
        fy = 3.2 * heel; fa = 0.62 * heel;
      } else {
        const u = (q - beta) / (1 - beta);
        fx = -reach + 2 * reach * (0.5 - 0.5 * Math.cos(Math.PI * u));
        fy = lift * Math.pow(Math.sin(Math.PI * u), 0.9) + 3.2 * (1 - smooth(u / 0.25));
        fa = lerp(0.62, -0.3, smooth(u / 0.85));
      }
      const [t1, t2] = ik2(hx, -o.ph, hx * 0.3 + fx, -ANK - fy, TH, SH, hx + 60, -o.ph - 4);
      if (i === 0) { o.lH = t1; o.lK = t1 - t2; o.fA = fa; } else { o.mH = t1; o.mK = t1 - t2; o.fB = fa; }
    }
    const c = Math.cos(TAU * phase), arm = g('arm'), el = g('elbow');
    o.aS = -arm * c - 0.26 * run; o.aE = el + 0.3 * (1 - run) * Math.max(0, -c);
    o.bS = arm * c - 0.26 * run; o.bE = el + 0.3 * (1 - run) * Math.max(0, c);
    return o;
  }

  function headPoint(hx, hy, rot, x, y) {
    const c = Math.cos(rot), sn = Math.sin(rot);
    return { x: hx + x * c - y * sn, y: hy + x * sn + y * c };
  }

  function propFrame(P) {
    // the clipboard sits in front of the belly; the laptop stands on the ground in front of him
    const b = B;
    const cx = b.pel.x + b.rt.x * 4.5 + b.up.x * 15.5, cy = b.pel.y + b.rt.y * 4.5 + b.up.y * 15.5;
    return { board: { x: cx, y: cy, rot: b.lean + 0.2 }, laptop: { x: 3.5, y: 0 } };
  }

  function ikTarget(name, which) {
    const b = B;
    const fr = propFrame();
    const te = b.te;
    switch (name) {
      case 'chin': {
        const p = headPoint(b.head.x, b.head.y, b.hrot, R * (0.27 * te) + 3.2, R * 1.02);
        return { x: p.x, y: p.y + 0.7 * Math.max(0, Math.sin(T * 5.5)), px: b.kneeA.x + 4, py: b.kneeA.y + 2 };
      }
      case 'elbow': {
        const e = b.elA || { x: b.chest.x + 6, y: b.chest.y + 14 };
        return { x: e.x - 0.5, y: e.y + 2.6, px: b.shB.x - 10, py: b.shB.y + 22 };
      }
      case 'kneeB': return { x: b.kneeB.x + 1.5, y: b.kneeB.y - 2.2, px: b.shB.x - 6, py: b.shB.y + 26 };
      case 'shinA': return { x: lerp(b.kneeA.x, b.ankA.x, 0.42) + 2.5, y: lerp(b.kneeA.y, b.ankA.y, 0.42), px: b.shA.x - 4, py: b.shA.y + 30 };
      case 'shinB': return { x: lerp(b.kneeB.x, b.ankB.x, 0.42) + 1.5, y: lerp(b.kneeB.y, b.ankB.y, 0.42), px: b.shB.x - 8, py: b.shB.y + 30 };
      case 'board': {
        const p = headPoint(fr.board.x, fr.board.y, fr.board.rot, -9.6, 5);
        return { x: p.x, y: p.y, px: b.shB.x - 14, py: b.shB.y + 12 };
      }
      case 'pencil': {
        const wob = frozen ? 0 : 1;
        const p = headPoint(fr.board.x, fr.board.y, fr.board.rot, 1.5 + 2.6 * Math.sin(T * 7.2) * wob, -1.5 + 2.4 * Math.sin(T * 1.7) * wob);
        return { x: p.x + 1.5, y: p.y + 2.5, px: b.shA.x + 18, py: b.shA.y + 16 };
      }
      case 'keyA': case 'keyB': {
        const a = name === 'keyA';
        const tap = frozen ? 0 : 1.6 * Math.max(0, Math.sin(T * 19 + (a ? 0 : Math.PI)));
        return { x: fr.laptop.x + (a ? 7 : -6) * LAP, y: -11 * LAP + tap, px: a ? b.shA.x + 20 : b.shB.x - 20, py: (a ? b.shA.y : b.shB.y) + 4 };
      }
      case 'hip': return { x: -(b.hipW + 6.2), y: b.pel.y - 4, px: b.shB.x - 22, py: b.shB.y + 6 };
      case 'mouth': {
        const p = headPoint(b.head.x, b.head.y, b.hrot, R * (0.27 * te) + R * 0.62, R * 0.5);
        return { x: p.x, y: p.y, px: b.shA.x + 24, py: b.shA.y + 2 };
      }
      default: return null;
    }
  }

  function solve(P, k) {
    const gw = ch.gw;
    const side = Math.max(P.side, gw * 0.35);
    const hipW = HIP_W * (1 - 0.45 * side), shoW = SHO_W * (1 - 0.22 * side);
    let { lH, lK, mH, mK, fA, fB, lean, turn, lookY, aS, aE, bS, bE } = P;
    if (tw.legIK && gw < 0.999) {
      // seated: the pelvis rests at legIK.h, both ankles are planted at the given distances in front
      const L = tw.legIK, h = L.h;
      const [a1, a2] = ik2(hipW, -h, L.a, -ANK, TH, SH, hipW + 12, -h - 40);
      const [b1, b2] = ik2(-hipW, -h, L.b, -ANK, TH, SH, -hipW + 12, -h - 40);
      to.lH = a1; to.lK = wrapPi(a1 - a2); to.mH = b1; to.mK = wrapPi(b1 - b2);
      lH = lerp(from.lH, to.lH, k); lK = lerp(from.lK, to.lK, k); mH = lerp(from.mH, to.mH, k); mK = lerp(from.mK, to.mK, k);
      cur.lH = lH; cur.lK = lK; cur.mH = mH; cur.mK = mK;
    }
    let A = legFK(hipW, 0, lH, lK), Bq = legFK(-hipW, 0, mH, mK);
    let ph = Math.max(A.ay + ANK, Bq.ay + ANK, A.ky + 2.6, Bq.ky + 2.6, 3.5);
    if (gw > 0.001) {
      const G = gaitPose(ch.phase, ch.run, hipW);
      lH = lerp(lH, G.lH, gw); lK = lerp(lK, G.lK, gw); mH = lerp(mH, G.mH, gw); mK = lerp(mK, G.mK, gw);
      fA = lerp(fA, G.fA, gw); fB = lerp(fB, G.fB, gw);
      ph = lerp(ph, G.ph, gw);
      lean = lerp(lean, G.lean, gw); turn = lerp(turn, 1, gw); lookY = lerp(lookY, 0, gw);
      aS = lerp(aS, G.aS, gw); aE = lerp(aE, G.aE, gw); bS = lerp(bS, G.bS, gw); bE = lerp(bE, G.bE, gw);
      A = legFK(hipW, 0, lH, lK); Bq = legFK(-hipW, 0, mH, mK);
    }
    ph += P.lift;

    const pel = { x: 0, y: -ph };
    const sleeping = tw.key.startsWith('sleep');
    const br = Math.sin(T * TAU / (sleeping ? 4.2 : 3.4));
    const torso = TORSO * (1 + (sleeping ? 0.025 : 0.012) * br * (1 - gw));
    const up = { x: Math.sin(lean), y: -Math.cos(lean) }, rt = { x: Math.cos(lean), y: Math.sin(lean) };
    const chest = { x: pel.x + up.x * torso, y: pel.y + up.y * torso };
    const tilt = P.tilt + 0.022 * Math.sin(T * TAU / 5.1) * (1 - gw) - gw * lean * 0.45;
    const nd = lean + tilt * 0.5;
    const head = { x: chest.x + Math.sin(nd) * (NECK + R), y: chest.y - Math.cos(nd) * (NECK + R) };
    const hrot = lean + tilt;
    const shY = 2.6 + 0.35 * br;
    const shA = { x: chest.x + rt.x * shoW - up.x * shY, y: chest.y + rt.y * shoW - up.y * shY };
    const shB = { x: chest.x - rt.x * shoW - up.x * shY, y: chest.y - rt.y * shoW - up.y * shY };
    const te = clamp(turn * Math.abs(ch.fs) * Math.sign(ch.fs * ch.m || 1), -1, 1);
    Object.assign(B, { pel, chest, head, hrot, up, rt, shA, shB, ph, lean, hipW, shoW, te, torso, lookY, turn });
    B.hipA = { x: hipW, y: pel.y }; B.hipB = { x: -hipW, y: pel.y };
    B.kneeA = { x: A.kx, y: A.ky + pel.y }; B.ankA = { x: A.ax, y: A.ay + pel.y };
    B.kneeB = { x: Bq.kx, y: Bq.ky + pel.y }; B.ankB = { x: Bq.ax, y: Bq.ay + pel.y };
    B.fA = fA; B.fB = fB;

    // IK arms (targets follow the body, the tween blends into them)
    if (tw.ik.a && gw < 0.999) {
      const t = ikTarget(tw.ik.a, 'a');
      if (t) {
        const [u1, u2] = ik2(shA.x, shA.y, t.x, t.y, UA, FA, t.px, t.py);
        to.aS = near(u1 - lean, to.aS); to.aE = wrapPi(u2 - u1);
        aS = lerp(from.aS, to.aS, k); aE = lerp(from.aE, to.aE, k);
        cur.aS = aS; cur.aE = aE;
      }
    }
    const a1 = lean + aS, a2 = a1 + aE;
    B.elA = { x: shA.x + UA * Math.sin(a1), y: shA.y + UA * Math.cos(a1) };
    B.haA = { x: B.elA.x + FA * Math.sin(a2), y: B.elA.y + FA * Math.cos(a2) };
    if (tw.ik.b && gw < 0.999) {
      const t = ikTarget(tw.ik.b, 'b');
      if (t) {
        const [u1, u2] = ik2(shB.x, shB.y, t.x, t.y, UA, FA, t.px, t.py);
        to.bS = near(u1 - lean, to.bS); to.bE = wrapPi(u2 - u1);
        bS = lerp(from.bS, to.bS, k); bE = lerp(from.bE, to.bE, k);
        cur.bS = bS; cur.bE = bE;
      }
    }
    const b1 = lean + bS, b2 = b1 + bE;
    B.elB = { x: shB.x + UA * Math.sin(b1), y: shB.y + UA * Math.cos(b1) };
    B.haB = { x: B.elB.x + FA * Math.sin(b2), y: B.elB.y + FA * Math.cos(b2) };
    B.foreA = a2; B.foreB = b2;
  }

  // ---------------------------------------------------------------- field coordinates + boil
  function toField(P) {
    const boil = Math.floor(T * 12);
    const sq = P.fx ? P.fx.squash * 0.09 : 0;
    const narrow = 0.62 + 0.38 * Math.abs(ch.fs);
    const mx = ch.m * s * narrow * (1 + 0.5 * sq), my = s * (1 - sq);
    const amp = 0.3 * s;
    let id = 1;
    const w = (p, still) => {
      const i = id++;
      const jx = still ? 0 : jit(i, boil) * amp, jy = still ? 0 : jit(i + 97, boil) * amp;
      return { x: ch.x + p.x * mx + jx, y: ground + p.y * my + jy };
    };
    J.mx = mx; J.my = my; J.sgn = ch.m; J.sq = sq; J.boil = boil;
    J.pel = w(B.pel); J.chest = w(B.chest); J.head = w(B.head, true);
    J.shA = w(B.shA); J.elA = w(B.elA); J.haA = w(B.haA);
    J.shB = w(B.shB); J.elB = w(B.elB); J.haB = w(B.haB);
    J.hipA = w(B.hipA); J.kneeA = w(B.kneeA); J.ankA = w(B.ankA);
    J.hipB = w(B.hipB); J.kneeB = w(B.kneeB); J.ankB = w(B.ankB);
    const foot = (ank, ang) => {
      const c = Math.cos(ang), sn = Math.sin(ang);
      return [
        { x: ank.x - c * 1.4 * mx, y: ank.y - sn * 1.4 * my },
        { x: ank.x + c * 4.6 * mx, y: ank.y + sn * 4.6 * my },
      ];
    };
    J.footA = foot(J.ankA, B.fA); J.footB = foot(J.ankB, B.fB);
    J.local = w;
  }

  // ---------------------------------------------------------------- drawing helpers
  function strokeLimb(pts, width, seed, halo) {
    const boil = J.boil;
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
        const bow = jit(seed * 13 + i, boil) * 0.5 * s;
        ctx.quadraticCurveTo((a.x + b.x) / 2 - dy / len * bow, (a.y + b.y) / 2 + dx / len * bow, b.x, b.y);
      }
    };
    if (halo) {
      const start = { x: lerp(pts[0].x, pts[1].x, 0.45), y: lerp(pts[0].y, pts[1].y, 0.45) };
      ctx.save();
      ctx.strokeStyle = PAPER; ctx.lineWidth = width + 1.8 * s;
      ctx.beginPath(); ctx.moveTo(start.x, start.y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
      ctx.restore();
    }
    ctx.lineWidth = width;
    path();
    ctx.stroke();
  }

  function dot(p, r, color) {
    ctx.fillStyle = color || INK;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
  }

  // a closed, slightly wobbly circle through N points (Catmull-Rom → Bézier)
  function wobblyCircle(c, r, seed, amp, n = 10, close = true, over = 0) {
    const pts = [];
    const a0 = 2.2;
    const count = close ? n : n + 2;
    for (let i = 0; i < count; i++) {
      const a = a0 + (i / n) * TAU + (close ? 0 : Math.min(i / n, 1) * 0);
      let rr = r + jit(seed + (i % n), J.boil) * amp;
      if (!close && i === count - 1) rr += over;
      pts.push([c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr]);
    }
    const get = (i) => (close ? pts[(i + n) % n] : pts[clamp(i, 0, pts.length - 1)]);
    ctx.moveTo(pts[0][0], pts[0][1]);
    const segs = close ? n : pts.length - 1;
    for (let i = 0; i < segs; i++) {
      const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
      ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
    if (close) ctx.closePath();
  }

  // ---------------------------------------------------------------- the character
  function drawCharacter(P) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = INK; ctx.fillStyle = INK;

    // soft contact shadow
    const air = clamp(1 - B.ph / 60 + 0.62, 0.35, 1);
    ctx.fillStyle = 'rgba(28, 26, 25, 0.08)';
    ctx.beginPath();
    ctx.ellipse(ch.x + ch.m * 1.5 * s, ground - 0.4, (16 + 8 * P.sit) * s * air, 2.3 * s * air, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = INK;

    const front = P.front > 0.5 || B.sitting;
    const armB = () => {
      strokeLimb([J.shB, J.elB, J.haB], LW.arm * s, 3, front);
      dot(J.haB, LW.hand * s);
    };
    const armA = () => {
      strokeLimb([J.shA, J.elA, J.haA], LW.arm * s, 5, true);
      dot(J.haA, LW.hand * s);
      if (tw.key === 'aim' || forced === 'aim') {
        const d = { x: J.haA.x - J.elA.x, y: J.haA.y - J.elA.y }, l = Math.hypot(d.x, d.y) || 1;
        ctx.lineWidth = 1.9 * s;
        ctx.beginPath(); ctx.moveTo(J.haA.x, J.haA.y); ctx.lineTo(J.haA.x + d.x / l * 4.2 * s, J.haA.y + d.y / l * 4.2 * s); ctx.stroke();
      }
    };
    const legs = () => {
      strokeLimb([J.hipB, J.kneeB, J.ankB], LW.leg * s, 7);
      strokeLimb(J.footB, LW.foot * s, 8);
      strokeLimb([J.hipA, J.kneeA, J.ankA], LW.leg * s, 9);
      strokeLimb(J.footA, LW.foot * s, 10);
    };

    if (!front) armB();
    legs();
    drawTorso();
    if (front && tw.prop !== 'clipboard') armB();
    drawNeck();
    drawHead(P);
    if (tw.prop === 'clipboard' || tw.prevProp === 'clipboard') drawClipboard(P);
    if (front && tw.prop === 'clipboard') armB();
    armA();
    if (tw.prop === 'clipboard') drawPencil();
    if (tw.prop === 'laptop' || tw.prevProp === 'laptop') drawLaptop(P);
  }

  function drawTorso() {
    const { pel, up, rt, hipW, shoW, torso } = B;
    const tp = (a, b) => J.local({ x: pel.x + rt.x * a + up.x * b, y: pel.y + rt.y * a + up.y * b }, true);
    const hipL = tp(-(hipW + 2.3), -1.2), hipR = tp(hipW + 2.3, -1.2);
    const waistL = tp(-(shoW * 0.8), torso * 0.45), waistR = tp(shoW * 0.8, torso * 0.45);
    const cornerL = tp(-(shoW + 1.6), torso + 0.4), cornerR = tp(shoW + 1.6, torso + 0.4);
    const nkL = tp(-2.4, torso + 0.9), nkR = tp(2.4, torso + 0.9);
    const bottom = tp(0, -2.4);
    ctx.lineWidth = LW.torso * s;
    ctx.beginPath();
    ctx.moveTo(hipL.x, hipL.y);
    ctx.lineTo(waistL.x, waistL.y);
    ctx.quadraticCurveTo(cornerL.x, cornerL.y, nkL.x, nkL.y);
    ctx.lineTo(nkR.x, nkR.y);
    ctx.quadraticCurveTo(cornerR.x, cornerR.y, waistR.x, waistR.y);
    ctx.lineTo(hipR.x, hipR.y);
    ctx.quadraticCurveTo(bottom.x, bottom.y, hipL.x, hipL.y);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  function drawNeck() {
    const { chest, head, hrot, up } = B;
    const a = J.local({ x: chest.x - up.x * 1.5, y: chest.y - up.y * 1.5 }, true);
    const hb = headPoint(head.x, head.y, hrot, 0, R * 0.9);
    const b = J.local(hb, true);
    ctx.lineWidth = LW.neck * s;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }

  function drawHead(P) {
    const sgn = J.sgn;
    const rotW = sgn * B.hrot;
    const te = B.te;
    const ate = Math.abs(te);
    const tdir = te >= 0 ? 1 : -1;
    const sq = J.sq;
    ctx.save();
    ctx.translate(J.head.x, J.head.y);
    ctx.rotate(rotW);
    ctx.scale(sgn * s * (1 + 0.45 * sq), s * (1 - sq));
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const boil = J.boil;

    // ear on the far side
    const ea = smooth((ate - 0.15) / 0.35);
    if (ea > 0.01) {
      const ex = -tdir * R * 0.95, ey = R * 0.16, er = R * 0.2;
      ctx.fillStyle = FACE_OUT; ctx.strokeStyle = INK; ctx.lineWidth = 2.1;
      ctx.beginPath(); ctx.ellipse(ex - tdir * er * 0.35 * ea, ey, er * (0.55 + 0.45 * ea), er * 1.12, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(ex - tdir * er * 0.3 * ea, ey + 0.5, er * 0.45, tdir > 0 ? Math.PI * 0.6 : -Math.PI * 0.4, tdir > 0 ? Math.PI * 1.4 : Math.PI * 0.4); ctx.stroke();
    }

    // face fill: warm in the middle, paper white at the rim
    const fx = R * (0.27 * te + 0.07 * P.lookX);
    const grad = ctx.createRadialGradient(fx * 0.6, R * 0.3, R * 0.05, fx * 0.25, R * 0.12, R * 1.05);
    grad.addColorStop(0, FACE_IN); grad.addColorStop(0.55, FACE_MID); grad.addColorStop(1, FACE_OUT);
    ctx.fillStyle = grad;
    ctx.beginPath(); wobblyCircle({ x: 0, y: 0 }, R, 11, 0.28); ctx.fill();

    drawFace(P, fx, te);

    // outline: one stroke that runs a little past its start, like a pen
    ctx.strokeStyle = INK; ctx.lineWidth = LW.head;
    ctx.beginPath(); wobblyCircle({ x: 0, y: 0 }, R, 11, 0.28, 10, false, 0.55); ctx.stroke();

    // hard hat
    const fxh = P.fx || {};
    ctx.save();
    ctx.translate(0, -P.hatLift + P.hatDown);
    ctx.translate(0, -R * 0.9); ctx.rotate(P.hatRot); ctx.translate(0, R * 0.9);
    if (fxh.hatSquash) { ctx.translate(0, -R * 0.5); ctx.scale(1 + 0.08 * fxh.hatSquash, 1 - 0.1 * fxh.hatSquash); ctx.translate(0, R * 0.5); }
    drawHat(te, sgn, boil);
    ctx.restore();
    ctx.restore();
  }

  function drawFace(P, fx, te) {
    const ate = Math.abs(te);
    const sp = R * 0.25 * (1 - 0.14 * ate);
    const ey = R * 0.15 + R * 0.12 * P.lookY;
    const eyes = [fx - sp, fx + sp];
    const far = te >= 0 ? 0 : 1; // index of the eye on the far side
    ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineCap = 'round';

    // blush
    ctx.fillStyle = 'rgba(234, 118, 92, 0.16)';
    for (let i = 0; i < 2; i++) {
      const bx = eyes[i] + (i ? 1 : -1) * (2.6 - (i === far ? 0.8 * ate : 0));
      ctx.beginPath(); ctx.ellipse(bx, ey + 6.6, 3.3 * (i === far ? 1 - 0.3 * ate : 1), 1.8, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = INK;

    const open = P.eye;
    for (let i = 0; i < 2; i++) {
      const ex = eyes[i];
      const wsc = i === far ? 1 - 0.12 * ate : 1;
      const squint = P.squint > 0.5 && i === far;
      if (P.wide > 0.5 && open > 0.3) {
        const r = 3.5 * wsc;
        ctx.fillStyle = '#fff'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(ex, ey - 0.6, r, r * 1.12, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.arc(ex + 0.5 * P.lookX + 0.4 * te, ey - 0.4 + 0.5 * P.lookY, 1.6, 0, TAU); ctx.fill();
      } else if (P.happy > 0.5) {
        ctx.lineWidth = 2.1;
        ctx.beginPath(); ctx.moveTo(ex - 2.7 * wsc, ey + 1.4); ctx.quadraticCurveTo(ex, ey - 3.4, ex + 2.7 * wsc, ey + 1.4); ctx.stroke();
      } else if (open < 0.22 || squint) {
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        if (tw.key.startsWith('sleep')) { ctx.moveTo(ex - 2.6, ey + 0.4); ctx.quadraticCurveTo(ex, ey + 2.8, ex + 2.6, ey + 0.4); }
        else { ctx.moveTo(ex - 2.3 * wsc, ey + 0.8); ctx.quadraticCurveTo(ex, ey + 1.6, ex + 2.3 * wsc, ey + 0.8); }
        ctx.stroke();
      } else {
        const h = 2.35 * open;
        ctx.lineWidth = 2.95 * wsc;
        ctx.beginPath(); ctx.moveTo(ex + 0.2 * P.lookX, ey - h + 0.3); ctx.lineTo(ex + 0.2 * P.lookX, ey + h + 0.3); ctx.stroke();
      }
    }

    // brows
    const browAmt = Math.max(Math.abs(P.brow), Math.abs(P.browT));
    if (browAmt > 0.12) {
      ctx.lineWidth = 1.75;
      ctx.globalAlpha = clamp((browAmt - 0.12) / 0.25, 0, 1);
      for (let i = 0; i < 2; i++) {
        const sgnI = i ? 1 : -1;
        const ex = eyes[i];
        const lift = Math.max(0, P.brow) * 1.4 + (i === 1 - far ? P.browT * 1.6 : 0);
        const by = ey - 5.9 - lift + (P.wide > 0.5 ? -1.4 : 0);
        const slope = P.brow < 0 ? -P.brow * 1.7 : -P.brow * 0.35; // >0: inner end lower
        const inner = { x: ex - sgnI * 2.1, y: by + slope }, outer = { x: ex + sgnI * 2.5, y: by - slope * 0.4 };
        ctx.beginPath(); ctx.moveTo(inner.x, inner.y); ctx.lineTo(outer.x, outer.y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // mouth
    const mx = fx + R * 0.05 * te + (P.smile < -0.1 ? 1.4 : 0);
    const my = R * 0.56 + R * 0.06 * P.lookY;
    const sm = P.smile;
    if (P.open < 0.1) {
      const wm = 2.7 + 0.9 * Math.max(0, sm);
      ctx.lineWidth = LW.face;
      ctx.beginPath();
      ctx.moveTo(mx - wm, my - sm * 1.1 + (sm < 0 ? 0.6 : 0));
      ctx.quadraticCurveTo(mx, my + sm * 2.1, mx + wm, my - sm * 1.1 - (sm < 0 ? 0.6 : 0));
      ctx.stroke();
    } else {
      const ww = 2.4 + 1.6 * P.open + 1.7 * Math.max(0, sm);
      const hh = 1.1 + 4.6 * P.open;
      const top = my - 1.2 - 0.4 * Math.max(0, sm);
      ctx.beginPath();
      ctx.moveTo(mx - ww, top);
      ctx.quadraticCurveTo(mx, top - (sm > 0.3 ? -0.6 : 1.1), mx + ww, top);
      ctx.bezierCurveTo(mx + ww, top + hh * 0.9, mx + ww * 0.45, top + hh * (1.15 + 0.15 * sm), mx, top + hh * (1.15 + 0.15 * sm));
      ctx.bezierCurveTo(mx - ww * 0.45, top + hh * (1.15 + 0.15 * sm), mx - ww, top + hh * 0.9, mx - ww, top);
      ctx.closePath();
      ctx.fillStyle = INK; ctx.lineWidth = 1.3;
      ctx.fill(); ctx.stroke();
      if (hh > 3.2) {
        ctx.save(); ctx.clip();
        ctx.fillStyle = BRICK_L;
        ctx.beginPath(); ctx.ellipse(mx + 0.3, top + hh * 1.15, ww * 0.62, hh * 0.42, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawHat(te, sgn, boil) {
    const yb = -0.5 * R;                 // where the dome meets the brim
    const top = -1.36 * R;
    const cxr = 0.12 * R * te;           // the dome's crown leans to the side he faces
    const rx = 0.24 * R * te;            // the ridge
    const j = (i) => jit(500 + i, boil) * 0.22;
    const light = -sgn;                  // world-left in local x
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    const dome = new Path2D();
    dome.moveTo(-1.04 * R + j(1), yb);
    dome.bezierCurveTo(-1.07 * R, -0.98 * R + j(2), -0.62 * R + cxr, top + j(3), cxr, top + j(4));
    dome.bezierCurveTo(0.62 * R + cxr, top + j(5), 1.07 * R, -0.98 * R + j(6), 1.04 * R + j(7), yb);
    dome.closePath();
    ctx.fillStyle = BRICK; ctx.fill(dome);
    ctx.save();
    ctx.clip(dome);
    ctx.fillStyle = 'rgba(92, 22, 6, 0.2)';
    ctx.beginPath(); ctx.ellipse(-light * 0.95 * R, yb + 0.12 * R, 0.62 * R, 0.62 * R, 0, 0, TAU); ctx.fill();
    ctx.restore();

    // ridge: a raised band over the crown, from the brim to the back
    const ridge = new Path2D();
    const rw0 = 0.16 * R, rw1 = 0.11 * R;
    ridge.moveTo(rx - rw0, yb);
    ridge.bezierCurveTo(rx - rw0 - 0.03 * R, -0.85 * R, rx - rw1 - 0.02 * R, top + 0.08 * R, rx - rw1 + cxr * 0.2, top - 0.02 * R);
    ridge.quadraticCurveTo(rx + cxr * 0.2, top - 0.13 * R + j(8), rx + rw1 + cxr * 0.2, top - 0.02 * R);
    ridge.bezierCurveTo(rx + rw1 + 0.02 * R, top + 0.08 * R, rx + rw0 + 0.03 * R, -0.85 * R, rx + rw0, yb);
    ridge.closePath();
    ctx.fillStyle = HAT_RIDGE; ctx.fill(ridge);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(ridge);

    ctx.lineWidth = LW.hat; ctx.stroke(dome);

    // highlight on the lit side
    ctx.strokeStyle = 'rgba(255, 246, 236, 0.85)'; ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(cxr * 0.4, yb + 0.05 * R, 0.7 * R, light < 0 ? Math.PI * 1.13 : Math.PI * 1.62, light < 0 ? Math.PI * 1.38 : Math.PI * 1.87);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 246, 236, 0.9)';
    ctx.beginPath(); ctx.arc(light * 0.55 * R + cxr * 0.4, -1.05 * R, 1.05, 0, TAU); ctx.fill();

    // brim with its peak toward the face
    const bw = 1.22 * R, pk = 0.2 * R * te;
    const brim = new Path2D();
    brim.moveTo(-bw + Math.max(0, pk) * 0.2, yb - 0.05 * R);
    brim.lineTo(bw + Math.max(0, pk) * 0.6 + Math.min(0, pk) * 0.2, yb - 0.05 * R);
    brim.quadraticCurveTo(bw + pk + 0.1 * R, yb + 0.03 * R, bw + pk * 0.8 - 0.04 * R, yb + 0.12 * R + Math.max(0, pk) * 0.25);
    brim.quadraticCurveTo(pk * 0.6, yb + 0.36 * R + j(9), -bw - pk * 0.3 + 0.05 * R, yb + 0.12 * R + Math.max(0, -pk) * 0.25);
    brim.quadraticCurveTo(-bw - 0.1 * R + Math.min(0, pk), yb + 0.03 * R, -bw + Math.max(0, pk) * 0.2, yb - 0.05 * R);
    brim.closePath();
    ctx.fillStyle = HAT_BRIM; ctx.fill(brim);
    ctx.strokeStyle = 'rgba(255, 235, 220, 0.28)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(-bw * 0.7, yb + 0.02 * R); ctx.lineTo(bw * 0.7, yb + 0.02 * R); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = LW.hat; ctx.stroke(brim);
  }

  // ---------------------------------------------------------------- props
  function propAlpha(name) {
    const k = clamp((T - tw.t0) / Math.max(tw.d, 0.25), 0, 1);
    if (tw.prop === name) return smooth(k * 1.4);
    if (tw.prevProp === name) return 1 - smooth(k * 2.2);
    return 0;
  }

  function drawClipboard() {
    const a = propAlpha('clipboard');
    if (a <= 0.01) return;
    const fr = propFrame();
    const c = J.local(fr.board, true);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(c.x, c.y);
    ctx.rotate(J.sgn * fr.board.rot);
    ctx.scale(J.sgn * s * (0.7 + 0.3 * a), s * (0.7 + 0.3 * a));
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // board
    ctx.fillStyle = BRICK; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    roundRect(-10, -12.5, 20, 25, 2.4); ctx.fill(); ctx.stroke();
    // paper
    ctx.fillStyle = '#fffdf8'; ctx.lineWidth = 1.1;
    roundRect(-7.6, -9.2, 15.2, 19.6, 0.8); ctx.fill(); ctx.stroke();
    // lines and a tick
    ctx.strokeStyle = 'rgba(28, 26, 25, 0.75)'; ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) { const y = -5 + i * 3.7; ctx.beginPath(); ctx.moveTo(-1.6, y); ctx.lineTo(5 - (i % 2) * 1.8, y); ctx.stroke(); }
    ctx.strokeStyle = BRICK_D; ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) { const y = -5 + i * 3.7; ctx.beginPath(); ctx.moveTo(-5.4, y); ctx.lineTo(-4.5, y + 0.9); ctx.lineTo(-3.1, y - 1); ctx.stroke(); }
    // clip
    ctx.fillStyle = '#8f8781'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
    roundRect(-4, -14.2, 8, 4, 1.3); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawPencil() {
    const a = propAlpha('clipboard');
    if (a <= 0.01) return;
    const h = J.haA;
    const ang = -0.95 * J.sgn;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(h.x, h.y); ctx.rotate(ang);
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * s;
    ctx.beginPath(); ctx.moveTo(0, -3.5 * s); ctx.lineTo(0, 5.5 * s); ctx.stroke();
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 1.2 * s;
    ctx.beginPath(); ctx.moveTo(0, -2.8 * s); ctx.lineTo(0, 3.8 * s); ctx.stroke();
    ctx.restore();
    dot(h, LW.hand * s);
  }

  function drawLaptop() {
    const a = propAlpha('laptop');
    if (a <= 0.01) return;
    const fr = propFrame();
    const base = J.local({ x: fr.laptop.x, y: 0 }, true);
    const mx = J.sgn * s, my = s;
    const sc = (0.75 + 0.25 * a) * LAP;
    const P = (x, y) => ({ x: base.x + x * mx * sc, y: base.y + y * my * sc });
    ctx.save();
    ctx.globalAlpha = a;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 2 * s;
    // base slab on the ground
    ctx.fillStyle = '#2f2b29';
    const b0 = P(-21, -0.4), b1 = P(21, -0.4), b2 = P(19.5, -3.6), b3 = P(-19.5, -3.6);
    ctx.beginPath(); ctx.moveTo(b0.x, b0.y); ctx.lineTo(b1.x, b1.y); ctx.lineTo(b2.x, b2.y); ctx.lineTo(b3.x, b3.y); ctx.closePath(); ctx.fill(); ctx.stroke();
    // lid, back side toward us, leaning a little
    const l0 = P(-18, -3.4), l1 = P(18, -3.4), l2 = P(21, -28), l3 = P(-15, -28);
    ctx.fillStyle = '#2a2624';
    ctx.beginPath(); ctx.moveTo(l0.x, l0.y); ctx.lineTo(l1.x, l1.y); ctx.lineTo(l2.x, l2.y); ctx.lineTo(l3.x, l3.y); ctx.closePath(); ctx.fill(); ctx.stroke();
    // a soft sheen along the top edge
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'; ctx.lineWidth = 1.2 * s;
    const e0 = P(-12.5, -25.8), e1 = P(18, -25.8);
    ctx.beginPath(); ctx.moveTo(e0.x, e0.y); ctx.lineTo(e1.x, e1.y); ctx.stroke();
    // >_ on the lid
    ctx.strokeStyle = BRICK_HI; ctx.lineWidth = 2 * s;
    const g0 = P(-3.4, -19.6), g1 = P(0.4, -16), g2 = P(-3.4, -12.4);
    ctx.beginPath(); ctx.moveTo(g0.x, g0.y); ctx.lineTo(g1.x, g1.y); ctx.lineTo(g2.x, g2.y); ctx.stroke();
    const u0 = P(2.6, -12.2), u1 = P(8.4, -12.2);
    const blinkOn = frozen || Math.floor(T * 2.2) % 2 === 0;
    if (blinkOn) { ctx.beginPath(); ctx.moveTo(u0.x, u0.y); ctx.lineTo(u1.x, u1.y); ctx.stroke(); }
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---------------------------------------------------------------- effects around him
  function headAxes() {
    const rotW = J.sgn * B.hrot;
    return { c: J.head, up: { x: Math.sin(rotW), y: -Math.cos(rotW) }, rt: { x: Math.cos(rotW), y: Math.sin(rotW) } };
  }

  function drawEffects(P) {
    const h = headAxes();
    const r = R * s;
    const pose = forced || tw.key;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const fx = P.fx || {};

    // "!" when startled or woken
    if (fx.mark > 0.01) {
      const sc = fx.mark;
      const px = h.c.x + J.sgn * r * 0.95, py = h.c.y - r * 1.75 - (P.hatLift || 0) * 0.3 * s;
      ctx.save();
      ctx.translate(px, py); ctx.rotate(0.18 * J.sgn); ctx.scale(sc, sc);
      ctx.strokeStyle = BRICK; ctx.fillStyle = BRICK; ctx.lineWidth = 3.6 * s;
      ctx.beginPath(); ctx.moveTo(0, -11 * s); ctx.lineTo(0, -1.5 * s); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 4.2 * s, 2.1 * s, 0, TAU); ctx.fill();
      ctx.restore();
      // shock lines
      ctx.strokeStyle = INK; ctx.lineWidth = 1.7 * s;
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 - J.sgn * (0.55 + i * 0.42) - Math.PI * (J.sgn < 0 ? 0 : 0);
        const ax = Math.cos(a) * J.sgn, ay = Math.sin(a);
        const r0 = r * 1.5, r1 = r * 1.85;
        ctx.globalAlpha = sc;
        ctx.beginPath();
        ctx.moveTo(h.c.x - ax * r0 * 0.9, h.c.y + ay * r0);
        ctx.lineTo(h.c.x - ax * r1 * 0.9, h.c.y + ay * r1);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // thinking dots
    if (pose.startsWith('think')) {
      const t = forced ? 3 : T - restT0;
      const side = bub.open ? (bub.side === 'left' ? 1 : -1) : -J.sgn;
      for (let i = 0; i < 3; i++) {
        const vis = forced ? 1 : smooth((((t - 0.7) % 2.6) - i * 0.38) / 0.18);
        if (t < 0.7 || vis <= 0) continue;
        const px = h.c.x + side * r * (0.95 + i * 0.36), py = h.c.y - r * (1.6 + i * 0.36);
        ctx.fillStyle = INK; ctx.globalAlpha = vis;
        ctx.beginPath(); ctx.arc(px, py, (1.5 + i * 0.55) * s, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    // sleep z's
    if (pose.startsWith('sleep')) {
      const t = forced ? 2.1 : T - restT0;
      for (let i = 0; i < 3; i++) {
        const age = ((t + i * 0.9) % 2.7) / 2.7;
        if (t + i * 0.9 < 0.9) continue;
        const sz = (3.4 + age * 4.2) * s;
        const px = h.c.x - J.sgn * r * (0.55 + age * 0.9) + Math.sin(age * 5 + i) * 3 * s;
        const py = h.c.y - r * (1.35 + age * 1.6);
        ctx.globalAlpha = Math.sin(Math.PI * age) * 0.9;
        ctx.strokeStyle = INK; ctx.lineWidth = 1.7 * s;
        ctx.beginPath();
        ctx.moveTo(px - sz / 2, py - sz / 2); ctx.lineTo(px + sz / 2, py - sz / 2);
        ctx.lineTo(px - sz / 2, py + sz / 2); ctx.lineTo(px + sz / 2, py + sz / 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // wave arcs near the raised hand
    if (pose.endsWith('wave') || pose === 'wave') {
      const t = forced ? 0.1 : T - (emote ? emote.t0 : 0);
      const hnd = J.haA;
      const ph = Math.sin(t * TAU * 2.4);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6 * s;
      for (let i = 0; i < 2; i++) {
        const sd = i ? 1 : -1;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(hnd.x, hnd.y + 2 * s, (7 + i * 0.5) * s, -Math.PI / 2 + sd * 0.55 - 0.32 + ph * 0.08, -Math.PI / 2 + sd * 0.55 + 0.32 + ph * 0.08);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // calling: sound arcs in front of the mouth
    if (pose.endsWith('call')) {
      const t = T - (emote ? emote.t0 : 0);
      const mx = h.c.x + J.sgn * r * 1.15, my = h.c.y + r * 0.45;
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6 * s;
      for (let i = 0; i < 3; i++) {
        const k = ((t * 1.6 + i / 3) % 1);
        ctx.globalAlpha = Math.sin(Math.PI * k) * 0.85;
        const rr = (4 + k * 9) * s;
        ctx.beginPath();
        if (J.sgn > 0) ctx.arc(mx, my, rr, -0.6, 0.6); else ctx.arc(mx, my, rr, Math.PI - 0.6, Math.PI + 0.6);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // muzzle flash and "))" after a shot
    if (flash && T - flash.t < 0.55) {
      const age = T - flash.t;
      if (age < 0.1) {
        ctx.strokeStyle = BRICK_HI; ctx.lineWidth = 2 * s;
        for (let i = 0; i < 5; i++) {
          const a = flash.ang + (i - 2) * 0.55;
          const r0 = 3 * s, r1 = (7 + 3 * (1 - age / 0.1)) * s;
          ctx.beginPath(); ctx.moveTo(flash.x + Math.cos(a) * r0, flash.y + Math.sin(a) * r0); ctx.lineTo(flash.x + Math.cos(a) * r1, flash.y + Math.sin(a) * r1); ctx.stroke();
        }
      }
      ctx.strokeStyle = BRICK; ctx.lineWidth = 1.8 * s;
      ctx.globalAlpha = 1 - smooth((age - 0.3) / 0.25);
      const bx = J.haA.x - J.sgn * 2 * s, by = J.haA.y + 9 * s;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        const cx = bx + J.sgn * (5 + i * 3.4) * s;
        if (J.sgn > 0) ctx.arc(cx - 3 * s, by, 3 * s, -0.8, 0.8); else ctx.arc(cx + 3 * s, by, 3 * s, Math.PI - 0.8, Math.PI + 0.8);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------- particles
  function targetPoint(el) {
    if (typeof el === 'number') return { x: el, y: ground - 200 * s, w: 0, h: 0 };
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2 - fl, y: r.top + r.height / 2 - ft, w: r.width, h: r.height };
  }

  function spawnBurst(a) {
    const from = { x: J.haA.x, y: J.haA.y };
    const d = { x: J.haA.x - J.elA.x, y: J.haA.y - J.elA.y }, l = Math.hypot(d.x, d.y) || 1;
    from.x += d.x / l * 5 * s; from.y += d.y / l * 5 * s;
    flash = { t: T, x: from.x, y: from.y, ang: Math.atan2(d.y, d.x) };
    const n = 18;
    const spreadX = Math.min(26, (a.w || 60) * 0.18), spreadY = Math.min(10, (a.h || 30) * 0.22);
    for (let i = 0; i < n; i++) {
      const tx = a.tx + rnd(-spreadX, spreadX), ty = a.ty + rnd(-spreadY, spreadY);
      const mxp = (from.x + tx) / 2, myp = (from.y + ty) / 2;
      const dx = tx - from.x, dy = ty - from.y, dl = Math.hypot(dx, dy) || 1;
      const bend = rnd(-22, 22) * s;
      parts.push({
        x0: from.x, y0: from.y, x1: tx, y1: ty,
        cx: mxp - dy / dl * bend, cy: myp + dx / dl * bend,
        t0: T + i * 0.011 + rnd(0, 0.03), dur: rnd(0.2, 0.28),
        size: rnd(2.4, 4.4) * Math.max(s, 0.85), color: SPARK_COLORS[i % SPARK_COLORS.length], owner: a,
      });
    }
  }

  function stepParticles(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      if (T - p.t0 >= p.dur) {
        parts.splice(i, 1);
        if (p.owner && !p.owner.hitT) {
          p.owner.hitT = T;
          rings.push({ x: p.x1, y: p.y1, t: T });
          if (p.owner.resolve && !p.owner.done) { p.owner.done = true; p.owner.resolve(true); }
        }
        for (let k = 0; k < 3; k++) {
          const ang = rnd(0, TAU), sp = rnd(60, 230);
          sparks.push({ x: p.x1, y: p.y1, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 60, t: T, life: rnd(0.32, 0.6), size: rnd(1.6, 3.2), color: p.color });
        }
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      if (T - p.t > p.life) { sparks.splice(i, 1); continue; }
      p.vy += 520 * dt; p.vx *= Math.exp(-dt * 2.2);
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (let i = rings.length - 1; i >= 0; i--) if (T - rings[i].t > 0.3) rings.splice(i, 1);
  }

  function drawParticles() {
    for (const p of parts) {
      const u = (T - p.t0) / p.dur;
      if (u < 0) continue;
      for (let g = 2; g >= 0; g--) {
        const v = clamp(u - g * 0.07, 0, 1);
        const e = v * v * (1.6 - 0.6 * v);
        const ix = (1 - e) * (1 - e) * p.x0 + 2 * (1 - e) * e * p.cx + e * e * p.x1;
        const iy = (1 - e) * (1 - e) * p.y0 + 2 * (1 - e) * e * p.cy + e * e * p.y1;
        ctx.globalAlpha = g === 0 ? 1 : g === 1 ? 0.45 : 0.2;
        ctx.fillStyle = p.color;
        const sz = p.size * (g === 0 ? 1 : 0.8);
        ctx.fillRect(Math.round(ix - sz / 2), Math.round(iy - sz / 2), Math.round(sz), Math.round(sz));
      }
    }
    for (const p of sparks) {
      const k = 1 - (T - p.t) / p.life;
      ctx.globalAlpha = clamp(k * 1.4, 0, 1);
      ctx.fillStyle = p.color;
      const sz = Math.max(1, p.size * (0.5 + 0.5 * k));
      ctx.fillRect(Math.round(p.x - sz / 2), Math.round(p.y - sz / 2), Math.round(sz), Math.round(sz));
    }
    for (const r of rings) {
      const k = (T - r.t) / 0.3;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = BRICK_HI; ctx.lineWidth = 2.2 * (1 - k) + 0.6;
      ctx.beginPath(); ctx.arc(r.x, r.y, 4 + k * 20, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- snow on the ambient canvas
  function newFlake(anywhere) {
    const small = Math.random() < 0.22;
    return {
      x: Math.random() * VW, y: anywhere ? Math.random() * VH : rnd(-40, -6),
      r: small ? rnd(1.2, 1.7) : rnd(2.3, 4.2), vy: rnd(13, 30), ph: rnd(0, TAU), sw: rnd(4, 11), sf: rnd(0.35, 0.9), vx: 0, passed: false,
    };
  }
  function initSnow() {
    const n = Math.round(clamp((VW * VH) / 17000, 26, 95));
    snowS.flakes = Array.from({ length: n }, () => newFlake(true));
    const nc = Math.ceil(VW / snowS.cell) + 2;
    const old = snowS.cols;
    snowS.cols = new Uint8Array(nc);
    if (old) snowS.cols.set(old.subarray(0, Math.min(old.length, nc)));
    else {
      const piles = Math.round(VW / 70);
      for (let i = 0; i < piles; i++) {
        const c = Math.floor(Math.random() * nc), amt = Math.floor(rnd(1, 10));
        for (let k = 0; k < amt; k++) addSnow(c);
      }
    }
  }
  function addSnow(c) {
    const H = snowS.cols;
    if (!H || c < 0 || c >= H.length) return;
    let i = c;
    for (let guard = 0; guard < 40; guard++) {
      const l = i > 0 ? H[i - 1] : 255, r = i < H.length - 1 ? H[i + 1] : 255;
      const lowL = H[i] > l, lowR = H[i] > r;
      if (!lowL && !lowR) break;
      if (lowL && lowR) i += l < r ? -1 : l > r ? 1 : Math.random() < 0.5 ? -1 : 1;
      else i += lowL ? -1 : 1;
    }
    if (H[i] < 4) H[i]++;
  }
  function meltSnow() {
    const H = snowS.cols;
    if (!H) return;
    for (let tries = 0; tries < 30; tries++) {
      const i = Math.floor(Math.random() * H.length);
      if (H[i] > 0 && (i === 0 || H[i] >= H[i - 1]) && (i === H.length - 1 || H[i] >= H[i + 1])) { H[i]--; return; }
    }
  }
  function kickSnow() {
    // he walks through the drifts and scatters them
    if (!snowS.cols || ch.gw < 0.5) return;
    if (ch.kick < 9 * s) return;
    ch.kick = 0;
    const H = snowS.cols;
    const vx = fl + ch.x;
    const c0 = Math.floor((vx - 9 * s) / snowS.cell), c1 = Math.floor((vx + 9 * s) / snowS.cell);
    let found = false;
    for (let c = c0; c <= c1; c++) if (c >= 0 && c < H.length && H[c] > 0) { H[c]--; found = true; }
    if (found) {
      for (let k = 0; k < 3; k++) snowS.kicks.push({ x: vx + rnd(-6, 6), y: gV - rnd(2, 6), vx: -ch.m * rnd(30, 90) + rnd(-20, 20), vy: -rnd(70, 150), t: T, life: rnd(0.5, 0.9), r: rnd(1.1, 2) });
    }
  }

  function snowStep(dt) {
    if (!snowS.cols) return;
    if (snowS.on) {
      for (const f of snowS.flakes) {
        f.y += f.vy * dt;
        f.x += (Math.sin(T * f.sf + f.ph) * f.sw * 0.35 + f.vx) * dt;
        f.vx *= Math.exp(-dt * 1.2);
        if (!f.passed && f.y >= gV - 2 - f.r) {
          if (Math.random() < 0.3) {
            addSnow(Math.floor(f.x / snowS.cell));
            Object.assign(f, newFlake(false));
            continue;
          }
          f.passed = true;
        }
        if (f.y > VH + 8 || f.x < -20 || f.x > VW + 20) Object.assign(f, newFlake(false));
      }
      snowS.nextGust -= dt;
      if (snowS.nextGust <= 0 && !reduced) {
        snowS.nextGust = rnd(10, 22);
        const dir = Math.random() < 0.65 ? 1 : -1;
        const top = Math.max(8, gV - 170 * s), bottom = gV - 36 * s;
        snowS.gusts.push({ x: dir > 0 ? -120 : VW + 120, y: rnd(top, bottom), dir, v: rnd(950, 1250) });
      }
    }
    for (let i = snowS.gusts.length - 1; i >= 0; i--) {
      const g = snowS.gusts[i];
      g.x += g.dir * g.v * dt;
      for (const f of snowS.flakes) if (Math.abs(f.y - g.y) < 46 && Math.abs(f.x - g.x) < 60) f.vx += g.dir * 130 * dt * 8;
      if ((g.dir > 0 && g.x > VW + 160) || (g.dir < 0 && g.x < -160)) snowS.gusts.splice(i, 1);
    }
    snowS.nextMelt -= dt;
    if (snowS.nextMelt <= 0) { snowS.nextMelt = snowS.on ? rnd(1.5, 3.5) : rnd(0.4, 0.9); meltSnow(); }
    kickSnow();
    for (let i = snowS.kicks.length - 1; i >= 0; i--) {
      const k = snowS.kicks[i];
      if (T - k.t > k.life) { snowS.kicks.splice(i, 1); continue; }
      k.vy += 420 * dt; k.x += k.vx * dt; k.y += k.vy * dt;
    }
  }

  function renderSnow() {
    if (!actx || !snowS.cols) return;
    actx.setTransform(dpr, 0, 0, dpr, 0, 0);
    actx.clearRect(0, 0, VW, VH);
    // the ground line, full width
    const gy = Math.round(gV);
    actx.fillStyle = RULE;
    actx.fillRect(0, gy - 1, VW, 2);
    // drifts on it: sandpile columns (neighbours differ by at most one cell), drawn as
    // little 45-degree peaks through the column centres, white with a soft outline
    const H = snowS.cols, cs = snowS.cell, base = gy - 1;
    actx.beginPath();
    for (let c = 0; c < H.length; c++) {
      if (!H[c] || (c > 0 && H[c - 1])) continue;
      let e = c;
      while (e + 1 < H.length && H[e + 1]) e++;
      actx.moveTo((c + 0.5 - H[c]) * cs, base);
      for (let i = c; i <= e; i++) actx.lineTo((i + 0.5) * cs, base - H[i] * cs);
      actx.lineTo((e + 0.5 + H[e]) * cs, base);
    }
    actx.fillStyle = DRIFT_FILL; actx.fill();
    actx.strokeStyle = DRIFT_EDGE; actx.lineWidth = 1; actx.lineJoin = 'miter';
    actx.stroke();
    // flakes
    if (snowS.on) {
      actx.beginPath();
      for (const f of snowS.flakes) if (f.r >= 2) { actx.moveTo(f.x + f.r, f.y); actx.arc(f.x, f.y, f.r, 0, TAU); }
      actx.fillStyle = FLAKE_FILL; actx.fill();
      actx.strokeStyle = FLAKE_EDGE; actx.lineWidth = 1; actx.stroke();
      actx.beginPath();
      for (const f of snowS.flakes) if (f.r < 2) { actx.moveTo(f.x + f.r, f.y); actx.arc(f.x, f.y, f.r, 0, TAU); }
      actx.fillStyle = FLAKE_DOT; actx.fill();
    }
    for (const k of snowS.kicks) {
      actx.globalAlpha = clamp(1 - (T - k.t) / k.life, 0, 1);
      actx.fillStyle = '#fffdfa'; actx.strokeStyle = FLAKE_EDGE;
      actx.beginPath(); actx.arc(k.x, k.y, k.r, 0, TAU); actx.fill(); actx.stroke();
    }
    actx.globalAlpha = 1;
    // brick wind gusts
    actx.lineCap = 'round'; actx.lineWidth = 3;
    for (const g of snowS.gusts) {
      const lens = [30, 25, 20], alphas = [1, 0.62, 0.32];
      for (let i = 0; i < 3; i++) {
        const x = g.x - g.dir * i * 38, y = g.y + i * 7.5;
        actx.globalAlpha = alphas[i];
        actx.strokeStyle = BRICK;
        actx.beginPath(); actx.moveTo(x, y); actx.lineTo(x - g.dir * lens[i], y); actx.stroke();
      }
    }
    actx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- bubble + hit target
  function measureBubble() {
    if (!bubble) return;
    bub.w = bubble.offsetWidth; bub.h = bubble.offsetHeight;
  }

  // natural size first (as wide as the page's CSS allows), then narrowed to the room beside his head
  function measureNatural() {
    if (!bubble) return;
    bub.maxW = 0;
    bubble.style.maxWidth = '';
    measureBubble();
    bub.natW = bub.w;
  }

  function placeBubble() {
    if (!bubble || !bub.open || !J.head) return;
    const hx = J.head.x, hy = J.head.y, r = R * s;
    const reachR = hx + r * 1.3 + 14, reachL = hx - r * 1.3 - 14;
    const roomR = W - 4 - reachR, roomL = reachL - 4;
    const need = bub.natW || bub.w;
    const enough = (sd) => (sd === 'right' ? roomR : roomL) >= Math.min(need, 170);
    let side = bub.side;
    if (!side || !enough(side)) side = roomR >= need ? 'right' : roomL >= need ? 'left' : roomR >= roomL ? 'right' : 'left';
    const room = Math.floor((side === 'right' ? roomR : roomL) / 8) * 8;
    const maxW = need > room ? Math.max(132, room) : 0;
    if (maxW !== bub.maxW) {
      bub.maxW = maxW;
      bubble.style.maxWidth = maxW ? maxW + 'px' : '';
      measureBubble();
    }
    let left = side === 'right' ? reachR : reachL - bub.w;
    left = clamp(left, 4, Math.max(4, W - bub.w - 4));
    const tailAt = hy - r * 0.42;
    let top = tailAt - bub.h + 20;
    top = clamp(top, Math.min(4, ground - bub.h), Math.max(4, ground - bub.h - 6));
    const tail = clamp(tailAt - top, 16, bub.h - 14);
    const L1 = Math.round(left), T1 = Math.round(top), Ta = Math.round(tail);
    if (side !== bub.side) { bub.side = side; bubble.dataset.side = side; }
    if (L1 !== bub.left) { bub.left = L1; bubble.style.left = L1 + 'px'; }
    if (T1 !== bub.top) { bub.top = T1; bubble.style.top = T1 + 'px'; }
    if (Ta !== bub.tail) { bub.tail = Ta; bubble.style.setProperty('--tail-y', Ta + 'px'); }
  }

  function placeHit() {
    if (!hit || !J.head) return;
    const r = R * s;
    const l = Math.round(Math.min(J.head.x - r * 1.25, ch.x - 18 * s));
    const w = Math.round(Math.max(J.head.x + r * 1.25, ch.x + 18 * s) - l);
    const t = Math.round(J.head.y - r * 1.5 - (cur.hatLift || 0) * 0);
    const h = Math.round(ground - t);
    if (l !== hitBox.l) { hitBox.l = l; hit.style.left = l + 'px'; }
    if (t !== hitBox.t) { hitBox.t = t; hit.style.top = t + 'px'; }
    if (w !== hitBox.w) { hitBox.w = w; hit.style.width = w + 'px'; }
    if (h !== hitBox.h) { hitBox.h = h; hit.style.height = h + 'px'; }
  }

  function renderOptions(options) {
    if (!optsEl) return;
    optsEl.replaceChildren();
    for (const o of options || []) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bubble__opt';
      b.textContent = o.label;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        lastAct = T;
        try { if (o.onPick) o.onPick(); } catch (err) { console.error(err); }
      });
      optsEl.appendChild(b);
    }
    optsEl.hidden = !(options && options.length);
  }

  function say(text, { ms = 4200, options = [], talk = false } = {}) {
    if (!bubble || !textEl || dead) return;
    sayAuto(text, '', ms, options, talk);
  }

  function sayAuto(text, kind, ms = 4200, options = [], talk = false) {
    if (!bubble || !textEl) return;
    textEl.textContent = String(text == null ? '' : text);
    renderOptions(options);
    bub.kind = kind;
    bub.open = true;
    bub.talk = !!talk;
    talkOpen = !!talk;
    bub.until = talk || !(ms > 0) ? Infinity : T + ms / 1000;
    bub.speakUntil = T + clamp(String(text || '').length * 0.05, 0.5, 3.4);
    bubble.hidden = false;
    bubble.classList.remove('is-open');
    void bubble.offsetWidth; // restart the pop-in animation
    bubble.classList.add('is-open');
    bubble.classList.toggle('is-talk', !!talk);
    bub.side = ''; bub.left = NaN; bub.top = NaN; bub.tail = NaN;
    measureNatural();
    if (talk) { lastAct = T; if (rest !== 'stand') { rest = 'stand'; } makeRoom(); }
    clearTimeout(bub.timer);
    if (reduced) {
      if (bub.until < Infinity) bub.timer = setTimeout(hush, ms);
      renderStill();
    } else placeBubble();
  }

  // a menu needs space next to his head: on a narrow stage he steps aside first
  function makeRoom() {
    if (forced || action) return;
    const r = R * s, need = Math.min(bub.natW || bub.w, 300) + r * 1.3 + 24;
    const roomR = W - ch.x - 4, roomL = ch.x - 4;
    if (roomR >= need || roomL >= need) return;
    const x = roomR >= roomL ? Math.max(minX(), W - need - 2) : Math.min(maxX(), need + 2);
    const goal = clamp(roomR >= roomL ? Math.min(ch.x, x) : Math.max(ch.x, x), minX(), maxX());
    if (reduced) ch.x = goal; else autoX = goal;
  }

  function hush() {
    if (!bubble) return;
    clearTimeout(bub.timer);
    bub.open = false; bub.talk = false; bub.kind = ''; talkOpen = false;
    bubble.classList.remove('is-open', 'is-talk');
    bubble.hidden = true;
    if (optsEl) optsEl.replaceChildren();
    if (reduced) renderStill();
  }

  // ---------------------------------------------------------------- input
  function onPointerMove(e) {
    if (e.pointerType === 'touch') return;
    const now = performance.now();
    const wasOut = !ptr.in;
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.in = true;
    wake();
    if (wasOut && emote && emote.name === 'call') { emote = null; if (bub.kind === 'call') hush(); }
    const h = ptr.hist;
    h.push([now, e.clientX, e.clientY]);
    while (h.length && now - h[0][0] > 110) h.shift();
    if (h.length >= 3 && !reduced && !forced) {
      let path = 0;
      for (let i = 1; i < h.length; i++) path += Math.hypot(h[i][1] - h[i - 1][1], h[i][2] - h[i - 1][2]);
      const span = Math.max(16, now - h[0][0]);
      const speed = path / span * 1000;
      const nearX = Math.abs(e.clientX - (fl + ch.x)) < 430, nearY = Math.abs(e.clientY - (ft + ground - 70 * s)) < 380;
      if (speed > 2600 && path > 170 && nearX && nearY && T - lastStartle > STARTLE_EVERY && !action && !talkOpen && rest === 'stand' && effectiveActivity() === 'idle') {
        lastStartle = T;
        startEmote('startle', 0.95);
        sayAuto(L().startle, 'startle', 2600);
        h.length = 0;
      }
    }
  }
  function onPointerDown() { wake(); }
  function onKey(e) {
    wake();
    if (e.key === 'Escape' && bub.open && bub.talk) hush();
  }
  function onLeave(e) {
    if (!ptr.in || isTouch()) return;
    ptr.in = false;
    ptr.leftAt = T;
    followOn = false;
    if (reduced || forced || action || talkOpen || rest !== 'stand' || effectiveActivity() !== 'idle') return;
    const x = e && typeof e.clientX === 'number' ? e.clientX : ptr.x;
    const y = e && typeof e.clientY === 'number' ? e.clientY : ptr.y;
    const dir = x - fl < ch.x ? -1 : 1;
    face(dir);
    if (!(y <= 8 && Math.abs(x - (fl + ch.x)) < 120)) autoX = clamp(ch.x + dir * 54 * s, minX(), maxX());
    startEmote('call', 3.4);
    sayAuto(L().comeBack, 'call', 3600);
  }
  function onDocOut(e) { if (!e.relatedTarget && !e.toElement) onLeave(e); }
  function onHit(e) {
    e.preventDefault();
    wake();
    try { onTalk && onTalk(); } catch (err) { console.error(err); }
  }
  function onVisibility() {
    tabHidden = document.visibilityState === 'hidden';
    if (tabHidden) { if (raf) cancelAnimationFrame(raf); raf = 0; }
    else { last = performance.now(); schedule(); }
  }
  function onResize() { measure(); if (reduced) renderStill(); }

  // ---------------------------------------------------------------- frame
  function stepAll(dt) {
    T += dt;
    if (T - lastMeasure > 1) measure();
    behave();
    locomote(dt);
    timelines();
    stepParticles(dt);
    if (actx && dt > 0) snowStep(dt);
  }

  function drawAll() {
    const k = blendPose();
    const P = overlay();
    solve(P, k);
    B.sitting = P.sit > 0.5;
    toField(P);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, FH);
    if (!actx) { ctx.fillStyle = RULE; ctx.fillRect(0, ground, W, 2); }
    if (onScreen) {
      drawCharacter(P);
      drawEffects(P);
      drawParticles();
    }
    if (actx) renderSnow();
    placeBubble();
    placeHit();
  }

  function loop(now) {
    raf = 0;
    if (dead) return;
    let dt = (now - last) / 1000;
    last = now;
    if (!(dt > 0)) dt = 0;
    dt = Math.min(dt, 0.05);
    if (frozen) dt = 0;
    stepAll(dt);
    drawAll();
    schedule();
  }
  function schedule() {
    if (!raf && !dead && !reduced && !tabHidden) raf = requestAnimationFrame(loop);
  }

  function renderStill() {
    if (dead) return;
    behave();
    const p = composePose(tw.key);
    from = { ...p }; to = p; cur = { ...p }; tw.t0 = T - 10;
    drawAll();
  }

  // ---------------------------------------------------------------- debug
  function forcedEmote() {
    if (forced === 'wave' || forced === 'talk' || forced === 'startle') return forced;
    return null;
  }
  function forcedTimeline() {
    if (forced === 'cheer') return cheerAt(0.3);
    if (forced === 'startle') return startleAt(0.24);
    return null;
  }
  function debugPose(name) {
    if (!name) {
      forced = null;
      snapPose(effectiveActivity() === 'type' ? 'type' : 'idle');
      if (reduced) renderStill();
      return;
    }
    if (action) finishAction(false);
    emote = null; autoX = null; ch.vel = 0;
    forced = name;
    blinkAt = T + 1e6;
    const map = { walk: 'idle', run: 'idle', wave: 'idle+wave', talk: 'idle+talk', startle: 'idle+startle', cheer: 'cheer', aim: 'aim', think: 'think', sleep: 'sleep', read: 'read', type: 'type', idle: 'idle' };
    const key = map[name] || 'idle';
    if (name === 'walk') ch.phase = 0.06;
    if (name === 'run') ch.phase = 0.43;
    if (name === 'think' || name === 'sleep') restT0 = T - 3;
    ch.gw = name === 'walk' || name === 'run' ? 1 : 0;
    ch.run = name === 'run' ? 1 : 0;
    ch.fs = ch.m;
    snapPose(key);
    if (reduced) drawAll();
  }

  // ---------------------------------------------------------------- public API
  function goTo(target) {
    return new Promise((resolve) => {
      if (dead) { resolve(false); return; }
      if (action) finishAction(false);
      wake(); autoX = null;
      let x;
      if (typeof target === 'number') x = target;
      else if (target && target.getBoundingClientRect) {
        const tp = targetPoint(target);
        const off = clamp(tp.w * 0.62, 50, 115) * s;
        const from = Math.abs(tp.x - ch.x) < 4 ? -ch.m : Math.sign(ch.x - tp.x);
        x = tp.x + from * off;
        if (x < minX() || x > maxX()) x = tp.x - from * off;
      } else { resolve(false); return; }
      x = clamp(x, minX(), maxX());
      if (forced) { resolve(false); return; }
      if (reduced) { face(Math.sign(x - ch.x) || ch.m); ch.x = x; renderStill(); resolve(true); return; }
      if (Math.abs(x - ch.x) < 1) { resolve(true); return; }
      action = { type: 'move', x, run: Math.abs(x - ch.x) > 150 * s, resolve };
    });
  }

  function fireAt(el) {
    return new Promise((resolve) => {
      if (dead || !el) { resolve(false); return; }
      if (action) finishAction(false);
      wake(); autoX = null;
      const tp = targetPoint(el);
      face(Math.sign(tp.x - ch.x) || ch.m);
      if (reduced) {
        action = { type: 'fire', t0: T, tx: tp.x, ty: tp.y, w: tp.w, h: tp.h, fired: true, hitT: T, resolve: null, done: true };
        renderStill();
        resolve(true);
        setTimeout(() => { if (action && action.type === 'fire') { action = null; renderStill(); } }, 900);
        return;
      }
      action = { type: 'fire', t0: T, tx: tp.x, ty: tp.y, w: tp.w, h: tp.h, fired: false, hitT: 0, resolve };
    });
  }

  function cheer() {
    return new Promise((resolve) => {
      if (dead) { resolve(false); return; }
      if (action) finishAction(false);
      wake(); autoX = null;
      if (reduced) {
        action = { type: 'cheer', t0: T, resolve: null, done: true };
        renderStill();
        setTimeout(() => { if (action && action.type === 'cheer') { action = null; renderStill(); } resolve(true); }, 1200);
        return;
      }
      action = { type: 'cheer', t0: T, resolve };
    });
  }

  function setActivity(name) {
    userAct = name === 'read' || name === 'type' ? name : 'idle';
    wake();
    if (reduced) renderStill();
  }

  function snow(on) {
    const next = on === undefined ? !snowS.on : !!on;
    snowS.on = next && !!actx;
    if (!snowS.on) snowS.gusts.length = 0;
    else if (snowS.flakes.length === 0) initSnow();
    if (reduced && actx) renderSnow();
    return snowS.on;
  }

  function destroy() {
    dead = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('wheel', onPointerDown);
    window.removeEventListener('touchstart', onPointerDown);
    window.removeEventListener('resize', onResize);
    document.documentElement.removeEventListener('mouseleave', onLeave);
    document.removeEventListener('mouseout', onDocOut);
    document.removeEventListener('visibilitychange', onVisibility);
    if (hit) hit.removeEventListener('click', onHit);
    if (ro) ro.disconnect();
    if (io) io.disconnect();
    clearTimeout(bub.timer);
    clearTimeout(greetTimer);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (actx) { actx.setTransform(1, 0, 0, 1, 0, 0); actx.clearRect(0, 0, ambient.width, ambient.height); }
    if (bubble) { bubble.hidden = true; bubble.classList.remove('is-open', 'is-talk'); }
  }

  // ---------------------------------------------------------------- start
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('keydown', onKey);
  window.addEventListener('wheel', onPointerDown, { passive: true });
  window.addEventListener('touchstart', onPointerDown, { passive: true });
  window.addEventListener('resize', onResize);
  document.documentElement.addEventListener('mouseleave', onLeave);
  document.addEventListener('mouseout', onDocOut);
  document.addEventListener('visibilitychange', onVisibility);
  if (hit) hit.addEventListener('click', onHit);
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { measure(); if (reduced) renderStill(); }) : null;
  if (ro) { ro.observe(field); ro.observe(stage); }
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => { onScreen = es.some((x) => x.isIntersecting); }) : null;
  if (io) io.observe(field);

  measure();
  snapPose(effectiveActivity() === 'type' ? 'type' : 'idle');
  if (reduced) {
    if (actx) {
      // a still winter: some flakes in the air, drifts on the ground, nothing moves
      snowS.flakes = snowS.flakes.slice(0, Math.ceil(snowS.flakes.length * 0.6));
    }
    renderStill();
  } else {
    last = performance.now();
    schedule();
  }
  const greetTimer = setTimeout(() => {
    if (dead || forced || bub.open) return;
    lastHi = T;
    if (!reduced && !isPhone() && rest === 'stand' && !action) startEmote('wave', 1.9);
    sayAuto(L().hi, 'hi', 4200);
  }, reduced ? 300 : 700);

  return {
    say, hush, goTo, fireAt, setActivity, cheer, snow, wake,
    destroy,
    debug: {
      pose: debugPose,
      freeze(on) {
        frozen = on === undefined ? !frozen : !!on;
        if (!frozen) last = performance.now();
        return frozen;
      },
    },
  };
}
