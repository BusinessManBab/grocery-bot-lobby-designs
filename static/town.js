(() => {
  'use strict';

  const S = window.Arena;
  if (!S) return;
  const { svg, P, el, poly, pts, shade, COLORS, bays } = S;
  const [sx, sy, sw, sh] = S.box;

  const X0 = -20, X1 = 42, Y0 = -36, Y1 = 28, SLAB = 16;
  const STREETS = [[-10, -6], [-28, -24], [18, 22]];
  const AVENUES = [[-13, -9], [29, 33]];
  const STORE_DEPTH = 18;

  let seed = 20261118;
  const rnd = () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const pick = list => list[Math.floor(rnd() * list.length)];

  const back = el('g', { class: 'town' });
  svg.insertBefore(back, svg.firstChild);
  const front = el('g', { class: 'town' }, svg);
  const pins = el('g', { class: 'town' }, svg);
  const rect = (x0, y0, x1, y1, fill, parent, z = 0) => poly([P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)], fill, parent);

  const ground = el('g', {}, back);
  poly([P(X0, Y1, -SLAB - 12), P(X1, Y1, -SLAB - 12), P(X1 + 1.2, Y1 + 1.2, -SLAB - 26), P(X0 + 1.2, Y1 + 1.2, -SLAB - 26)], 'rgba(60,44,36,.05)', ground);
  poly([P(X0, Y1), P(X1, Y1), P(X1, Y1, -SLAB), P(X0, Y1, -SLAB)], '#c9d0bd', ground);
  poly([P(X1, Y0), P(X1, Y1), P(X1, Y1, -SLAB), P(X1, Y0, -SLAB)], '#b8c0ab', ground);
  rect(X0, Y0, X1, Y1, '#e2e8d6', ground);
  const ROAD = '#cfc9c4';
  for (const [a, b] of STREETS) rect(X0, a, X1, b, ROAD, ground);
  for (const [a, b] of AVENUES) rect(a, Y0, b, Y1, ROAD, ground);
  rect(1, -6, 22, .72, ROAD, ground);
  rect(23.5, 1, 28.5, 13, ROAD, ground);
  const marks = [];
  for (const [a, b] of STREETS) marks.push(`M${pts([P(X0, (a + b) / 2)])}L${pts([P(X1, (a + b) / 2)])}`);
  for (const [a, b] of AVENUES) marks.push(`M${pts([P((a + b) / 2, Y0)])}L${pts([P((a + b) / 2, Y1)])}`);
  el('path', { d: marks.join(''), stroke: '#f6f3f0', 'stroke-width': 2.2, 'stroke-dasharray': '16 14', fill: 'none' }, ground);
  const stalls = [];
  for (let y = 2; y <= 12; y += 2) stalls.push(`M${pts([P(23.5, y)])}L${pts([P(25.5, y)])}M${pts([P(26.5, y)])}L${pts([P(28.5, y)])}`);
  el('path', { d: stalls.join(''), stroke: '#f6f3f0', 'stroke-width': 1.6, fill: 'none' }, ground);

  const items = { back: [], front: [] };
  function item(depth, draw) {
    const side = depth < STORE_DEPTH ? 'back' : 'front';
    const g = el('g', {});
    draw(g);
    items[side].push({ g, depth });
    return g;
  }

  const WALLS = [['#fbf9f6', '#ebe5df', '#d9d1ca'], ['#f6efe4', '#e6dccb', '#d3c7b3'], ['#f3f1ee', '#dedad5', '#cbc6c0'], ['#f9ece6', '#ecd6cc', '#dcc2b6']];
  const ROOFS = ['#c8102e', '#b3654c', '#7f8f9c', '#8c7b6b', '#6f8a72', '#a8876a', '#5f7f8f'];
  const houses = [];
  function house(x0, y0, w, d, h) {
    const x1 = x0 + w, y1 = y0 + d, tone = pick(WALLS), roof = pick(ROOFS), gable = rnd() < .75, rise = 14 + rnd() * 8;
    const self = { x: x0 + w / 2, y: y0 + d / 2, top: h + (gable ? rise : 2) };
    item(self.x + self.y, g => {
      poly([P(x0 - .2, y1), P(x1 + .5, y1), P(x1 + .5, y1 + .5), P(x0 - .2, y1 + .5)], 'rgba(23,20,18,.08)', g);
      poly([P(x1, y0, h), P(x1, y1, h), P(x1, y1), P(x1, y0)], tone[2], g);
      poly([P(x0, y1, h), P(x1, y1, h), P(x1, y1), P(x0, y1)], tone[1], g);
      const windows = Math.max(1, Math.floor(w / 1.5));
      for (let i = 0; i < windows; i++) {
        const u = x0 + (i + .5) * w / windows;
        poly([P(u - .28, y1, h * .72), P(u + .28, y1, h * .72), P(u + .28, y1, h * .42), P(u - .28, y1, h * .42)], '#8fa5b3', g);
      }
      poly([P(x1, y0 + d * .35, h * .72), P(x1, y0 + d * .65, h * .72), P(x1, y0 + d * .65, h * .42), P(x1, y0 + d * .35, h * .42)], '#7d94a3', g);
      if (gable) {
        const ym = (y0 + y1) / 2, e = .25;
        poly([P(x0 - e, y0 - e, h), P(x1 + e, y0 - e, h), P(x1 + e, ym, h + rise), P(x0 - e, ym, h + rise)], shade(roof, .18), g);
        poly([P(x1, y0, h), P(x1, y1, h), P(x1, ym, h + rise)], tone[2], g);
        poly([P(x0 - e, y1 + e, h), P(x1 + e, y1 + e, h), P(x1 + e, ym, h + rise), P(x0 - e, ym, h + rise)], roof, g);
      } else {
        poly([P(x0, y0, h), P(x1, y0, h), P(x1, y1, h), P(x0, y1, h)], shade(roof, .1), g);
        poly([P(x0 + .3, y0 + .3, h), P(x1 - .3, y0 + .3, h), P(x1 - .3, y1 - .3, h), P(x0 + .3, y1 - .3, h)], shade(roof, .32), g);
      }
    });
    houses.push(self);
  }
  function tree(x, y) {
    const r = 15 + rnd() * 7, [cx, cy] = P(x, y);
    item(x + y, g => {
      el('ellipse', { cx, cy: cy + 1, rx: r * .8, ry: r * .34, fill: 'rgba(23,20,18,.1)' }, g);
      el('rect', { x: cx - 2, y: cy - 14, width: 4, height: 15, fill: '#8a6f55' }, g);
      el('ellipse', { cx, cy: cy - r - 10, rx: r, ry: r * 1.05, fill: '#86a574' }, g);
      el('ellipse', { cx: cx - r * .25, cy: cy - r - 14, rx: r * .62, ry: r * .6, fill: '#9cb98a' }, g);
    });
  }

  const xs = [[X0, AVENUES[0][0]], [AVENUES[0][1], AVENUES[1][0]], [AVENUES[1][1], X1]];
  const ys = [[Y0, STREETS[1][0]], [STREETS[1][1], STREETS[0][0]], [STREETS[0][1], STREETS[2][0]], [STREETS[2][1], Y1]];
  xs.forEach(([bx0, bx1], i) => ys.forEach(([by0, by1], j) => {
    if (i === 1 && j === 2) return;
    const cols = Math.max(1, Math.floor((bx1 - bx0) / 6)), rows = Math.max(1, Math.floor((by1 - by0) / 6));
    const lw = (bx1 - bx0) / cols, ld = (by1 - by0) / rows;
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const lx = bx0 + c * lw, ly = by0 + r * ld;
      if (rnd() < .14) {
        tree(lx + lw * .3, ly + ld * .35);
        tree(lx + lw * .68, ly + ld * .62);
        continue;
      }
      const w = Math.min(lw - 1.6, 3.8 + rnd() * 1.2), d = Math.min(ld - 1.6, 3.6 + rnd() * 1.2);
      house(lx + (lw - w) / 2, ly + (ld - d) / 2, w, d, 36 + rnd() * 26);
      if (rnd() < .45) tree(lx + lw - .6, ly + ld - .6);
    }
  }));
  for (const [x, y] of [[-6, 16], [-3, -3.5], [26, 15.5], [-6.5, 3], [-6, 9], [24.5, -3.5], [27.5, -3]]) tree(x, y);

  for (const side of ['back', 'front']) {
    const parent = side === 'back' ? back : front;
    items[side].sort((a, b) => a.depth - b.depth).forEach(entry => parent.appendChild(entry.g));
  }

  const SIDES = { n: (h, s) => h.y < s[1] - 2, s: (h, s) => h.y > s[1] + 2, w: (h, s) => h.x < s[0] - 2, e: (h, s) => h.x > s[0] + 2 };
  const GOODS = Object.keys(COLORS);
  const customers = {};
  for (const [id, x, y, side] of [['A', -2, -26, 'n'], ['H', -11, -18, 'w'], ['B', 18, -26, 'n'], ['G', 38, -26, 's'], ['C', 31, 6, 'e'], ['D', 10, 20, 's'], ['E', -11, 8, 'w'], ['F', -17, -8, 'n']]) {
    const stop = [x, y];
    const home = houses.filter(h => SIDES[side](h, stop)).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    const [px, py] = P(home.x, home.y, home.top + 52);
    const g = el('g', { transform: `translate(${px.toFixed(1)} ${py.toFixed(1)})`, opacity: 0 }, pins);
    customers[id] = { stop, g, inner: el('g', {}, g), score: el('text', { 'text-anchor': 'middle', 'font-family': 'Mulish, Arial, sans-serif', 'font-weight': 900, 'font-size': 44, fill: '#c8102e', opacity: 0 }, g), order: [], state: 'idle', t: 0 };
  }
  function pinMarkup(order, filled) {
    const w = order.length * 19 + 14;
    let out = `<path d="M-7 15L0 27L7 15Z" fill="#fff"/><rect x="${-w / 2}" y="-16" width="${w}" height="32" rx="16" fill="#fff" stroke="#e1dcd8" stroke-width="1.4"/>`;
    order.forEach((type, i) => {
      out += `<rect x="${-w / 2 + 9 + i * 19}" y="-7" width="14" height="14" rx="3.4" fill="${filled ? COLORS[type] : 'none'}" stroke="${COLORS[type]}" stroke-width="2.2"/>`;
    });
    return out;
  }
  function setCustomer(c, state) {
    c.state = state;
    c.t = 0;
    if (state === 'waiting') {
      c.order = Array.from({ length: 2 + Math.floor(rnd() * 3) }, () => pick(GOODS));
      c.inner.innerHTML = pinMarkup(c.order, false);
    }
    if (state === 'delivered') {
      c.inner.innerHTML = pinMarkup(c.order, true);
      c.score.textContent = '+' + (100 + c.order.length * 12);
    }
  }
  function drawCustomer(c, dt) {
    c.t += dt;
    let opacity = 0, scale = 1, rise = -1;
    if (c.state === 'waiting') {
      opacity = Math.min(1, c.t / 300);
      scale = .6 + .4 * Math.min(1, c.t / 300);
    } else if (c.state === 'delivered') {
      opacity = c.t < 1400 ? 1 : Math.max(0, 1 - (c.t - 1400) / 400);
      scale = 1 + .3 * Math.sin(Math.PI * Math.min(1, c.t / 450));
      rise = Math.min(1, c.t / 1200);
      if (c.t > 1800) c.state = 'idle';
    }
    c.g.setAttribute('opacity', opacity.toFixed(2));
    c.inner.setAttribute('transform', `scale(${(scale * 1.7).toFixed(3)})`);
    c.score.setAttribute('opacity', rise < 0 ? 0 : (1 - rise * rise).toFixed(2));
    c.score.setAttribute('y', (-42 - Math.max(0, rise) * 44).toFixed(1));
  }

  const LANE = .95;
  function route(points) {
    const n = points.length, out = [], lens = [0], dirs = [];
    const seg = i => {
      const dx = Math.sign(points[i + 1][0] - points[i][0]), dy = Math.sign(points[i + 1][1] - points[i][1]);
      return [dx, dy];
    };
    for (let i = 0; i < n; i++) {
      const a = i > 0 ? seg(i - 1) : seg(i), b = i < n - 1 ? seg(i) : seg(i - 1);
      const ox = -a[1] - (a[0] === b[0] && a[1] === b[1] ? 0 : b[1]), oy = a[0] + (a[0] === b[0] && a[1] === b[1] ? 0 : b[0]);
      out.push([points[i][0] + ox * LANE, points[i][1] + oy * LANE]);
    }
    for (let i = 0; i < n - 1; i++) {
      dirs.push(seg(i));
      lens.push(lens[i] + Math.hypot(out[i + 1][0] - out[i][0], out[i + 1][1] - out[i][1]));
    }
    return { points: out, lens, dirs, length: lens[n - 1] };
  }
  function along(path, d) {
    let i = 0;
    while (i < path.dirs.length - 1 && path.lens[i + 1] < d) i++;
    const f = Math.max(0, Math.min(1, (d - path.lens[i]) / (path.lens[i + 1] - path.lens[i])));
    const a = path.points[i], b = path.points[i + 1];
    return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, dir: path.dirs[i] };
  }

  const TRIPS = {
    north: [[[-11, -8], [-11, -18, 'H'], [-11, -26], [-2, -26, 'A']]],
    west: [[[-11, -8], [-11, 8, 'E']]],
    loop: [[[31, -8], [31, 6, 'C'], [31, 20], [10, 20, 'D']]],
    upper: [[[31, -8], [31, -26], [18, -26, 'B']]],
    east: [[[31, -8], [31, -26], [38, -26, 'G']]],
    near: [[[-17, -8, 'F']]],
  };
  const PLAN = [['north', 'west'], ['loop', 'upper'], ['east', 'near']];

  const TL = 3.9, TW = 1.7;
  function boxMarkup(x0, x1, y0, y1, z0, z1, tone) {
    return `<polygon points="${pts([P(x1, y0, z1), P(x1, y1, z1), P(x1, y1, z0), P(x1, y0, z0)])}" fill="${tone[2]}"/>` +
      `<polygon points="${pts([P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0)])}" fill="${tone[1]}"/>` +
      `<polygon points="${pts([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)])}" fill="${tone[0]}"/>`;
  }
  function truckMarkup([dx, dy]) {
    const half = TL / 2, w = TW / 2, cabLen = 1.25;
    const span = (a, b) => dx ? [Math.min(a * dx, b * dx), Math.max(a * dx, b * dx), -w, w] : [-w, w, Math.min(a * dy, b * dy), Math.max(a * dy, b * dy)];
    const cargo = span(-half, half - cabLen - .12), cab = span(half - cabLen, half);
    const cargoBox = boxMarkup(...cargo, 5, 34, ['#fbfaf8', '#f1ece8', '#e2dcd6']) +
      (dx ? `<polygon points="${pts([P(cargo[0], w, 12), P(cargo[1], w, 12), P(cargo[1], w, 7), P(cargo[0], w, 7)])}" fill="#c8102e"/>`
        : `<polygon points="${pts([P(w, cargo[2], 12), P(w, cargo[3], 12), P(w, cargo[3], 7), P(w, cargo[2], 7)])}" fill="#a60d26"/>`);
    let cabBox = boxMarkup(...cab, 5, 26, ['#d93a52', '#c8102e', '#a60d26']);
    if (dx > 0) cabBox += `<polygon points="${pts([P(cab[1], -w + .25, 23), P(cab[1], w - .25, 23), P(cab[1], w - .25, 15), P(cab[1], -w + .25, 15)])}" fill="#f4dfe3"/>`;
    if (dy > 0) cabBox += `<polygon points="${pts([P(-w + .25, cab[3], 23), P(w - .25, cab[3], 23), P(w - .25, cab[3], 15), P(-w + .25, cab[3], 15)])}" fill="#fbeef0"/>`;
    const wheel = (x, y) => { const [cx, cy] = P(x, y, 5); return `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="5.2" ry="6.4" fill="#2b2522"/>`; };
    const wheels = dx ? wheel(-half + .8, w) + wheel(half - .7, w) : wheel(w, -half + .8) + wheel(w, half - .7);
    const shadow = dx ? [P(-half - .2, -w), P(half + .4, -w), P(half + .4, w + .5), P(-half - .2, w + .5)] : [P(-w, -half - .2), P(w + .5, -half - .2), P(w + .5, half + .4), P(-w, half + .4)];
    const bodies = dx + dy > 0 ? cargoBox + cabBox : cabBox + cargoBox;
    return `<polygon points="${pts(shadow)}" fill="rgba(23,20,18,.14)"/>${wheels}${bodies}`;
  }
  const SPRITES = {};
  for (const dir of [[1, 0], [-1, 0], [0, 1], [0, -1]]) SPRITES[dir.join()] = truckMarkup(dir);

  const SPEED = 10.5 / 1000;
  const trucks = bays.map(([dock], i) => {
    const g = el('g', { class: 'town-truck' });
    return { dock, g, body: el('g', {}, g), plan: PLAN[i % PLAN.length], k: 0, phase: 'dock', wait: 600 + i * 1700, d: 0, sprite: '', group: null };
  });
  function depart(truck) {
    const [waypoints] = TRIPS[truck.plan[truck.k % truck.plan.length]];
    truck.k++;
    const start = [[truck.dock + .5, -2.6], [truck.dock + .5, -8]];
    const out = start.concat(waypoints.map(([x, y]) => [x, y])).filter((p, i, list) => !i || p[0] !== list[i - 1][0] || p[1] !== list[i - 1][1]);
    truck.out = route(out);
    truck.home = route(out.slice().reverse());
    truck.stops = waypoints.filter(p => p[2]).map(p => {
      const index = out.findIndex(q => q[0] === p[0] && q[1] === p[1]);
      setCustomer(customers[p[2]], 'waiting');
      return { at: truck.out.lens[index], customer: customers[p[2]] };
    });
    truck.phase = 'out';
    truck.d = 0;
  }
  function stepTruck(truck, dt) {
    if (truck.phase === 'dock' || truck.phase === 'stop') {
      truck.wait -= dt;
      if (truck.wait > 0) return;
      if (truck.phase === 'dock') depart(truck);
      else if (truck.stops.length) truck.phase = 'out';
      else { truck.phase = 'back'; truck.d = 0; }
      return;
    }
    truck.d += dt * SPEED;
    if (truck.phase === 'out' && truck.stops.length && truck.d >= truck.stops[0].at) {
      truck.d = truck.stops[0].at;
      setCustomer(truck.stops.shift().customer, 'delivered');
      truck.phase = 'stop';
      truck.wait = 1100;
    } else if (truck.phase === 'back' && truck.d >= truck.home.length) {
      truck.phase = 'dock';
      truck.wait = 2600;
    }
  }
  function drawTruck(truck, clock) {
    if (truck.phase === 'dock') {
      truck.g.style.display = 'none';
      return;
    }
    const path = truck.phase === 'back' ? truck.home : truck.out;
    const at = along(path, truck.d);
    const edge = truck.phase === 'back' ? path.length - truck.d : truck.d;
    const key = at.dir.join();
    if (key !== truck.sprite) {
      truck.sprite = key;
      truck.body.innerHTML = SPRITES[key];
    }
    const [px, py] = P(at.x, at.y);
    const bounce = truck.phase === 'stop' ? 0 : 1.4 * Math.abs(Math.sin(clock / 60));
    truck.g.style.display = '';
    truck.g.setAttribute('opacity', Math.max(0, Math.min(1, edge / 2.5)).toFixed(2));
    truck.g.setAttribute('transform', `translate(${px.toFixed(1)} ${(py - bounce).toFixed(1)})`);
    const depth = at.x + at.y, side = depth < STORE_DEPTH ? 'back' : 'front';
    const next = items[side].find(entry => entry.depth > depth + 1.2);
    const parent = side === 'back' ? back : front;
    if (next) parent.insertBefore(truck.g, next.g);
    else parent.appendChild(truck.g);
  }

  const corners = [P(X0, Y0, 110), P(X1, Y0), P(X1, Y1, -SLAB - 26), P(X0, Y1)];
  const left = corners[3][0] - 30, right = corners[1][0] + 30, top = corners[0][1] - 20, bottom = corners[2][1] + 14;
  const tw = Math.max(right - left, (bottom - top) * sw / sh), th = tw * sh / sw;
  const tx = (left + right) / 2 - tw / 2, ty = (top + bottom) / 2 - th / 2;
  const zoom = tw / sw;

  const HOLD_STORE = 8000, MOVE = 2800, HOLD_TOWN = 10000, CYCLE = HOLD_STORE + MOVE + HOLD_TOWN + MOVE;
  const smooth = u => u * u * u * (u * (u * 6 - 15) + 10);
  function progress(t) {
    const c = t % CYCLE;
    if (c < HOLD_STORE) return 0;
    if (c < HOLD_STORE + MOVE) return smooth((c - HOLD_STORE) / MOVE);
    if (c < HOLD_STORE + MOVE + HOLD_TOWN) return 1;
    return 1 - smooth((c - HOLD_STORE - MOVE - HOLD_TOWN) / MOVE);
  }
  const steps = [...document.querySelectorAll('[data-stage-step]')];
  let shown = -1, view = -1;
  function camera(u) {
    if (u !== view) {
      view = u;
      const w = sw * Math.pow(zoom, u), k = (w - sw) / (tw - sw), h = w * sh / sw;
      const x = sx + (tx - sx) * k, y = sy + (ty - sy) * k;
      svg.setAttribute('viewBox', `${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
      const opacity = Math.max(0, Math.min(1, (u - .12) / .55)).toFixed(2);
      for (const g of [back, front, pins]) g.style.opacity = opacity;
      svg.classList.toggle('town-view', u > 0);
    }
    const step = u > .5 ? 1 : 0;
    if (step !== shown) {
      shown = step;
      steps.forEach((node, i) => node.toggleAttribute('data-active', i === step));
    }
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fixed = (location.hash.match(/view=(store|town)/) || [])[1];
  let t = 0, prev = 0, visible = true;
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(svg);
  function tick(now) {
    const dt = prev ? Math.min(now - prev, 100) : 0;
    prev = now;
    if (visible && !document.hidden && !reduce.matches) {
      t += dt;
      const u = fixed ? (fixed === 'town' ? 1 : 0) : progress(t);
      for (const truck of trucks) stepTruck(truck, dt);
      camera(u);
      if (u > .1) {
        for (const truck of trucks) drawTruck(truck, now);
        for (const id in customers) drawCustomer(customers[id], dt);
      }
    }
    requestAnimationFrame(tick);
  }
  camera(fixed === 'town' ? 1 : 0);
  requestAnimationFrame(tick);
})();
