(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  let data = null;
  const tip = document.createElement('div');
  tip.className = 'tip';
  tip.hidden = true;
  tip.setAttribute('aria-hidden', 'true');
  const numbers = new Intl.NumberFormat('en-GB');
  const count = value => value == null ? '–' : numbers.format(Math.round(value));
  const share = (value, digits = 1) => value == null ? '–' : `${(value * 100).toFixed(digits)}%`;
  const short = value => {
    if (value >= 1e6) return `${(value / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
    if (value >= 1e4) return `${Math.round(value / 1e3)}k`;
    if (value >= 1e3) return `${(value / 1e3).toFixed(1).replace(/\.0$/, '')}k`;
    return String(Math.round(value));
  };

  function node(tag, attrs, parent) {
    const el = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attrs || {})) el.setAttribute(key, value);
    if (parent) parent.append(el);
    return el;
  }

  function write(parent, x, y, value, cls, anchor = 'start', baseline = 'middle') {
    const el = node('text', { x, y, class: cls, 'text-anchor': anchor, 'dominant-baseline': baseline }, parent);
    el.textContent = value;
    return el;
  }

  function canvas(el, summary) {
    const width = Math.max(40, el.clientWidth);
    const height = Math.max(40, el.clientHeight);
    const svg = node('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': summary });
    el.replaceChildren(svg);
    return { svg, width, height };
  }

  function column(parent, x, y, w, h, cls, round) {
    if (h <= 0.4 || w <= 0) return null;
    const r = round ? Math.min(4, w / 2, h) : 0;
    const d = r
      ? `M${x},${y + h}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h}Z`
      : `M${x},${y + h}V${y}H${x + w}V${y + h}Z`;
    return node('path', { d, class: cls }, parent);
  }

  function row(parent, x, y, w, h, cls) {
    if (w <= 0.4 || h <= 0) return null;
    const r = Math.min(4, h / 2, w);
    const d = `M${x},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x + w - r},${y + h}H${x}Z`;
    return node('path', { d, class: cls }, parent);
  }

  function scale(max, steps) {
    if (!(max > 0)) return { top: 1, ticks: [0, 1] };
    const raw = max / steps;
    const magnitude = 10 ** Math.floor(Math.log10(raw));
    const step = Math.max(1, [1, 2, 2.5, 5, 10].map(m => m * magnitude).find(s => s >= raw));
    const top = Math.ceil(max / step) * step;
    const ticks = [];
    for (let t = 0; t <= top + 1e-9; t += step) ticks.push(t);
    return { top, ticks };
  }

  function show(x, y, title, lines) {
    tip.replaceChildren();
    const head = document.createElement('div');
    head.className = 'tip-title';
    head.textContent = title;
    tip.append(head);
    for (const line of lines) {
      const item = document.createElement('div');
      item.className = 'tip-row';
      if (line.key) {
        const key = document.createElement('i');
        key.className = `tip-key ${line.key}`;
        item.append(key);
      }
      const value = document.createElement('b');
      value.textContent = line.value;
      item.append(value);
      if (line.label) {
        const text = document.createElement('span');
        text.textContent = line.label;
        item.append(text);
      }
      tip.append(item);
    }
    tip.hidden = false;
    const box = tip.getBoundingClientRect();
    let left = x + 14;
    if (left + box.width > innerWidth - 8) left = x - box.width - 14;
    let top = y - box.height - 12;
    if (top < 8) top = y + 16;
    tip.style.left = `${Math.max(8, left)}px`;
    tip.style.top = `${Math.min(innerHeight - box.height - 8, top)}px`;
  }

  function hide() {
    tip.hidden = true;
  }

  function interact(svg, items, describe) {
    let current = -1;
    const select = (index, point) => {
      items.forEach((item, i) => item.band?.classList.toggle('on', i === index));
      current = index;
      if (index < 0) return hide();
      const box = items[index].hit.getBoundingClientRect();
      const [title, lines] = describe(index);
      show(point ? point.clientX : box.left + box.width / 2, point ? point.clientY : box.top + Math.min(24, box.height / 2), title, lines);
    };
    items.forEach((item, index) => {
      item.hit.addEventListener('pointermove', event => select(index, event));
      item.hit.addEventListener('pointerleave', () => select(-1));
    });
    if (!items.length) return;
    svg.setAttribute('tabindex', '0');
    svg.addEventListener('focus', () => select(Math.max(0, current)));
    svg.addEventListener('blur', () => select(-1));
    svg.addEventListener('keydown', event => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      select((Math.max(0, current) + step + items.length) % items.length);
    });
  }

  function columns(el, options) {
    const { rows, series } = options;
    const { svg, width, height } = canvas(el, options.summary);
    const totals = rows.map(r => series.reduce((sum, s) => sum + (r[s.key] || 0), 0));
    const y = scale(Math.max(0, ...totals), height < 150 ? 2 : 3);
    const left = Math.max(...y.ticks.map(t => short(t).length)) * 6.4 + 8;
    const top = options.labels ? 16 : 6;
    const bottom = 18;
    const plotWidth = width - left - 2;
    const plotHeight = height - top - bottom;
    const at = value => top + plotHeight - (value / y.top) * plotHeight;
    for (const t of y.ticks) {
      node('line', { x1: left, x2: width, y1: Math.round(at(t)) + 0.5, y2: Math.round(at(t)) + 0.5, class: t ? 'grid-line' : 'axis-line' }, svg);
      write(svg, left - 6, at(t), short(t), 'tick', 'end');
    }
    const slot = plotWidth / rows.length;
    const barWidth = Math.max(2, Math.min(24, slot * (rows.length > 20 ? 0.66 : 0.6)));
    const bands = node('g', {}, svg);
    svg.insertBefore(bands, svg.firstChild);
    const items = [];
    const ticks = rows.map((r, i) => [i, r.tick]).filter(([, t]) => t)
      .map(([i, t]) => [i, write(svg, left + slot * i + slot / 2, height - 6, t, 'tick', 'middle')]);
    const widest = Math.max(0, ...ticks.map(([, el]) => el.getComputedTextLength()));
    const spacing = Math.min(plotWidth, ...ticks.slice(1).map(([i], n) => (i - ticks[n][0]) * slot));
    const room = Math.max(1, Math.ceil((widest + 8) / spacing));
    ticks.forEach(([, el], n) => {
      if (n % room) el.remove();
    });
    rows.forEach((r, i) => {
      const center = left + slot * i + slot / 2;
      const x = center - barWidth / 2;
      const parts = series.filter(s => (r[s.key] || 0) > 0);
      let sum = 0;
      parts.forEach((s, j) => {
        const lower = at(sum);
        sum += r[s.key];
        const upper = at(sum);
        const gapTop = j < parts.length - 1 ? 1 : 0;
        const gapBottom = j > 0 ? 1 : 0;
        column(svg, x, upper + gapTop, barWidth, lower - upper - gapTop - gapBottom, `m-${s.cls}`, j === parts.length - 1);
      });
      if (options.labels && totals[i]) write(svg, center, at(totals[i]) - 8, short(totals[i]), 'val', 'middle');
      const band = node('rect', { x: left + slot * i, y: top, width: slot, height: plotHeight, class: 'hover-band' }, bands);
      const hit = node('rect', { x: left + slot * i, y: 0, width: slot, height, class: 'hit' }, svg);
      items.push({ band, hit });
    });
    interact(svg, items, options.describe);
  }

  function bars(el, groups, summary) {
    const { svg, width, height } = canvas(el, summary);
    if (groups.length > 1 && height / groups.reduce((n, g) => n + g.rows.length + 1, 0) < 13) groups = groups.slice(-1);
    const lines = groups.reduce((n, g) => n + g.rows.length + (g.title ? 1 : 0), 0);
    const pitch = Math.min(24, height / lines);
    const barHeight = Math.max(4, Math.min(14, pitch - 7));
    const probe = groups.flatMap(g => g.rows.map(r => write(svg, 0, -20, r.label, 'lbl')));
    const labelWidth = Math.min(width * 0.5, Math.max(...probe.map(t => t.getComputedTextLength())) + 10);
    probe.forEach(t => t.remove());
    const valueWidth = groups.some(g => g.conversion) ? 74 : 40;
    const plotWidth = Math.max(10, width - labelWidth - valueWidth);
    const items = [];
    let y = 0;
    for (const group of groups) {
      if (group.title) write(svg, 0, y + pitch / 2 + 1, group.title, 'tick');
      y += group.title ? pitch : 0;
      const max = Math.max(1, ...group.rows.map(r => r.value));
      const base = group.rows[0]?.value;
      group.rows.forEach((r, i) => {
        const middle = y + pitch / 2;
        const name = write(svg, 0, middle, r.label, 'lbl');
        for (let cut = r.label.length - 1; cut > 3 && name.getComputedTextLength() > labelWidth - 8; cut--) {
          name.textContent = `${r.label.slice(0, cut)}…`;
        }
        const w = (r.value / max) * plotWidth;
        const cls = group.ramp ? `m-r${Math.min(5, i + 1)}` : group.cls || 'm-s1';
        row(svg, labelWidth, middle - barHeight / 2, Math.max(r.value ? 2 : 0, w), barHeight, cls);
        const text = write(svg, labelWidth + w + 6, middle, count(r.value), 'val');
        if (group.conversion && i > 0 && base) {
          const note = node('tspan', { class: 'val-muted', dx: 5 }, text);
          note.textContent = share(r.value / base, 0);
        }
        const hit = node('rect', { x: 0, y, width, height: pitch, class: 'hit' }, svg);
        items.push({ hit, describe: () => [r.label, [
          { value: count(r.value), label: group.unit },
          ...(group.conversion && i > 0 && base ? [{ value: share(r.value / base, 0), label: `of ${group.rows[0].label.toLowerCase()}` }] : []),
        ]] });
        y += pitch;
      });
    }
    interact(svg, items, i => items[i].describe());
  }

  function spark(svg, values) {
    const width = svg.clientWidth || 80;
    const height = svg.clientHeight || 30;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.replaceChildren();
    if (!values.length) return;
    const max = Math.max(1, ...values);
    const x = i => values.length === 1 ? width : (i / (values.length - 1)) * (width - 4) + 1;
    const y = v => height - 3 - (v / max) * (height - 7);
    const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
    node('path', { d: `${line}L${x(values.length - 1)},${height}L${x(0)},${height}Z`, class: 'wash-s1' }, svg);
    node('path', { d: line, class: 'ln-s1' }, svg);
    node('circle', { cx: x(values.length - 1), cy: y(values[values.length - 1]), r: 3, class: 'm-s1 ring' }, svg);
  }

  function meter(svg, value) {
    const width = svg.clientWidth || 80;
    const height = svg.clientHeight || 30;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.replaceChildren();
    const y = height - 9;
    row(svg, 0, y, width, 6, 'm-r1');
    row(svg, 0, y, Math.max(0, Math.min(1, value)) * width, 6, 'm-s1');
  }

  function tableView(card, head, rows) {
    const chart = card.querySelector('.chart');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'view-toggle';
    button.textContent = 'Table';
    button.setAttribute('aria-pressed', 'false');
    card.querySelector('.card-head').append(button);
    button.addEventListener('click', () => {
      const on = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(on));
      if (on) {
        const table = document.createElement('div');
        table.className = 'chart-table';
        const t = document.createElement('table');
        const thead = t.createTHead().insertRow();
        for (const h of head) {
          const th = document.createElement('th');
          th.textContent = h;
          thead.append(th);
        }
        const body = t.createTBody();
        for (const r of rows()) {
          const tr = body.insertRow();
          for (const cell of r) tr.insertCell().textContent = cell;
        }
        table.append(t);
        chart.replaceChildren(table);
      } else {
        draw(chart);
      }
    });
    return () => button.getAttribute('aria-pressed') === 'true';
  }

  const plural = (n, one, many) => n === 1 ? one : many;

  const charts = {
    games: el => columns(el, {
      rows: data.buckets,
      series: [{ key: 'ranked', cls: 's1' }, { key: 'practice', cls: 's2' }],
      summary: `Ranked and practice games per ${data.unit}, ${data.label.toLowerCase()}.`,
      describe: i => {
        const b = data.buckets[i];
        return [b.title, [
          { value: count(b.ranked), label: 'ranked', key: 's1' },
          { value: count(b.practice), label: 'practice', key: 's2' },
        ]];
      },
    }),
    players: el => columns(el, {
      rows: data.buckets.map(b => ({ ...b, returning: b.active - b.first })),
      series: [{ key: 'returning', cls: 'muted' }, { key: 'first', cls: 's1' }],
      summary: `Players with a ranked game per ${data.unit}; first ranked games highlighted.`,
      describe: i => {
        const b = data.buckets[i];
        return [b.title, [
          { value: count(b.active), label: 'ranked players' },
          { value: count(b.first), label: 'first ranked game', key: 's1' },
          { value: count(b.signups), label: 'new accounts' },
        ]];
      },
    }),
    journey: el => bars(el, [
      { rows: data.journey, ramp: true, conversion: true, unit: 'accounts' },
    ], 'How far accounts got, from signing up to prize eligibility.'),
    ratings: el => {
      if (!data.ratings.length) return blank(el, 'No rated players yet');
      columns(el, {
        rows: data.ratings.map((r, i) => ({ ...r, tick: i % 2 ? '' : r.label })),
        series: [{ key: 'value', cls: 's1' }],
        labels: true,
        summary: 'Rated players by rating, in steps of 50.',
        describe: i => [`Rating ${data.ratings[i].from}–${data.ratings[i].to}`, [
          { value: count(data.ratings[i].value), label: plural(data.ratings[i].value, 'player', 'players') },
        ]],
      });
    },
    tiers: el => bars(el, [{ rows: data.tiers, ramp: false, unit: 'players' }], 'Rated players per rank.'),
    engagement: el => columns(el, {
      rows: data.engagement.map(e => ({ ...e, tick: e.label })),
      series: [{ key: 'value', cls: 's1' }],
      labels: true,
      summary: 'Players by number of ranked games played in range.',
      describe: i => [`${data.engagement[i].label} ranked ${data.engagement[i].label === '1' ? 'game' : 'games'}`, [
        { value: count(data.engagement[i].value), label: 'players' },
      ]],
    }),
  };

  function blank(el, text) {
    const { svg } = canvas(el, text);
    write(svg, 0, 10, text, 'val-muted');
  }

  const tables = {
    games: [['Period', 'Ranked', 'Practice'], () => data.buckets.map(b => [b.title, count(b.ranked), count(b.practice)])],
    players: [['Period', 'Players', 'First ranked', 'New accounts'], () => data.buckets.map(b => [b.title, count(b.active), count(b.first), count(b.signups)])],
    journey: [['Step', 'Accounts'], () => data.journey.map(r => [r.label, count(r.value)])],
    ratings: [['Rating', 'Players'], () => data.ratings.map(r => [`${r.from}–${r.to}`, count(r.value)])],
    tiers: [['Rank', 'Players'], () => data.tiers.map(r => [r.label, count(r.value)])],
    engagement: [['Ranked games', 'Players'], () => data.engagement.map(e => [e.label, count(e.value)])],
  };

  const tableOn = {};
  function draw(el) {
    const name = el.dataset.chart;
    if (tableOn[name]?.()) return;
    charts[name]?.(el);
  }

  function drawAll() {
    hide();
    document.querySelectorAll('[data-chart]').forEach(draw);
    document.querySelectorAll('[data-spark]').forEach(svg => spark(svg, data.buckets.map(b => b[svg.dataset.spark])));
    document.querySelectorAll('[data-meter]').forEach(svg => meter(svg, Number(svg.dataset.meter)));
  }

  function render(stats) {
    data = stats;
    const dash = document.querySelector('.dash');
    if (!tip.isConnected) dash.append(tip);
    document.querySelectorAll('[data-chart]').forEach(el => {
      const name = el.dataset.chart;
      if (tables[name]) tableOn[name] = tableView(el.closest('.card'), tables[name][0], tables[name][1]);
    });
    let pending = 0;
    const sizes = new WeakMap();
    const observer = new ResizeObserver(entries => {
      const changed = entries.some(entry => {
        const next = `${Math.round(entry.contentRect.width)}x${Math.round(entry.contentRect.height)}`;
        const same = sizes.get(entry.target) === next;
        sizes.set(entry.target, next);
        return !same;
      });
      if (!changed) return;
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(drawAll);
    });
    document.querySelectorAll('[data-chart], [data-spark], [data-meter]').forEach(el => observer.observe(el));
    drawAll();
    document.fonts?.ready.then(drawAll);
  }

  window.AdminCharts = { render };
})();
