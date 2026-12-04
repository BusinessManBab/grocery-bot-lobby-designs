(() => {
  'use strict';

  const R = window.ARENA_REPLAY;
  const svg = document.getElementById('store');
  if (!R || !svg) return;
  const meny = svg.dataset.sponsor === 'meny';

  const NS = 'http://www.w3.org/2000/svg';
  const W = R.width, H = R.height;
  const A = 24, B = 12, SHELF = 21, WALL = 30, SLAB = 9, EDGE = .72;
  const ROUND_MS = 250, FADE_MS = 450;
  const COLORS = window.GroceryBot.GOODS;

  const P = (x, y, z = 0) => [(x - y) * A, (x + y) * B - z];
  const pts = list => list.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  const el = (tag, attrs, parent) => {
    const node = document.createElementNS(NS, tag);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    if (parent) parent.appendChild(node);
    return node;
  };
  const poly = (list, fill, parent) => el('polygon', { points: pts(list), fill }, parent);

  const BAYS = R.bays;
  const TRUCK = { CARGO: 2.25, GAP: .07, CAB: .78, TOP: 31, CAB_TOP: 24, FLOOR: 6, PARKED: .97, AWAY: -15 };
  const minX = -(H - 1 - EDGE) * A - 2;
  const maxX = Math.max((W - 1 - EDGE) * A + 2, ...BAYS.map(([x]) => P(x + 1, -2.4)[0] + 8));
  const minY = Math.min(2 * EDGE * B - WALL - 4, ...BAYS.map(([x]) => P(x + .5, -.2, TRUCK.TOP + 26)[1]));
  const maxY = (W + H - 2) * B + SLAB + 14;
  svg.setAttribute('viewBox', `${minX} ${minY} ${maxX - minX} ${maxY - minY}`);

  const walls = new Set(R.walls.map(([x, y]) => x + ',' + y));
  const shelves = R.shelves;
  const bayX = new Set(BAYS.map(([x]) => x));
  const solid = (x, y) => walls.has(x + ',' + y) || (x + ',' + y) in shelves;
  const inside = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;
  const walkable = (x, y) => inside(x, y) && !solid(x, y);

  const floor = el('g', {}, svg);
  const X = W - 1, Y = H - 1;
  poly([P(0, Y, -SLAB - 10), P(X, Y, -SLAB - 10), P(X + .6, Y + .6, -SLAB - 18), P(.6, Y + .6, -SLAB - 18)], 'rgba(60,44,36,.05)', floor);
  poly([P(EDGE, Y), P(X, Y), P(X, Y, -SLAB), P(EDGE, Y, -SLAB)], '#d3cbc4', floor);
  poly([P(X, EDGE), P(X, Y), P(X, Y, -SLAB), P(X, EDGE, -SLAB)], '#c2b9b1', floor);
  poly([P(EDGE, EDGE), P(X, EDGE), P(X, Y), P(EDGE, Y)], '#ebe6e2', floor);
  const grid = [];
  for (let x = 1; x < X; x++) grid.push(`M${pts([P(x, 1)])}L${pts([P(x, Y)])}`);
  for (let y = 1; y < Y; y++) grid.push(`M${pts([P(1, y)])}L${pts([P(X, y)])}`);
  el('path', { d: grid.join(''), stroke: '#ddd6d0', 'stroke-width': .6, fill: 'none' }, floor);
  for (const [x] of BAYS) {
    poly([P(x, EDGE), P(x + 1, EDGE), P(x + 1, 1), P(x, 1)], '#3d3532', floor);
    poly([P(x - 1, 1), P(x + 2, 1), P(x + 2, 2), P(x - 1, 2)], '#c8102e', floor);
    poly([P(x - .9, 1.1), P(x + 1.9, 1.1), P(x + 1.9, 1.9), P(x - .9, 1.9)], '#f6d9dd', floor);
    for (const dx of [-1, 1]) poly([P(x + (dx < 0 ? 0 : 1) - .02, 1.1), P(x + (dx < 0 ? 0 : 1) + .02, 1.1), P(x + (dx < 0 ? 0 : 1) + .02, 1.9), P(x + (dx < 0 ? 0 : 1) - .02, 1.9)], '#eab8c0', floor);
    for (const v of [1.3, 1.6]) poly([P(x + .25, v + .2), P(x + .5, v), P(x + .75, v + .2), P(x + .75, v + .3), P(x + .5, v + .1), P(x + .25, v + .3)], '#c8102e', floor);
  }

  const layers = [];
  for (let k = 0; k <= W + H; k++) layers.push(el('g', {}, svg));

  function box(x, y, h, tone, parent, x0 = x, y0 = y) {
    const g = el('g', {}, parent);
    if (!solid(x + 1, y) || x + 1 >= X) poly([P(x + 1, y0, h), P(x + 1, y + 1, h), P(x + 1, y + 1), P(x + 1, y0)], tone[2], g);
    if (!solid(x, y + 1) || y + 1 >= Y) poly([P(x0, y + 1, h), P(x + 1, y + 1, h), P(x + 1, y + 1), P(x0, y + 1)], tone[1], g);
    poly([P(x0, y0, h), P(x + 1, y0, h), P(x + 1, y + 1, h), P(x0, y + 1, h)], tone[0], g);
    return g;
  }

  const SIZES = [[0, .3, 6], [.31, .64, 7.5], [.65, 1, 5.5]];
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f));
    return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  }
  const FIXTURES = {
    shelf: { height: SHELF, tone: ['#fbfaf8', '#e6e0db', '#d4ccc5'] },
    fridge: { height: 23, tone: ['#e8f3f8', '#bfd7e4', '#a9cbdc'] },
    bin: { height: 12, tone: ['#b69668', '#547052', '#405b40'] },
    rack: { height: 17, tone: ['#e3cba3', '#ccb18b', '#b99b74'] },
  };
  const fixtures = R.fixtures || {};
  function goods(g, x, y, type, kind, height) {
    const color = COLORS[type] || '#9a918a';
    const faces = [];
    if (walkable(x + 1, y)) faces.push((u, z) => P(x + 1, y + u, z));
    if (walkable(x, y + 1)) faces.push((u, z) => P(x + u, y + 1, z));
    if (kind === 'bin' || kind === 'rack') {
      poly([P(x + .07, y + .07, height + .1), P(x + .93, y + .07, height + .1), P(x + .93, y + .93, height + .1), P(x + .07, y + .93, height + .1)], kind === 'bin' ? '#68553a' : '#ad8b5b', g);
      for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
        const [cx, cy] = P(x + .22 + col * .28, y + .22 + row * .28, height + 1.5);
        el('ellipse', { cx, cy, rx: kind === 'rack' ? 3.7 : 2.9, ry: 1.9, fill: kind === 'rack' ? ['#d5a765', '#e2bc82', '#c99550'][(row + col) % 3] : shade(color, ((row + col) % 3 - 1) * .12) }, g);
        if (kind === 'rack') el('path', { d: `M${cx - 1} ${cy - 1}l1 1.5`, stroke: '#f4d9ae', 'stroke-width': .7 }, g);
      }
    }
    for (const at of faces) {
      const cell = (u0, u1, z0, z1, fill) => poly([at(u0, z0), at(u1, z0), at(u1, z1), at(u0, z1)], fill, g);
      if (kind === 'bin' || kind === 'rack') {
        cell(.03, .97, 2, 3.4, '#d9c099');
        cell(.03, .97, height - 2.4, height - 1, '#d9c099');
        cell(.35, .65, 5, 8, '#f7f2e9');
        continue;
      }
      cell(.05, .95, 2, height - 2, kind === 'fridge' ? '#7098ac' : '#b8aea6');
      for (let level = 0; level < 2; level++) {
        const step = (height - 3) / 2, base = 2.5 + level * step;
        SIZES.forEach(([a, b, h], i) => {
          const u0 = .08 + a * .84, u1 = .08 + b * .84 - .015;
          if (kind === 'fridge') {
            cell(u0 + .02, u1 - .02, base, base + step * .66, type === 'milk' ? '#f7fafb' : shade(color, .08));
            cell(u0 + .07, u1 - .07, base + step * .66, base + step * .8, '#edf5f8');
          } else cell(u0, u1, base, base + h * step / 9, shade(color, [-.08, .12, -.18][(i + level) % 3]));
        });
        cell(.05, .95, base - 1.2, base, kind === 'fridge' ? '#d8eaf2' : '#f2eeea');
      }
      if (kind === 'fridge') {
        cell(.06, .94, 2, height - 2, '#c0e7f5');
        // Door frame and handle; the blue inset stays translucent over bottles.
        g.lastChild.setAttribute('opacity', '.28');
        cell(.03, .07, 2, height - 2, '#eaf4f8');
        cell(.93, .97, 2, height - 2, '#eaf4f8');
        cell(.83, .87, 8, 14, '#496d80');
      }
    }
  }

  const WALL_TONE = meny ? ['#ffffff', '#f2f2f2', '#e2e2e2'] : ['#f7f5f3', '#e2dcd7', '#d6cfc9'];
  const SPINE_TONE = ['#ece7e3', '#e6e0db', '#d4ccc5'];
  const SIGN = 3.6, signY = (1 + Y) / 2 + SIGN / 2;
  const trim = y => y < Math.floor(signY - SIGN) || y > Math.floor(signY);

  for (let y = 0; y < Y; y++) {
    for (let x = 0; x < X; x++) {
      if (!solid(x, y)) continue;
      if (y === 0 && bayX.has(x)) continue;
      const layer = layers[x + y];
      if (x === 0 || y === 0) {
        box(x, y, WALL, WALL_TONE, layer, x === 0 ? EDGE : x, y === 0 ? EDGE : y);
        if (x > 0 || y > 0) {
          if (x === 0 && y > 0 && trim(y)) poly([P(1, y, WALL - 5), P(1, y + 1, WALL - 5), P(1, y + 1, WALL - 8), P(1, y, WALL - 8)], '#c8102e', layer);
          if (y === 0) poly([P(x, 1, WALL - 5), P(x + 1, 1, WALL - 5), P(x + 1, 1, WALL - 8), P(x, 1, WALL - 8)], '#c8102e', layer);
        }
      } else {
        const type = shelves[x + ',' + y];
        const kind = fixtures[x + ',' + y] || fixtures[(x - 1) + ',' + y] || fixtures[(x + 1) + ',' + y] || 'shelf';
        const fixture = FIXTURES[kind] || FIXTURES.shelf;
        const g = box(x, y, fixture.height, type ? fixture.tone : SPINE_TONE, layer);
        if (type) {
          g.setAttribute('data-fixture', kind);
          goods(g, x, y, type, kind, fixture.height);
        }
      }
    }
  }

  for (const department of R.departments || []) {
    const h = (FIXTURES[department.fixture] || FIXTURES.shelf).height;
    const [sx, sy] = P(department.x + 1.5, department.y + .5, h + 14);
    const u = Math.hypot(A, B), w = department.name.length * 6 + 12;
    const label = el('g', { transform: `matrix(${A / u} ${B / u} 0 1 ${sx} ${sy})`, 'aria-label': department.name }, layers[W + H]);
    el('rect', { x: -w / 2, y: -12, width: w, height: 15, rx: 1, fill: '#c8102e' }, label);
    const text = el('text', { x: 0, y: -.5, 'text-anchor': 'middle', 'font-size': 11, 'font-family': 'Mulish, sans-serif', fill: '#fff' }, label);
    text.textContent = department.name.toUpperCase();
  }

  const unit = Math.hypot(A, B), [ex, ey] = P(1, signY, WALL - 7);
  const sign = el('g', { transform: `matrix(${A / unit} ${-B / unit} 0 1 ${ex} ${ey})` }, layers[Math.floor(signY)]);
  if (meny) {
    // Original flat logo on red, with 50% logo-height clear space.
    el('rect', { x: 0, y: -7, width: 96, height: 30, fill: '#c8102e' }, sign);
    el('image', { href: '/grocery-bot-lobby-designs/static/assets/meny-flat-outline.svg', x: 30, y: .5, width: 36, height: 15 }, sign);
  } else {
    el('image', { href: '/grocery-bot-lobby-designs/static/assets/grocery-bot-icon.svg', width: 15, height: 15 }, sign);
    el('text', { x: 20, y: 12, 'font-family': 'Mulish, Arial, sans-serif', 'font-weight': 900, 'font-size': 12.5, fill: '#c8102e' }, sign).textContent = 'Grocery Bot';
  }

  const GB = window.GroceryBot;
  const CREW = [['bean', 'red'], ['round', 'milk'], ['box', 'leaf'], ['tall', 'carrot'], ['dome', 'plum']]
    .map(([shape, color]) => ({ shape, color: GB.COLORS[color] }));
  const frames = R.frames.map(round => round.map(([x, y, inv]) => [x, y, inv.map(k => R.types[k])]));
  const last = frames.length - 1, FIRST = 12;
  const facing = [], moods = [];
  frames[0].forEach((_, i) => {
    let face = { gaze: 0, back: false };
    let glad = -1;
    for (let r = 0; r <= last; r++) {
      const [x0, y0, inv0] = frames[r][i];
      const [x1, y1, inv1] = frames[Math.min(r + 1, last)][i];
      if (x1 > x0) face = { gaze: 1, back: false };
      else if (y1 > y0) face = { gaze: -1, back: false };
      else if (x1 < x0 || y1 < y0) face = { gaze: 0, back: true };
      const event = x1 !== x0 || y1 !== y0 ? 'move' : inv1.length > inv0.length ? 'pick' : inv1.length < inv0.length ? 'drop' : 'wait';
      if (event === 'drop') glad = r + 1;
      (facing[r] = facing[r] || [])[i] = face;
      (moods[r] = moods[r] || [])[i] = { event, glad: glad >= r };
    }
  });

  const bots = frames[0].map(() => {
    const g = el('g', { class: 'bot' });
    const shadow = el('ellipse', { cx: 0, cy: 0, rx: 9, ry: 4.5, fill: 'rgba(23,20,18,.16)' }, g);
    const pose = el('g', {}, g);
    return { g, shadow, pose, layer: -1, key: '' };
  });

  function drawBot(bot, i, r, f, now, next, clock) {
    const state = moods[r][i], face = facing[r][i];
    const lift = Math.sin(Math.PI * f);
    const hop = { move: 3.4, pick: 4.5, drop: 7 }[state.event] * lift || 0;
    const [x0, y0] = now[i], [x1, y1] = next[i];
    const lean = state.event === 'move' ? Math.sign((x1 - x0) - (y1 - y0)) * 7 * lift : 0;
    const breath = state.event === 'wait' ? 1 + .03 * Math.sin(clock / 380 + i * 1.3) : 1;
    const blink = ((clock / 1000 + i * 1.73) % 3.9) < .13;
    const mood = (state.event === 'drop' && f > .4) || (state.glad && state.event !== 'drop') ? 'happy' : blink ? 'blink' : 'calm';
    const items = (f > .5 ? next : now)[i][2];
    const key = [mood, face.gaze, face.back, items.join()].join('|');
    if (key !== bot.key) {
      bot.key = key;
      bot.pose.innerHTML = GB.markup({ ...CREW[i % CREW.length], mood, gaze: face.gaze, back: face.back, items, palette: COLORS });
    }
    bot.pose.setAttribute('transform', `translate(0 ${(-hop).toFixed(2)}) rotate(${lean.toFixed(2)}) scale(.85 ${(.85 * breath).toFixed(3)})`);
    bot.shadow.setAttribute('rx', (9 - hop * .5).toFixed(2));
  }

  const FOOT = .3;
  function frontLayer(bx, by) {
    let first = layers.length;
    for (let cx = Math.floor(bx) - 2; cx <= Math.floor(bx) + 2; cx++) {
      for (let cy = Math.floor(by) - 2; cy <= Math.floor(by) + 2; cy++) {
        if (cx < 0 || cy < 0 || cx >= X || cy >= Y || !solid(cx, cy)) continue;
        if ((cx >= bx + FOOT && cy + 1 > by - FOOT) || (cy >= by + FOOT && cx + 1 > bx - FOOT)) first = Math.min(first, cx + cy);
      }
    }
    return first - 1;
  }

  const rr = (u0, u1, v0, v1, ru, rv) =>
    `M${u0 + ru} ${v0}H${u1 - ru}A${ru} ${rv} 0 0 1 ${u1} ${v0 + rv}V${v1 - rv}A${ru} ${rv} 0 0 1 ${u1 - ru} ${v1}H${u0 + ru}A${ru} ${rv} 0 0 1 ${u0} ${v1 - rv}V${v0 + rv}A${ru} ${rv} 0 0 1 ${u0 + ru} ${v0}Z`;
  const LOGO = '<path d="M-11.5 -6C-11.5 -15 -6.8 -19.5 0 -19.5S11.5 -15 11.5 -6C11.5 -2 9.4 0 5.2 0H-5.2C-9.4 0 -11.5 -2 -11.5 -6Z" fill="#fff"/>' +
    '<ellipse cx="-4.2" cy="-9" rx="2.5" ry="3.5" fill="#c8102e"/><ellipse cx="4.2" cy="-9" rx="2.5" ry="3.5" fill="#c8102e"/>' +
    '<path d="M-8.4 -26.6H8.4L6.8 -21H-6.8Z" fill="#fff"/>';

  function truckMarkup(dock, s) {
    const { CARGO, GAP, CAB, TOP, CAB_TOP, FLOOR } = TRUCK;
    const x0 = dock + .06, x1 = dock + .94, r = 0;
    const c0 = r - CARGO, k1 = c0 - GAP, k0 = k1 - CAB;
    const v = z => -z;
    const eyeU = [k0 + .2, k0 + .42];
    const door = 21 * (1 - s.open);
    const goodsColor = type => COLORS[type] || '#b3a994';
    const [lx, ly] = P(x1, r - .18);
    let out = `<polygon points="${pts([P(x0 - .04, k0 - .05), P(x1 + .2, k0 - .05), P(x1 + .2, r + .12), P(x0 - .04, r + .12)])}" fill="rgba(23,20,18,.13)"/>`;
    out += `<g transform="translate(0 ${-(s.bounce || 0)})">`;
    out += `<g transform="matrix(${-A} ${B} 0 1 ${x1 * A} ${x1 * B})">`;
    out += `<path d="${rr(k0, k1, v(CAB_TOP), v(FLOOR - 1), .16, 5)}" fill="#c8102e"/>`;
    out += `<ellipse cx="${k1 - .2}" cy="${v(CAB_TOP - 5.5)}" rx=".07" ry="3" fill="#fff" opacity=".28"/>`;
    out += s.happy
      ? `<path d="${eyeU.map(u => `M${u - .08} ${v(15)}Q${u} ${v(21)} ${u + .08} ${v(15)}L${u + .05} ${v(15)}Q${u} ${v(18.4)} ${u - .05} ${v(15)}Z`).join('')}" fill="#fff"/>`
      : eyeU.map(u => `<ellipse cx="${u}" cy="${v(16.5)}" rx=".075" ry="${s.blink ? .5 : 3.6}" fill="#fff"/>`).join('');
    out += `<path d="${rr(c0, r, v(TOP), v(FLOOR - 1), .08, 3)}" fill="#f1ece8"/>`;
    out += `<rect x="${c0}" y="${v(FLOOR + 2)}" width="${CARGO}" height="3" fill="#c8102e"/>`;
    out += `<rect x="${k0 + .05}" y="${v(FLOOR)}" width="${r - k0 - .1}" height="3.6" fill="#2b2522"/>`;
    for (const u of [r - .45, c0 + .5, k0 + .32]) {
      out += `<ellipse cx="${u}" cy="${v(3.4)}" rx=".15" ry="3.6" fill="#2b2522"/><ellipse cx="${u}" cy="${v(3.4)}" rx=".06" ry="1.5" fill="#cfc7c1"/>`;
    }
    out += '</g>';
    out += `<g transform="matrix(${A / unit} ${-B / unit} 0 1 ${lx} ${ly - (meny ? 23 : 15)})">`;
    if (meny) {
      out += '<rect x="5" y="-8" width="28" height="16" fill="#c8102e"/><image href="/grocery-bot-lobby-designs/static/assets/meny-flat-outline.svg" x="10" y="-4" width="18" height="8"/></g>';
    } else {
      out += `<rect x="0" y="-8" width="8.5" height="8.5" rx="2.2" fill="#c8102e"/><g transform="translate(4.25 -.3) scale(.22)">${LOGO}</g>`;
      out += '<text x="11" y="-1.6" font-family="Mulish, Arial, sans-serif" font-weight="900" font-size="6.2" fill="#c8102e">Grocery Bot</text></g>';
    }
    out += `<g transform="matrix(${A} ${B} 0 1 ${-r * A} ${r * B})">`;
    out += `<rect x="${x0}" y="${v(TOP)}" width="${x1 - x0}" height="${TOP - FLOOR + 1}" rx=".05" fill="#e2dcd6"/>`;
    out += `<rect x="${x0 + .07}" y="${v(TOP - 2)}" width="${x1 - x0 - .14}" height="${TOP - FLOOR - 3}" fill="#3d3532"/>`;
    const w = (x1 - x0 - .2) / 3;
    s.load.slice(0, 6).forEach((type, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      out += `<rect x="${x0 + .1 + col * w + .01}" y="${v(FLOOR + 1 + (row + 1) * 6.4)}" width="${w - .02}" height="6" rx=".02" fill="${goodsColor(type)}"/>`;
    });
    if (door > .2) {
      out += `<rect x="${x0 + .07}" y="${v(TOP - 2)}" width="${x1 - x0 - .14}" height="${door}" fill="#ece7e3"/>`;
      for (let i = 0; i < Math.floor(door / 3.2); i++) {
        out += `<rect x="${x0 + .07}" y="${v(TOP - 2) + 3.2 * (i + 1)}" width="${x1 - x0 - .14}" height=".5" fill="#d6cfc9"/>`;
      }
    }
    const lamp = s.hazard ? '#f2b441' : '#c8102e';
    out += `<rect x="${x0 + .02}" y="${v(FLOOR + 1.6)}" width=".12" height="2.4" rx=".03" fill="${lamp}"/>`;
    out += `<rect x="${x1 - .14}" y="${v(FLOOR + 1.6)}" width=".12" height="2.4" rx=".03" fill="${lamp}"/>`;
    out += `<rect x="${x0}" y="${v(FLOOR - .5)}" width="${x1 - x0}" height="3" fill="#2b2522"/></g>`;
    out += `<polygon points="${pts([P(x0, k0 + .08, CAB_TOP), P(x1, k0 + .08, CAB_TOP), P(x1, k1, CAB_TOP), P(x0, k1, CAB_TOP)])}" fill="#d93a52"/>`;
    out += `<polygon points="${pts([P(x0, c0, TOP), P(x1, c0, TOP), P(x1, r, TOP), P(x0, r, TOP)])}" fill="#fbfaf8"/>`;
    return out + '</g>';
  }

  function tagMarkup(dock, order, mask) {
    const [cx, cy] = P(dock + .5, -1.1, TRUCK.TOP + 16);
    const w = order.length * 7 + 6;
    let out = `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})"><g class="tag-pop">`;
    out += `<rect x="${-w / 2}" y="-7" width="${w}" height="12" rx="6" fill="#fff" stroke="#e1dcd8" stroke-width=".6"/>`;
    order.forEach((type, i) => {
      const color = COLORS[type] || '#b3a994';
      out += `<rect x="${-w / 2 + 3.6 + i * 7}" y="-3.6" width="5" height="5" rx="1.2" fill="${mask >> i & 1 ? color : 'none'}" stroke="${color}" stroke-width=".8"/>`;
    });
    return out + '</g></g>';
  }

  const DOCKED = 0, LEAVING = 1;
  const truckFrames = R.trucks.map(round => round.map(([state, back, order, mask]) => ({ state, back, order: order.map(k => R.types[k]), mask })));
  // Store the start of each trip in the replay so seeking and looping remain
  // deterministic. A shorter trip must still start its departure at zero.
  const departures = BAYS.map(() => 0);
  truckFrames.forEach((round, r) => round.forEach((frame, i) => {
    if (frame.state === LEAVING) departures[i] = r;
    frame.departedAt = departures[i];
  }));
  const trucks = BAYS.map(([dock]) => {
    const g = el('g', { class: 'truck' }, layers[dock]);
    const tag = el('g', { class: 'truck-tag' }, layers[layers.length - 1]);
    return { dock, g, tag, key: '', tagKey: '' };
  });
  const outCubic = u => 1 - Math.pow(1 - u, 3);
  const clamp01 = u => Math.max(0, Math.min(1, u));

  function drawTruck(truck, i, r, raw, clock) {
    const now = truckFrames[r][i], next = truckFrames[Math.min(r + 1, last)][i];
    const { PARKED, AWAY } = TRUCK;
    let rear = PARKED, open = 1, hazard = false, moving = false, happy = false, tagOpacity = 1, pop = 1;
    let shown = raw > .5 && next.order.join() === now.order.join() ? next : now;
    if (now.state === DOCKED) {
      if (next.state === LEAVING && raw > .5) happy = true;
    } else {
      const since = r - now.departedAt + raw;
      const until = now.back - raw;
      if (since < 2.6 && (now.state === LEAVING || since < until)) {
        happy = true;
        open = 1 - clamp01(since / .35);
        tagOpacity = 1 - clamp01((since - .15) / .3);
        const drive = clamp01((since - .4) / 2);
        rear = PARKED + (AWAY - PARKED) * drive * drive * drive;
        moving = since > .4;
      } else {
        const back = clamp01(1 - (until - .35) / 2.25);
        rear = AWAY + (PARKED - AWAY) * outCubic(back);
        open = clamp01(1 - until / .35);
        hazard = until > .35 && Math.floor(clock / 160) % 2 === 0;
        moving = until > .35 && until < 2.6;
        tagOpacity = clamp01((.6 - until) / .3);
        pop = 1 + .35 * Math.sin(Math.PI * clamp01((.6 - until) / .6));
      }
      if (now.state === LEAVING) shown = now;
      else shown = { order: now.order, mask: 0 };
    }
    const visible = rear > AWAY + .3;
    truck.g.style.display = visible ? '' : 'none';
    truck.tag.style.display = visible && tagOpacity > 0 ? '' : 'none';
    if (!visible) return;

    const blink = ((clock / 1000 + truck.dock * .37) % 3.4) < .13;
    const bounce = moving ? .6 * Math.abs(Math.sin(clock / 55)) : 0;
    const load = shown.order.filter((_, k) => shown.mask >> k & 1);
    const key = [open.toFixed(2), hazard, happy, blink, bounce.toFixed(1), load.join()].join('|');
    if (key !== truck.key) {
      truck.key = key;
      truck.g.innerHTML = truckMarkup(truck.dock, { open, hazard, happy, blink, bounce, load });
    }
    const [dx, dy] = [-rear * A, rear * B];
    truck.g.setAttribute('transform', `translate(${dx.toFixed(1)} ${dy.toFixed(1)})`);
    if (tagOpacity > 0) {
      const tagKey = shown.order.join() + '|' + shown.mask;
      if (tagKey !== truck.tagKey) {
        truck.tagKey = tagKey;
        truck.tag.innerHTML = tagMarkup(truck.dock, shown.order, shown.mask);
      }
      truck.tag.setAttribute('transform', `translate(${dx.toFixed(1)} ${(dy - (1 - tagOpacity) * 4).toFixed(1)})`);
      truck.tag.setAttribute('opacity', tagOpacity.toFixed(2));
      const inner = truck.tag.firstChild && truck.tag.firstChild.firstChild;
      if (inner) inner.setAttribute('transform', `scale(${pop.toFixed(3)})`);
    }
  }

  const ease = f => f * f * (3 - 2 * f);

  function draw(t, clock = t) {
    const r = Math.min(Math.floor(t / ROUND_MS), last);
    const raw = r === last ? 0 : (t - r * ROUND_MS) / ROUND_MS;
    const f = ease(raw);
    const now = frames[r], next = frames[Math.min(r + 1, last)];
    const placed = bots.map((bot, i) => {
      const [x0, y0] = now[i], [x1, y1] = next[i];
      const x = x0 + (x1 - x0) * f + .5, y = y0 + (y1 - y0) * f + .5;
      const [sx, sy] = P(x, y);
      bot.g.setAttribute('transform', `translate(${sx.toFixed(1)} ${sy.toFixed(1)})`);
      drawBot(bot, i, r, raw, now, next, clock);
      return { bot, depth: x + y, layer: frontLayer(x, y) };
    });
    placed.sort((a, b) => a.depth - b.depth).forEach(({ bot, layer }) => layers[layer].appendChild(bot.g));
    trucks.forEach((truck, i) => drawTruck(truck, i, r, raw, clock));
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const start = Number((location.hash.match(/round=(\d+(?:\.\d+)?)/) || [])[1]);
  let t = (start >= 0 ? Math.min(start, last) : reduce.matches ? 150 : FIRST) * ROUND_MS;
  let playing = !reduce.matches, visible = true, wrapping = false, prev = 0;
  reduce.addEventListener('change', e => { playing = !e.matches; });

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(svg);

  function wrap() {
    wrapping = true;
    svg.classList.add('wrapping');
    setTimeout(() => {
      t = FIRST * ROUND_MS;
      draw(t, performance.now());
      svg.classList.remove('wrapping');
      wrapping = false;
    }, FADE_MS);
  }

  function tick(now) {
    if (prev && playing && visible && !wrapping && !document.hidden) {
      t += Math.min(now - prev, 100);
      if (t >= last * ROUND_MS) wrap();
      else draw(t, now);
    }
    prev = now;
    requestAnimationFrame(tick);
  }
  draw(t);
  requestAnimationFrame(tick);
  window.Arena = { svg, P, el, poly, pts, shade, COLORS, bays: BAYS, box: [minX, minY, maxX - minX, maxY - minY] };
})();
