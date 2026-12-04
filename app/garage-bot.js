import { COLORS, OPTIONS, cleanLook, light } from './looks.js';
import META from './hero-meta.json.js';
import BODIES from './bot-bodies.json.js';

const NS = 'http://www.w3.org/2000/svg';
const INK = '#171412';
const ASSETS = '/grocery-bot-lobby-designs/static/hero/';
const FRAME = META.bot;
const suffix = shape => shape === 'bean' ? '' : `-${shape}`;
const bodySprite = ({ shape, color }) => `${ASSETS}bot-body${suffix(shape)}-${color}.webp`;
const basketSprite = shape => `${ASSETS}bot-basket${suffix(shape)}.webp`;
const sprites = new Map();

function loadSprite(src) {
  if (!sprites.has(src)) {
    const img = new Image();
    img.src = src;
    sprites.set(src, img.decode().then(() => true, () => { sprites.delete(src); return false; }));
  }
  return sprites.get(src);
}

export function warmBotBodies(look) {
  for (const shape of OPTIONS.shape) {
    loadSprite(bodySprite({ ...look, shape }));
    loadSprite(basketSprite(shape));
  }
}

const EYE = { w: 4.7, h: 7, gap: 4.2 };
const REST = { x: 0, y: 0, w: EYE.w, h: EYE.h, rot: 0, arc: 0, top: 0, bottom: 0, tilt: 0, size: 1 };

const MOODS = {
  neutral: {},
  happy: { both: { arc: 1, y: -.7 }, body: { sy: 1.02 } },
  laugh: { both: { arc: 1, y: -.9, w: 5 }, body: { bounce: 1 } },
  surprised: { both: { w: 5.3, h: 7.9, y: -.6 }, body: { sy: 1.05 } },
  excited: { both: { w: 5.2, h: 7.8, y: -.5 }, body: { bounce: 1, sy: 1.03 } },
  thinking: { left: { h: 6.4, top: .22, tilt: 10 }, right: { h: 7.3 }, gaze: [-.85, -.9], body: { lean: -3 } },
  sleepy: { both: { top: .56, y: .5 }, left: { tilt: -14 }, right: { tilt: 14 }, body: { sy: .97, breath: .6 } },
  asleep: { both: { top: .8, y: .6 }, body: { sy: .95, breath: .4 } },
  wink: { right: { arc: 1, y: -.5 }, left: { size: 1.06 } },
  proud: { both: { bottom: .3, y: -.6, w: 5 }, left: { tilt: -8 }, right: { tilt: 8 }, gaze: [.2, -.55], body: { sy: 1.04, lean: 2 } },
  determined: { both: { top: .3, y: .2 }, left: { tilt: 24 }, right: { tilt: -24 }, body: { lean: -3, sy: .98 } },
  curious: { left: { size: 1.14, y: -.3 }, right: { size: .88 }, body: { lean: 5 } },
  shy: { both: { arc: 1, y: .2 }, gaze: [-.6, .6], body: { lean: -4, sy: .97 } },
};

const spring = (value, k = 260, d = 24) => ({ v: value, t: value, vel: 0, k, d });
function step(s, dt) {
  const a = s.k * (s.t - s.v) - s.d * s.vel;
  s.vel += a * dt;
  s.v += s.vel * dt;
}
const settle = s => { s.v = s.t; s.vel = 0; };

function svg(tag, attrs = {}, parent) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (parent) parent.append(node);
  return node;
}

export function createGarageBot(host, { look: rawLook, reduced = false, onPoke, label = 'Poke the bot' }) {
  // Keep the scene's floor position and scale fixed; each silhouette has its own render crop.
  const crop = FRAME.crop;
  const cw = crop[2] - crop[0], ch = crop[3] - crop[1];
  const base = [FRAME.base[0] - crop[0], FRAME.base[1] - crop[1]];
  let geometry = null, botFace;

  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'gbot';
  el.setAttribute('aria-label', label);
  el.style.setProperty('--ar', `${cw} / ${ch}`);
  const sh = FRAME.shadow;
  const shadow = new Image();
  shadow.alt = '';
  shadow.className = 'gbot-shadow';
  shadow.decoding = 'async';
  shadow.draggable = false;
  shadow.src = `${ASSETS}bot-shadow.webp`;
  const body = document.createElement('span');
  body.className = 'gbot-body';
  const bodyImg = new Image();
  bodyImg.alt = '';
  bodyImg.decoding = 'async';
  bodyImg.draggable = false;
  const face = svg('svg', { class: 'gbot-face', viewBox: `0 0 ${cw} ${ch}`, 'aria-hidden': 'true' });
  const basket = new Image();
  basket.alt = '';
  basket.className = 'gbot-basket';
  basket.decoding = 'async';
  basket.draggable = false;
  body.append(bodyImg, face);
  el.append(shadow, body, basket);
  if (host) host.append(el);
  const origin = `${(base[0] / cw) * 100}% ${(base[1] / ch) * 100}%`;
  body.style.transformOrigin = origin;
  Object.assign(shadow.style, {
    left: `${((sh[0] - crop[0]) / cw) * 100}%`, top: `${((sh[1] - crop[1]) / ch) * 100}%`,
    width: `${((sh[2] - sh[0]) / cw) * 100}%`, height: `${((sh[3] - sh[1]) / ch) * 100}%`,
    transformOrigin: `${((FRAME.base[0] - sh[0]) / (sh[2] - sh[0])) * 100}% ${((FRAME.base[1] - sh[1]) / (sh[3] - sh[1])) * 100}%`,
  });

  const uid = Math.random().toString(36).slice(2, 7);
  const params = [-1, 1].map(() => Object.fromEntries(Object.entries(REST).map(([k, v]) => [k, spring(v, k === 'arc' ? 200 : 300, k === 'arc' ? 26 : 22)])));
  const faces = [];
  let faceCount = 0;

  function buildFace(root, { matrix, halfGap: gap, unit, ink = null }) {
    const id = `${uid}${faceCount++}`;
    const defs = svg('defs', {}, root);
    const grad = (gid, stops) => {
      const g = svg('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      for (const [offset, color, opacity = 1] of stops) svg('stop', { offset, 'stop-color': color, 'stop-opacity': opacity }, g);
    };
    grad(`gbw${id}`, [[0, '#ffffff'], [.62, '#f7f3ee'], [1, '#e2dbd3']]);
    grad(`gbk${id}`, [[0, '#3a3330'], [1, INK]]);
    const filter = svg('filter', { id: `gbs${id}`, x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    const drop = svg('feDropShadow', { dx: 0, 'flood-color': '#2a0008', 'flood-opacity': .35 }, filter);
    const layer = svg('g', { filter: `url(#gbs${id})` }, root);
    const frame = svg('g', {}, layer);
    const sides = [-1, 1].map((side, i) => {
      const g = svg('g', {}, frame);
      const clip = svg('clipPath', { id: `gbc${id}${side}` }, defs);
      const lid = svg('polygon', {}, clip);
      const rect = svg('rect', { 'clip-path': `url(#gbc${id}${side})` }, g);
      const shine = svg('ellipse', { fill: '#fff', opacity: .75, 'clip-path': `url(#gbc${id}${side})` }, g);
      const arc = svg('path', { fill: 'none', 'stroke-linecap': 'round' }, g);
      return { side, g, rect, shine, arc, lid, p: params[i] };
    });
    const f = { root, layer, frame, sides, gap, ink };
    f.setFrame = (m, g, scale = unit) => {
      frame.setAttribute('transform', `matrix(${m.map(v => v.toFixed(4)).join(' ')})`);
      drop.setAttribute('dy', scale * .35);
      drop.setAttribute('stdDeviation', scale * .45);
      f.gap = g;
    };
    f.setInk = value => { f.ink = value; paintFace(f); };
    f.remove = () => { faces.splice(faces.indexOf(f), 1); layer.remove(); defs.remove(); };
    f.setFrame(matrix, gap);
    faces.push(f);
    return f;
  }

  function paintFace(f) {
    const ink = f.ink ?? light(COLORS[look.color]);
    const id = f.layer.getAttribute('filter').slice(8, -1);
    for (const s of f.sides) {
      s.rect.setAttribute('fill', ink ? `url(#gbk${id})` : `url(#gbw${id})`);
      s.arc.setAttribute('stroke', ink ? INK : '#fffdf9');
      s.shine.setAttribute('opacity', ink ? .35 : .8);
    }
  }

  const B = {
    y: spring(0, 1, 0), vy: 0, sy: spring(1, 380, 16), lean: spring(0, 120, 14), gx: spring(0, 90, 15), gy: spring(0, 90, 15),
    bx: spring(0, 160, 9), by: spring(0, 220, 12), brot: spring(0, 140, 7),
  };
  let look = cleanLook(rawLook), revision = 0;
  let mood = 'neutral', baseMood = 'neutral', moodUntil = 0, hover = false;
  let pointer = null, wander = [0, 0], wanderAt = 0, blinkAt = 0, blinkT = -1;
  let raf = 0, last = 0, visible = true, dead = false, t0 = performance.now();

  function paint() {
    for (const f of faces) paintFace(f);
  }

  function setBody(shape) {
    const meta = shape === 'bean' ? FRAME : BODIES[shape];
    const [x0, y0, x1, y1] = meta.crop;
    const width = x1 - x0, height = y1 - y0;
    for (const img of [bodyImg, basket]) Object.assign(img.style, {
      left: `${(x0 - crop[0]) / cw * 100}%`, top: `${(y0 - crop[1]) / ch * 100}%`,
      width: `${width / cw * 100}%`, height: `${height / ch * 100}%`,
    });
    basket.style.transformOrigin = `${(meta.seat[0] - x0) / width * 100}% ${(meta.seat[1] - y0) / height * 100}%`;
    const [left, right] = meta.eyes;
    const mid = [(left.c[0] + right.c[0]) / 2 - crop[0], (left.c[1] + right.c[1]) / 2 - crop[1]];
    const u = Math.hypot(left.top[0] - left.bottom[0], left.top[1] - left.bottom[1]) / EYE.h * .88;
    const gap = Math.hypot(right.c[0] - left.c[0], right.c[1] - left.c[1]) / 2 / u;
    const matrix = [u, 0, 0, u, ...mid];
    if (botFace) botFace.setFrame(matrix, gap, u);
    else botFace = buildFace(face, { matrix, halfGap: gap, unit: u });
    geometry = { meta, mid, u, width, height, bodyH: meta.base[1] - meta.seat[1],
      shadowScale: (meta.baseRight[0] - meta.baseLeft[0]) / (FRAME.baseRight[0] - FRAME.baseLeft[0]) };
  }

  function paintLook(next) {
    if (!geometry || next.shape !== look.shape) {
      setBody(next.shape);
      basket.src = basketSprite(next.shape);
    }
    if (!bodyImg.hasAttribute('src') || next.color !== look.color || next.shape !== look.shape) bodyImg.src = bodySprite(next);
    look = next;
    paint();
    const until = moodUntil;
    setMood(mood, 0, true);
    moodUntil = until;
  }

  async function setLook(raw) {
    const next = cleanLook(raw);
    const current = ++revision;
    if (next.shape === look.shape && next.color === look.color) {
      if (next.eyes !== look.eyes) paintLook(next);
      return;
    }
    // Move the face and basket only once both replacement layers are ready.
    const ready = await Promise.all([loadSprite(bodySprite(next)), loadSprite(basketSprite(next.shape))]);
    if (!dead && current === revision && ready.every(Boolean)) paintLook(next);
  }

  function kindDefaults() {
    if (look.eyes === 'happy') return { both: { arc: 1, y: -.4 } };
    if (look.eyes === 'sleepy') return { both: { top: .74, y: .4 } };
    if (look.eyes === 'wink') return { right: { arc: 1, y: -.4 } };
    return {};
  }

  function targets(name) {
    const m = MOODS[name] || {};
    const kind = name === 'neutral' || name === 'proud' || name === 'determined' ? kindDefaults() : {};
    return [-1, 1].map(side => {
      const own = side < 0 ? 'left' : 'right';
      const t = { ...REST, ...kind.both, ...kind[own], ...m.both, ...m[own] };
      if (look.eyes === 'visor') {
        t.w = side < 0 ? 15.5 : .01;
        t.h = Math.min(t.h, 5.2) * (t.arc ? .8 : 1);
        t.size = side < 0 ? t.size : 0;
        t.arc = 0;
      }
      return t;
    });
  }

  function setMood(name, hold = 0, instant = false) {
    mood = name;
    moodUntil = hold ? performance.now() + hold : 0;
    const ts = targets(name);
    params.forEach((p, i) => { for (const [k, v] of Object.entries(ts[i])) { p[k].t = v; if (instant || reduced) settle(p[k]); } });
    const b = (MOODS[name] || {}).body || {};
    B.sy.t = b.sy ?? 1;
    B.lean.t = b.lean ?? 0;
    if (reduced) { settle(B.sy); settle(B.lean); }
    el.dataset.mood = name;
    wake();
  }

  function setBase(name) {
    baseMood = name;
    if (!moodUntil) setMood(name);
  }

  function hop(power = 1) {
    if (reduced || B.y.v < -.001) return;
    B.sy.v = .86;
    B.sy.vel = 0;
    setTimeout(() => { B.vy = -1.75 * power; B.sy.vel = 3.2; }, 70);
    wake();
  }

  function render(now) {
    const { width, height, bodyH, shadowScale } = geometry;
    const t = (now - t0) / 1000;
    const m = MOODS[mood] || {};
    const breath = reduced ? 0 : .012 * ((m.body || {}).breath ?? 1) * Math.sin(t * Math.PI * 2 / 3.4);
    const sy = B.sy.v + breath, sx = 1 / Math.sqrt(Math.max(.6, sy));
    const lift = B.y.v * bodyH;
    const lean = B.lean.v + B.gx.v * 3.4;
    body.style.transform = `translate3d(0, ${(lift / ch * 100).toFixed(3)}%, 0) rotate(${lean.toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    const seatDrop = bodyH * (1 - sy);
    const rad = lean * Math.PI / 180;
    const bx = (Math.sin(rad) * bodyH + B.bx.v) / width * 100;
    const by = (lift + seatDrop + B.by.v) / height * 100;
    basket.style.transform = `translate3d(${bx.toFixed(3)}%, ${by.toFixed(3)}%, 0) rotate(${(lean + B.brot.v).toFixed(2)}deg)`;
    const air = Math.min(1, -B.y.v / .25);
    shadow.style.transform = `scale(${(shadowScale * (1 - air * .3)).toFixed(3)}, ${Math.sqrt(shadowScale) * (1 - air * .2)})`;
    shadow.style.opacity = (1 - air * .65).toFixed(3);
    let lid = 0;
    if (blinkT >= 0) { lid = Math.sin(Math.min(1, blinkT) * Math.PI); }
    for (const f of faces) for (const s of f.sides) {
      const p = Object.fromEntries(Object.entries(s.p).map(([k, v]) => [k, v.v]));
      const gx = B.gx.v * 1.05, gy = B.gy.v * .9;
      const near = 1 + Math.max(0, s.side * B.gx.v) * .07;
      const size = p.size * near;
      const restX = look.eyes === 'visor' ? 0 : s.side * f.gap;
      const cx = restX + p.x * (look.eyes === 'visor' ? 0 : 1) + gx;
      const cy = p.y + gy;
      s.g.setAttribute('transform', `translate(${cx.toFixed(3)} ${cy.toFixed(3)}) rotate(${p.rot.toFixed(2)}) scale(${size.toFixed(4)})`);
      const w = p.w, h = p.h;
      const top = Math.min(.9, p.top + lid * (1 - p.top - p.bottom) * .95);
      const yT = -h / 2 + top * h, yB = h / 2 - Math.min(.6, p.bottom) * h;
      const W = w, tan = Math.tan(p.tilt * Math.PI / 180);
      s.lid.setAttribute('points', `${-W},${(yT - W * tan).toFixed(3)} ${W},${(yT + W * tan).toFixed(3)} ${W},${yB.toFixed(3)} ${-W},${yB.toFixed(3)}`);
      const capsule = 1 - p.arc;
      s.rect.setAttribute('x', (-w / 2).toFixed(3));
      s.rect.setAttribute('y', (-h / 2).toFixed(3));
      s.rect.setAttribute('width', w.toFixed(3));
      s.rect.setAttribute('height', h.toFixed(3));
      s.rect.setAttribute('rx', (Math.min(w, h) / 2).toFixed(3));
      s.rect.setAttribute('opacity', capsule.toFixed(3));
      const hv = yB - yT;
      s.shine.setAttribute('cx', (-w * .18).toFixed(3));
      s.shine.setAttribute('cy', (yT + hv * .26).toFixed(3));
      s.shine.setAttribute('rx', (w * .13).toFixed(3));
      s.shine.setAttribute('ry', Math.max(0, hv * .16 - .2).toFixed(3));
      s.shine.style.display = capsule > .5 && hv > 2 ? '' : 'none';
      const aw = 2.3, ah = 3.6 * (1 - lid * .6);
      s.arc.setAttribute('d', `M${-aw} ${(1.2).toFixed(2)}q${aw} ${(-ah).toFixed(2)} ${aw * 2} 0`);
      s.arc.setAttribute('stroke-width', '1.9');
      s.arc.setAttribute('opacity', p.arc.toFixed(3));
    }
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(.034, (now - last) / 1000 || .016);
    last = now;
    if (moodUntil && now > moodUntil) { moodUntil = 0; setMood(hover ? 'happy' : baseMood); }
    if (!pointer && now > wanderAt) {
      wander = Math.random() < .35 ? [0, 0] : [Math.random() * 1.6 - .8, Math.random() * 1 - .55];
      wanderAt = now + 1400 + Math.random() * 2400;
    }
    const gz = (MOODS[mood] || {}).gaze;
    const sleeping = mood === 'asleep' || mood === 'sleepy';
    const g = gz || (sleeping ? [0, .3] : pointer || wander);
    B.gx.t = g[0];
    B.gy.t = g[1];
    if (blinkT >= 0) { blinkT += dt / .17; if (blinkT >= 1) blinkT = -1; }
    else if (now > blinkAt && !sleeping) { blinkT = 0; blinkAt = now + 1800 + Math.random() * 3800; if (Math.random() < .2) blinkAt = now + 260; }
    const bounce = ((MOODS[mood] || {}).body || {}).bounce;
    if (bounce && B.y.v >= 0 && B.vy === 0 && Math.random() < dt * 1.4) hop(.55);
    if (B.vy !== 0 || B.y.v < 0) {
      B.vy += 8 * dt;
      B.y.v += B.vy * dt;
      if (B.y.v >= 0) {
        B.y.v = 0;
        const impact = Math.min(1, Math.abs(B.vy) / 1.75);
        B.vy = 0;
        B.sy.v = 1 - .14 * impact;
        B.sy.vel = 0;
        B.brot.vel += (Math.random() < .5 ? -1 : 1) * 55 * impact;
        B.by.vel -= 40 * impact;
      } else {
        B.by.t = 0;
        if (B.vy < 0) B.sy.t = 1.07; else B.sy.t = (MOODS[mood]?.body?.sy ?? 1);
      }
    } else {
      B.sy.t = MOODS[mood]?.body?.sy ?? 1;
    }
    B.bx.t = -B.gx.v * geometry.u * .4;
    B.brot.t = 0;
    for (const s of [B.sy, B.lean, B.gx, B.gy, B.bx, B.by, B.brot]) step(s, dt);
    for (const ps of params) for (const p of Object.values(ps)) step(p, dt);
    render(now);
    wake();
  }

  function wake() {
    if (reduced) { render(performance.now()); return; }
    if (raf || !visible || document.hidden || dead) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function look_at(x, y) {
    if (reduced) return;
    const { mid } = geometry;
    const r = el.getBoundingClientRect();
    const ex = r.left + (mid[0] / cw) * r.width, ey = r.top + (mid[1] / ch) * r.height;
    const dx = x - ex, dy = y - ey;
    pointer = [Math.max(-1, Math.min(1, dx / 380)), Math.max(-1, Math.min(1, dy / 300))];
  }

  el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = true; if (!moodUntil) setMood('happy'); B.sy.vel -= 1.2; B.brot.vel += 30; } });
  el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hover = false; if (!moodUntil) setMood(baseMood); } });
  el.addEventListener('click', () => {
    hop();
    setMood('wink', 650);
    onPoke?.();
  });
  const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) wake(); });
  io.observe(el);
  const onVisible = () => { if (!document.hidden) wake(); };
  document.addEventListener('visibilitychange', onVisible);

  paintLook(look);
  if (!reduced) render(performance.now());
  return {
    el,
    setLook,
    setMood,
    setBase,
    hop,
    lookAt: look_at,
    addFace(root, geometry) {
      const f = buildFace(root, geometry);
      paintFace(f);
      render(performance.now());
      return f;
    },
    release() { pointer = null; },
    get mood() { return mood; },
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      raf = 0;
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisible);
      el.remove();
    },
    get baseMood() { return baseMood; },
    anchor() {
      const { meta, mid } = geometry;
      const r = el.getBoundingClientRect();
      return { x: r.left + (meta.head[0] - crop[0]) / cw * r.width, y: r.top + (meta.head[1] - crop[1]) / ch * r.height, right: r.left + (meta.baseRight[0] - crop[0]) / cw * r.width, eye: r.top + (mid[1] / ch) * r.height, scale: r.width / cw };
    },
  };
}
