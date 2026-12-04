import {
  DEFAULT_MIN_MATCHES, formatDelta, formatRating, formatScore, normalizeRanked, normalizeTier, placementLabel, playerHref, rankedPhase, replayHref, seasonName, slotWhen,
} from './site-data.js';
import { botSvg } from './looks.js';

export const API_TIMEOUT_MS = 8000;

const inflight = new Map();

export function api(path, { method = 'GET', body, timeout = API_TIMEOUT_MS, fetchImpl = globalThis.fetch } = {}) {
  if (method !== 'GET' || body !== undefined || fetchImpl !== globalThis.fetch) return request(path, { method, body, timeout, fetchImpl });
  if (!inflight.has(path)) inflight.set(path, request(path, { method, timeout, fetchImpl }).finally(() => inflight.delete(path)));
  return inflight.get(path);
}

async function request(path, { method, body, timeout, fetchImpl }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const headers = { accept: 'application/json' };
    if (body !== undefined) headers['content-type'] = 'application/json';
    const response = await fetchImpl(path, { method, credentials: 'include', signal: controller.signal, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    let data = null;
    try { data = await response.json(); } catch { data = null; }
    return { ok: response.ok, status: response.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally {
    clearTimeout(timer);
  }
}

export function busy(button, on) {
  if (!button) return;
  button.disabled = on;
  if (on) button.setAttribute('aria-busy', 'true');
  else button.removeAttribute('aria-busy');
}

export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key in node && typeof value !== 'string') node[key] = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function wakeBot(node) {
  if (!node || node.gbLive) return;
  if (!window.GroceryBot?.live) return;
  if (!node.isConnected) { requestAnimationFrame(() => wakeBot(node)); return; }
  node.gbLive = window.GroceryBot.live(node, { shape: node.dataset.shape, color: node.dataset.color || 'red', kind: node.dataset.eyes, state: node.dataset.state || 'idle', follow: 'follow' in node.dataset });
}

export function liveBot(state = 'idle', className = 'empty-bot') {
  const node = h('div', { class: className, 'aria-hidden': 'true', dataset: { liveBot: '', color: 'red', state } });
  queueMicrotask(() => wakeBot(node));
  return node;
}

export function setBotState(node, state) {
  if (!node) return;
  node.dataset.state = state;
  if (node.gbLive) node.gbLive.set({ state });
  else wakeBot(node);
}

export function note(container, text, { retry, bot } = {}) {
  const box = h('div', { class: 'empty-games' },
    bot ? liveBot(bot) : null,
    h('p', { class: 'fine', text }),
    retry ? h('button', { type: 'button', class: 'small-button', onclick: retry, text: 'Try again' }) : null);
  container.replaceChildren(box);
  return box;
}

export function skeletonRows(tbody, cols, rows) {
  tbody.replaceChildren(...Array.from({ length: rows }, () => h('tr', { class: 'skeleton', 'aria-hidden': 'true' }, ...Array.from({ length: cols }, () => h('td', {}, h('span', { class: 'shimmer' }))))));
}

export function deltaNode(value) {
  const d = formatDelta(value);
  return h('span', { class: `delta ${d.dir}`, title: d.label }, h('span', { class: 'sr-only', text: `${d.label}: ` }), h('span', { 'aria-hidden': 'true', text: d.text }));
}

export function changeNode(row, minMatches = DEFAULT_MIN_MATCHES) {
  if (Number.isFinite(row.delta) || !Number.isFinite(row.matches) || row.matches >= minMatches) return deltaNode(row.delta);
  return h('span', { class: 'delta none', title: `${row.matches} of ${minMatches} ranked games played. The rating shows after ${minMatches}.`, text: `${row.matches}/${minMatches}` });
}

export function nameNode(name, accountId) {
  const href = playerHref(accountId);
  return href ? h('a', { href, class: 'player-name', title: name, text: name }) : h('span', { class: 'player-name', title: name, text: name });
}

export function th(text, cls = '', abbr = '') {
  return h('th', { scope: 'col', class: cls || null, title: abbr || null, text });
}

const EMBLEMS = {
  unranked: ['#6d6579', '#3a3442', '#fff', '<circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2.6"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/>'],
  bag: ['#aab4bf', '#5c6672', '#fff', '<path d="M6.5 9.5h11l1 10.5h-13z" fill="currentColor"/><path d="M9 9.5V8a3 3 0 0 1 6 0v1.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'],
  basket: ['#e29a5c', '#8a4f23', '#fff', '<path d="M4 10.5h16l-2.2 8.5H6.2z" fill="currentColor"/><path d="M8 10.5 11 5M16 10.5 13 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'],
  cart: ['#eef2f7', '#8d97a7', '#2b2f38', '<path d="M3 5h2.6l2.2 10h10l2-7H6.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="9" cy="18.6" r="1.7" fill="currentColor"/><circle cx="16.5" cy="18.6" r="1.7" fill="currentColor"/>'],
  forklift: ['#ffe07a', '#c8901a', '#4a3206', '<path d="M3 7h7.5l2 5v5H3z" fill="currentColor"/><path d="M15 4v13.5h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="6" cy="18" r="2.1" fill="currentColor" stroke="#c8901a" stroke-width="1.2"/><circle cx="11.5" cy="18" r="1.7" fill="currentColor" stroke="#c8901a" stroke-width="1.2"/>'],
  truck: ['#5fe6ad', '#118656', '#fff', '<path d="M1.5 6h12.5v10H1.5z" fill="currentColor"/><path d="M14 8.6h4l3 3.8V16h-7z" fill="currentColor"/><g fill="currentColor" stroke="#118656" stroke-width="1.2"><circle cx="5" cy="17.4" r="1.9"/><circle cx="9.6" cy="17.4" r="1.9"/><circle cx="17.8" cy="17.4" r="1.9"/></g>'],
  roadtrain: ['#6dbdff', '#1d55c4', '#fff', '<path d="M.5 8h8v8h-8zM9.5 8h8v8h-8zM18.5 10h3l2 2.5V16h-5z" fill="currentColor"/><g fill="currentColor" stroke="#1d55c4" stroke-width="1"><circle cx="3" cy="17.3" r="1.6"/><circle cx="6.5" cy="17.3" r="1.6"/><circle cx="12" cy="17.3" r="1.6"/><circle cx="15.5" cy="17.3" r="1.6"/><circle cx="21" cy="17.3" r="1.6"/></g>'],
  warehouse: ['#ff6a83', '#9c0b23', '#fff', '<path d="M3 10.2 12 4.5l9 5.7V20H3z" fill="currentColor"/><path d="M8.5 20v-6.5h7V20M8.5 15.7h7M8.5 17.9h7" fill="none" stroke="#9c0b23" stroke-width="1.3"/>'],
};
const LEVEL = Object.fromEntries(Object.keys(EMBLEMS).map((id, i) => [id, i]));
const HEX = 'M24 2.5 42.6 13.2v21.6L24 45.5 5.4 34.8V13.2z';
let emblemId = 0;
const sparkle = (x, y, r) => `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z" fill="#fff6c8"/>`;
function laurel(color) {
  let leaves = '';
  for (let k = 0; k < 6; k++) {
    const a = Math.PI * (0.62 + k * 0.085), x = 24 + 27 * Math.cos(a), y = 26 + 25 * Math.sin(a), rot = a * 180 / Math.PI + 70;
    leaves += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="4.4" ry="2" fill="${color}" transform="rotate(${rot.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/><ellipse cx="${(48 - x).toFixed(1)}" cy="${y.toFixed(1)}" rx="4.4" ry="2" fill="${color}" transform="rotate(${(180 - rot).toFixed(0)} ${(48 - x).toFixed(1)} ${y.toFixed(1)})"/>`;
  }
  return leaves;
}
const wings = color => `<g fill="${color}"><path d="M6 15c-6 0-10 5-10 11 3-3 6-4 9-4zM5 23c-5 1-8 6-7 11 2.5-2.5 5-3.5 8-3.5zM6 31c-4 1.5-6 5.5-4.5 9.5 2-2 4.5-3 7-3z"/><path d="M42 15c6 0 10 5 10 11-3-3-6-4-9-4zM43 23c5 1 8 6 7 11-2.5-2.5-5-3.5-8-3.5zM42 31c4 1.5 6 5.5 4.5 9.5-2-2-4.5-3-7-3z"/></g>`;
function rays() {
  let s = '';
  for (let k = 0; k < 16; k++) {
    const a = k * Math.PI / 8, p = (r, t) => `${(24 + r * Math.cos(t)).toFixed(1)} ${(24 + r * Math.sin(t)).toFixed(1)}`;
    s += `<path d="M${p(22, a - .1)}L${p(32, a)}L${p(22, a + .1)}z"/>`;
  }
  return `<g class="emblem-rays" fill="#ffd54a" opacity=".85">${s}</g>`;
}
const CROWN = '<path d="M15 -2.5 13 -9.5l5.5 3.5L24 -12l5.5 6L35 -9.5l-2 7z" fill="#ffd54a" stroke="#8a5a00" stroke-width=".8"/><circle cx="24" cy="-5" r="1.4" fill="#ff4d63"/>';

export function rankEmblem(id) {
  const spec = EMBLEMS[normalizeTier({ id })?.id || 'unranked'];
  const level = LEVEL[normalizeTier({ id })?.id || 'unranked'];
  const [light, dark, ink, icon] = spec;
  const g = `rank-grad-${++emblemId}`;
  return `<svg class="rank-emblem level-${level}" viewBox="-12 -14 72 72" aria-hidden="true" focusable="false"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>`
    + (level === 7 ? rays() : '')
    + (level >= 5 ? wings(level === 7 ? '#ffd54a' : light) : '')
    + (level >= 4 ? laurel(level === 7 ? '#ffd54a' : level >= 6 ? '#d9e4ff' : '#c9a24a') : '')
    + `<path d="${HEX}" fill="url(#${g})"/><path d="M24 2.5 42.6 13.2 24 24 5.4 13.2z" fill="rgba(255,255,255,.14)"/>`
    + `<path d="${HEX}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.4" transform="translate(24 24) scale(.86) translate(-24 -24)"/>`
    + (level >= 3 ? `<path d="${HEX}" fill="none" stroke="${light}" stroke-width="2.4" transform="translate(24 24) scale(1.1) translate(-24 -24)"/>` : '')
    + `<g transform="translate(12 12)" style="color:${ink}">${icon}</g>`
    + (level >= 6 ? sparkle(48, 2, 4) + sparkle(-1, 6, 3) : '')
    + (level === 7 ? CROWN + sparkle(52, 40, 3.4) + sparkle(-4, 38, 2.6) : '')
    + '</svg>';
}

export function tierBadge(tier, { progress } = {}) {
  const rank = normalizeTier(tier);
  if (!rank) return null;
  const node = h('span', { class: `tier-tag tier-${rank.id}`, title: `Rank: ${rank.name}` });
  node.innerHTML = rankEmblem(rank.id);
  node.append(h('span', { class: 'tier-name', text: rank.name }));
  if (rank.id === 'unranked' && progress) node.append(h('span', { class: 'tier-progress', text: progress }));
  return node;
}

export function seasonBanner(season, node = null) {
  if (!season) {
    if (node) node.hidden = true;
    return node;
  }
  const target = node || h('p');
  target.className = `season-banner${season.preseason ? ' is-pre' : ''}`;
  target.hidden = false;
  target.replaceChildren(h('span', { class: 'season-badge', text: season.name }),
    ...(season.note ? [h('span', { class: 'season-note', text: season.note })] : []));
  return target;
}

export function nmiaiTag(badges) {
  return Array.isArray(badges) && badges.includes('nmiai_2026') ? h('span', { class: 'nmiai-tag', title: 'Took part in NM i AI 2026', text: 'NM i AI ’26' }) : null;
}

export function rankNode(rank) {
  if (!Number.isFinite(rank)) return h('span', { class: 'rank', text: '–' });
  return h('span', { class: `rank${rank <= 3 ? ` podium p${rank}` : ''}`, text: String(rank) });
}

export function botNode(look, className = 'board-bot') {
  const node = h('span', { class: className, 'aria-hidden': 'true' });
  node.innerHTML = botSvg(look);
  return node;
}

function playerCell(name, accountId, tier, me, look) {
  return h('th', { scope: 'row', class: 'c-player' }, h('div', { class: 'board-team' }, look ? botNode(look) : null, h('div', {},
    nameNode(name, accountId), tierBadge(tier), me ? h('span', { class: 'you-tag', text: 'You' }) : null)));
}

export function ratingRow(row, { meId, minMatches = 5 } = {}) {
  const me = meId !== null && meId !== undefined && String(row.accountId) === String(meId);
  return h('li', { class: `lb-row${me ? ' me' : ''}`, 'aria-current': me ? 'true' : null },
    h('span', { class: 'lb-place', text: Number.isFinite(row.rank) ? String(row.rank) : '' }),
    botNode(row.look || {}, 'board-bot lb-bot'),
    h('span', { class: 'lb-who' }, nameNode(row.name, row.accountId),
      h('span', { class: 'lb-tags' }, tierBadge(row.tier, { progress: `${Math.min(row.matches, minMatches)}/${minMatches}` }), nmiaiTag(row.badges), me ? h('span', { class: 'you-tag', text: 'You' }) : null)),
    h('span', { class: 'lb-rating', text: formatRating(row.rating) }),
    h('span', { class: 'lb-delta' }, Number.isFinite(row.rank) ? deltaNode(row.lastDelta) : null),
    h('span', { class: 'lb-games', text: String(row.matches) }));
}

export function lobbyResults(lobby) {
  const rows = lobby.results.map(r => h('tr', {},
    h('td', { class: 'c-rank' }, rankNode(r.placement)),
    playerCell(r.name, r.accountId, r.tier, false),
    h('td', { class: 'num', text: Number.isFinite(r.delivered) ? String(r.delivered) : '–' }),
    h('td', { class: 'num', text: formatScore(r.score) }),
    h('td', { class: 'num' }, changeNode(r))));
  const replay = replayHref(lobby.code);
  const bots = lobby.results.length || lobby.players;
  return h('div', { class: 'lobby', id: `lobby-${lobby.code}` },
    h('div', { class: 'lobby-head' },
      h('h3', {}, 'Lobby ', h('code', { class: 'inline', text: lobby.code })),
      h('span', { class: 'muted', text: `${bots} ${bots === 1 ? 'bot' : 'bots'}` }),
      replay && lobby.status === 'finished' ? h('a', { class: 'small-button', href: replay, text: 'Watch replay' }) : null,
      lobby.watchUrl && lobby.status !== 'finished' ? h('a', { class: 'small-button', href: lobby.watchUrl, text: 'Watch live' }) : null),
    rows.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'board compact' },
      h('thead', {}, h('tr', {}, th('#', 'c-rank'), th('Player'), th('Delivered', 'num'), th('Score', 'num'), th('Rating', 'num', 'Rating change'))),
      h('tbody', {}, rows))) : h('p', { class: 'fine', text: lobby.status === 'cancelled' ? 'No contest. Ratings unchanged.' : 'The results are not ready yet.' }));
}

const capital = text => text.charAt(0).toUpperCase() + text.slice(1);

export function matchesTable(rows, { emptyText = 'No ranked games yet.', season = null } = {}) {
  if (!rows.length) return h('p', { class: 'fine', text: emptyText });
  const body = rows.map(r => {
    const replay = replayHref(r.lobbyCode);
    return h('tr', {},
      h('td', {}, capital(slotWhen(r.startsAt, Date.now())), season && r.season && r.season !== season ? h('span', { class: 'tag', text: seasonName(r.season) }) : null),
      h('td', { class: 'num', text: placementLabel(r.placement, r.lobbySize) }),
      h('td', { class: 'num', text: Number.isFinite(r.delivered) ? String(r.delivered) : '–' }),
      h('td', { class: 'num', text: formatScore(r.score) }),
      h('td', { class: 'num strong', text: formatRating(r.ratingAfter) }),
      h('td', { class: 'num' }, changeNode(r)),
      h('td', {}, replay ? h('a', { class: 'inline-link', href: replay, 'aria-label': `Watch the replay of lobby ${r.lobbyCode}`, text: 'Replay' }) : null));
  });
  return h('div', { class: 'table-wrap' }, h('table', { class: 'board compact' },
    h('thead', {}, h('tr', {}, th('Game'), th('Place', 'num'), th('Delivered', 'num'), th('Score', 'num'), th('Rating', 'num'), th('Change', 'num'), h('th', { scope: 'col' }, h('span', { class: 'sr-only', text: 'Replay' })))),
    h('tbody', {}, body)));
}

export function rankedClock(onTick, onBoundary, { fetchImpl } = {}) {
  let ranked = null;
  let offset = 0;
  let lastPhase = '';
  let timer = 0;
  let refresh = 0;
  const now = () => Date.now() + offset;
  async function load() {
    clearTimeout(refresh);
    const res = await api('/api/ranked', { fetchImpl });
    ranked = res.ok ? normalizeRanked(res.data) : null;
    if (ranked?.now) offset = ranked.now - Date.now();
    lastPhase = '';
    tick();
    const phase = rankedPhase(ranked, now()).phase;
    refresh = setTimeout(load, ['checkin', 'running', 'starting'].includes(phase) ? 10000 : ranked ? 30000 : 15000);
  }
  function tick() {
    clearTimeout(timer);
    const t = now();
    const phase = rankedPhase(ranked, t);
    const changed = phase.phase !== lastPhase;
    lastPhase = phase.phase;
    onTick(phase, ranked, t, changed);
    if (phase.target && phase.target <= t) {
      onBoundary?.();
      setTimeout(load, 1500);
      return;
    }
    timer = setTimeout(tick, 1000 - (t % 1000) + 10);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  load();
  return { reload: load, now, get ranked() { return ranked; } };
}
