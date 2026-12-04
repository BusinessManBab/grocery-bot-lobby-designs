import { DEFAULT_MIN_MATCHES, formatDelta, formatScore, normalizeSlot, replayHref } from './site-data.js';
import { cleanLook, dressLiveBot } from './looks.js';
import { api, botNode, h, wakeBot } from './site-ui.js';

const localDate = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
});
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

export const ROSTER_LIMIT = 48;

// Three looks for the lobby list once the games start (first draft: pick one, drop the others).
// podium: your lobby takes over the stage; pinned: your lobby is pinned on top of the list; wall: a grid of lobby tiles.
export const DESIGNS = ['podium', 'pinned', 'wall'];
export const DEFAULT_DESIGN = 'pinned';
export const lobbyDesign = value => (DESIGNS.includes(value) ? value : DEFAULT_DESIGN);

// One accent per ranked town, so a lobby is easy to spot again in the list.
const TOWN_COLOURS = { Oslo: '#c8102e', Bergen: '#3b77b8', Trondheim: '#3f8f4f', Tromsø: '#2aa3a0', Bodø: '#e8772e', Molde: '#7a4a93', Grimstad: '#f1c232', Kongsberg: '#d9487a' };
const SPARE_COLOURS = Object.values(TOWN_COLOURS);
export function townColour(name) {
  if (!name) return 'rgba(255, 255, 255, .35)';
  if (Object.hasOwn(TOWN_COLOURS, name)) return TOWN_COLOURS[name];
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return SPARE_COLOURS[hash % SPARE_COLOURS.length];
}

const sameId = (a, b) => a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b);

// The lobby the signed-in player races in: their check-in, else the roster, else the results.
export function myLobbyCode(slot, participants, me) {
  if (!slot || !me) return null;
  const codes = new Set(slot.lobbies.map(lobby => lobby.code));
  const candidates = [
    me.checkedIn?.slotId === slot.id ? me.checkedIn.lobbyCode : null,
    participants.find(row => sameId(row.accountId, me.accountId))?.lobbyCode,
    slot.lobbies.find(lobby => lobby.results.some(row => sameId(row.accountId, me.accountId)))?.code,
  ];
  return candidates.find(code => code && codes.has(code)) ?? null;
}

// Your own lobby first; the others keep the server's order (wave, then town).
export function orderLobbies(lobbies, mine) {
  return [...lobbies].sort((a, b) => (b.code === mine) - (a.code === mine));
}

export function lobbyChip(lobby, wave) {
  switch (lobby.status) {
    case 'running': return 'Live';
    case 'countdown': return 'Starting';
    case 'finished': return 'Finished';
    case 'cancelled': return 'No contest';
    default: return wave ? `Wave ${wave.number}${Number.isFinite(wave.startsAt) ? ` · ${clock.format(wave.startsAt)}` : ''}` : 'Waiting';
  }
}

const ordinal = n => {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th';
  return `${n}${tail}`;
};

export function yourResult(lobby, accountId) {
  const row = lobby.results.find(r => sameId(r.accountId, accountId));
  if (!row || !Number.isFinite(row.placement)) return '';
  return `You finished ${ordinal(row.placement)} of ${lobby.results.length}${Number.isFinite(row.score) ? ` · ${formatScore(row.score)} points` : ''}`;
}

export function rosterMore(list, extra, label = 'more checked in') {
  let more = list.querySelector('.match-roster-more');
  if (!extra) {
    more?.remove();
    delete list.dataset.more;
    return;
  }
  if (!more) more = h('li', { class: 'match-roster-more' });
  more.textContent = `+${extra} ${label}`;
  list.dataset.more = String(extra);
  list.append(more);
}

export function matchStatus(slot) {
  switch (slot.status) {
    case 'checkin': return 'Check-in is open. Start your bot before the scheduled start.';
    case 'running': return 'Match in progress.';
    case 'finished': return 'Match finished.';
    case 'cancelled': {
      const reasons = {
        'Too few bots checked in.': 'Too few bots checked in.',
        'Cancelled by an admin.': 'An organizer cancelled this match.',
        start_failed: 'The games could not start.',
      };
      return ['Match cancelled.', Object.hasOwn(reasons, slot.reason) ? reasons[slot.reason] : ''].join(' ').trim();
    }
    default: return `Check-in opens ${localDate.format(slot.checkinOpensAt)}.`;
  }
}

function resultsTable(results, myAccountId) {
  const columns = ['Place', 'Player', 'Delivered', 'Score', 'Rating change'];
  return h('div', { class: 'table-wrap' }, h('table', { class: 'board compact' },
    h('caption', { class: 'sr-only', text: 'Lobby results' }),
    h('thead', {}, h('tr', {}, columns.map(text => h('th', { scope: 'col', text })))),
    h('tbody', {}, results.map(row => h('tr', { class: sameId(row.accountId, myAccountId) ? 'is-me' : null },
      [row.placement, row.name, row.delivered, formatScore(row.score),
        Number.isFinite(row.delta) || !Number.isFinite(row.matches) || row.matches >= DEFAULT_MIN_MATCHES ? formatDelta(row.delta).text : `${row.matches}/${DEFAULT_MIN_MATCHES} games`]
        .map(value => h('td', { text: String(value ?? '–') })))))));
}

// Move nodes into parent in this order, touching the DOM only when the order changed (keeps focus on a watch link).
function place(parent, nodes) {
  const current = [...parent.children];
  if (current.length === nodes.length && nodes.every((node, i) => current[i] === node)) return;
  for (const node of nodes) {
    node.remove();
    parent.append(node);
  }
}

export function initMatchLobby(selected, { getRanked = () => api('/api/ranked'), onSlotChange, makeBot } = {}) {
  const field = name => document.getElementById(`match-${name}`);
  const section = document.getElementById('match-lobby');
  const design = lobbyDesign(section?.dataset.design);
  const games = new Map();
  let slotId = selected;
  let loaded = false;
  let hashPending = Boolean(location.hash);
  let loading = false;
  let complete = false;
  let firstMe = globalThis.gbMe?.then(data => (data ? { ok: true, status: 200, data } : api('/api/me')));

  function set(name, value) {
    const el = field(name);
    if (el.textContent !== value) el.textContent = value;
    el.hidden = !value;
  }

  function renderGames(slot, mine, myAccountId) {
    for (const [code, game] of games) {
      if (slot.lobbies.some(lobby => lobby.code === code)) continue;
      game.node.remove();
      games.delete(code);
    }
    for (const lobby of slot.lobbies) {
      if (!games.has(lobby.code)) {
        const link = h('a', { class: 'small-button match-game-watch', href: replayHref(lobby.code) });
        const final = h('a', { class: 'small-button match-game-final', href: `${replayHref(lobby.code)}#results`, hidden: true, text: 'Results',
          'aria-label': `Final results of lobby ${lobby.code}` });
        const you = h('p', { class: 'match-game-you', text: 'Your lobby', hidden: true });
        const chip = h('span', { class: 'match-game-chip' });
        const count = h('p', { class: 'match-game-count muted' });
        const placing = h('p', { class: 'match-game-place', hidden: true });
        const title = h('h3');
        const code = h('small', { class: 'match-game-code', text: `Lobby ${lobby.code}` });
        const results = h('div', { class: 'match-game-results' });
        const roster = h('ul', { class: 'match-roster', 'aria-label': 'Lobby bots', hidden: true });
        const node = h('section', { id: `lobby-${lobby.code}`, class: 'match-game' },
          h('div', { class: 'match-game-head' }, h('div', { class: 'match-game-title' }, you, title, code), chip,
            h('div', { class: 'match-game-actions' }, link, final)),
          count, placing, roster, results);
        games.set(lobby.code, { node, link, final, you, chip, count, placing, title, code, results, roster });
      }
      const game = games.get(lobby.code);
      const own = lobby.code === mine;
      // Name the lobby after its map; older slots without a town keep the code as the heading.
      const heading = lobby.town || `Lobby ${lobby.code}`;
      if (game.title.textContent !== heading) game.title.textContent = heading;
      game.code.hidden = !lobby.town;
      game.node.classList.toggle('is-mine', own);
      game.node.dataset.status = lobby.status;
      game.node.style?.setProperty('--town', townColour(lobby.town));
      game.you.hidden = !own;
      const wave = slot.waves?.find(w => w.number === lobby.wave);
      const chip = lobbyChip(lobby, wave);
      if (game.chip.textContent !== chip) game.chip.textContent = chip;
      game.chip.dataset.status = lobby.status;
      const label = lobby.status === 'finished' ? 'Watch replay' : own ? 'Watch your game' : 'Watch game';
      if (game.link.textContent !== label) game.link.textContent = label;
      game.link.setAttribute('aria-label', `${label} for lobby ${lobby.code}`);
      game.link.hidden = ['queued', 'cancelled'].includes(lobby.status);
      game.final.hidden = lobby.status !== 'finished';
      const count = lobby.status === 'cancelled' ? 'No contest. Ratings unchanged.' : `${lobby.players} ${lobby.players === 1 ? 'bot' : 'bots'}`;
      // A queued lobby's chip already names its wave and estimated start; the full date is on hover.
      const queued = lobby.status === 'queued' && wave;
      game.count.textContent = wave && !queued ? `Wave ${wave.number} · ${count}` : count;
      if (queued && Number.isFinite(wave.startsAt)) game.chip.setAttribute('title', `Estimated start ${localDate.format(wave.startsAt)}`);
      else game.chip.removeAttribute('title');
      const placed = own ? yourResult(lobby, myAccountId) : '';
      if (game.placing.textContent !== placed) game.placing.textContent = placed;
      game.placing.hidden = !placed;
      const signature = JSON.stringify([lobby.results, own && myAccountId]);
      if (signature !== game.signature && !game.results.contains(document.activeElement)) {
        const table = lobby.results.length ? resultsTable(lobby.results, own ? myAccountId : null) : null;
        game.results.replaceChildren(...(table ? [table] : []));
        game.signature = signature;
      }
    }
    // Your lobby leads the list; on the podium design it moves into the stage copy instead.
    const ordered = orderLobbies(slot.lobbies, mine).map(lobby => games.get(lobby.code).node);
    const hero = design === 'podium' && mine ? games.get(mine).node : null;
    place(field('mine'), hero ? [hero] : []);
    place(field('games'), ordered.filter(node => node !== hero));
    const others = ordered.length - (mine ? 1 : 0);
    set('games-title', !others ? '' : mine ? `Other lobbies · ${others}` : `Lobbies · ${others}`);
    section?.classList.toggle('has-games', ordered.length > 0);
    section?.classList.toggle('has-mine', Boolean(mine));
    if (!hashPending) return;
    const target = [...games.values()].find(game => `#${encodeURIComponent(game.node.id)}` === location.hash);
    if (target) {
      hashPending = false;
      target.node.scrollIntoView({ block: 'center' });
    }
  }

  // Bots waiting on the stage and bots in your lobby are animated garage bots (capped);
  // bots in the other lobbies are light still pictures, so every lobby can show its whole roster.
  const participants = new Map();
  function renderRoster(rows, myAccountId, mine) {
    const waiting = field('roster');
    const ordered = [...rows].sort((a, b) => sameId(b.accountId, myAccountId) - sameId(a.accountId, myAccountId));
    const spots = ordered.map(row => {
      const game = row.lobbyCode ? games.get(row.lobbyCode) : null;
      if (!game) return { row, parent: waiting, kind: 'live' };
      if (row.lobbyCode !== mine) return { row, parent: game.roster, kind: 'mini' };
      return { row, parent: design === 'podium' ? waiting : game.roster, kind: 'live' };
    });
    const live = spots.filter(spot => spot.kind === 'live');
    const shown = new Set([...live.slice(0, ROSTER_LIMIT), ...spots.filter(spot => spot.kind === 'mini')]);
    const extra = new Map();
    for (const spot of live.slice(ROSTER_LIMIT)) extra.set(spot.parent, (extra.get(spot.parent) || 0) + 1);
    const present = new Map(spots.filter(spot => shown.has(spot)).map(spot => [spot.row.accountId, spot.kind]));
    for (const [id, entry] of participants) {
      if (present.get(id) !== entry.kind) {
        entry.bot.gbLive?.stop();
        entry.bot.destroy?.();
        entry.node.remove();
        participants.delete(id);
      }
    }
    for (const spot of spots) {
      if (!shown.has(spot)) continue;
      const { row, parent, kind } = spot;
      const look = cleanLook(row.look);
      const me = sameId(row.accountId, myAccountId);
      let entry = participants.get(row.accountId);
      if (!entry) {
        const bot = kind === 'mini' ? botNode(look, 'board-bot match-roster-face')
          : makeBot ? makeBot(row.look, row.name) : h('div', { 'aria-hidden': 'true', dataset: { state: 'idle' } });
        const name = h('strong');
        const owner = h('small');
        entry = { node: h('li', { class: kind === 'mini' ? 'is-mini' : null }, bot, name, owner), bot, name, owner, kind };
        participants.set(row.accountId, entry);
      }
      entry.name.textContent = look.name || row.name;
      const owner = look.name && look.name !== row.name ? row.name : '';
      entry.owner.textContent = me ? (owner ? `${owner} · You` : 'You') : owner;
      entry.node.classList.toggle('is-me', me);
      if (kind === 'mini') entry.node.setAttribute('title', owner ? `${look.name} (${owner})` : look.name || row.name);
      if (entry.node.parentNode !== parent) parent.append(entry.node);
      if (kind === 'mini') continue;
      if (makeBot) entry.bot.setLook(look);
      else {
        dressLiveBot(entry.bot, look);
        wakeBot(entry.bot);
      }
    }
    for (const list of [waiting, ...Array.from(games.values(), game => game.roster)]) {
      rosterMore(list, extra.get(list) || 0);
      list.hidden = !list.childElementCount;
    }
  }

  async function refresh() {
    if (loading || complete || document.hidden) return;
    loading = true;
    try {
      if (!selected) {
        const ranked = await getRanked();
        if (!ranked.ok) return set('status', 'Match status is unavailable. Retrying shortly.');
        const previous = slotId;
        slotId = ranked.data?.next?.id;
        // The followed match just finished or was cancelled: its results now live in the recent list.
        if (previous && previous !== slotId) onSlotChange?.();
        if (!slotId) return set('status', 'No ranked match is scheduled.');
      }
      const [detail, profile] = await Promise.all([
        api(`/api/ranked/slots/${encodeURIComponent(slotId)}`),
        firstMe || api('/api/me'),
      ]);
      firstMe = null;
      const slot = detail.ok && normalizeSlot(detail.data);
      if (!slot) {
        const message = detail.status === 404 ? 'This match could not be found.' : 'Match status is unavailable.';
        return loaded ? set('refresh', `${message} Showing the last update. Retrying shortly.`)
          : set('status', `${message} Retrying shortly.`);
      }
      loaded = true;
      set('refresh', '');
      set('date', localDate.format(slot.startsAt));
      set('status', matchStatus(slot));
      set('count', `${slot.checkedIn} ${slot.checkedIn === 1 ? 'bot' : 'bots'} checked in`);
      field('command').hidden = !['scheduled', 'checkin'].includes(slot.status);
      field('permalink').href = `/lobby?slot=${encodeURIComponent(slot.id)}`;
      field('permalink').hidden = Boolean(selected);
      const rows = Array.isArray(detail.data.participants) ? detail.data.participants : [];
      const checkin = profile.ok && profile.data?.checkedIn;
      const myAccountId = profile.ok && profile.data?.signedIn ? profile.data.accountId : null;
      const mine = myLobbyCode(slot, rows, { accountId: myAccountId, checkedIn: checkin });
      const assignment = mine && slot.lobbies.find(lobby => lobby.code === mine);
      set('assignment', assignment?.status === 'cancelled' ? 'Your lobby was a no contest. Your rating did not change.'
        : assignment ? `Your bot is in ${assignment.town ? `${assignment.town}, lobby` : 'lobby'} ${assignment.code}.`
        : checkin?.slotId === slot.id && slot.status === 'checkin' ? 'Your bot is checked in.' : '');
      renderGames(slot, mine, myAccountId);
      renderRoster(rows, myAccountId, mine);
      complete = Boolean(selected) && (slot.status === 'cancelled' || (slot.status === 'finished'
        && slot.lobbies.every(lobby => lobby.status === 'cancelled' || lobby.results.length)));
    } finally {
      loading = false;
      document.getElementById('match-lobby')?.classList.remove('is-loading');
    }
  }

  const timer = setInterval(() => {
    if (complete) clearInterval(timer);
    else refresh();
  }, 8000);
  document.addEventListener('visibilitychange', refresh);
  refresh();
}
