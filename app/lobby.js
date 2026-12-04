import { initMatchLobby } from './match-lobby.js';
import { mountLobbyChat } from './lobby-chat.js';
import { createLobbyStage } from './lobby-stage.js';
import { initPage } from './site.js';
import { lobbySlot, normalizeRanked, osloClock, slotWhen } from './site-data.js';
import { api, seasonBanner } from './site-ui.js';

initPage();
const params = new URLSearchParams(location.search);

let rankedRequest;
function getRanked() {
  rankedRequest ??= api('/api/ranked').finally(() => { rankedRequest = undefined; });
  return rankedRequest;
}

const section = document.getElementById('match-lobby');
const field = name => document.getElementById(`match-${name}`);
const stage = createLobbyStage(section);

function show(name, text) {
  const el = field(name);
  el.textContent = text;
  el.hidden = !text;
}

function open(slotId) {
  section.classList.remove('is-closed');
  field('title').textContent = 'Ranked lobby';
  initMatchLobby(slotId, { getRanked, makeBot: stage.makeBot });
}

let tick;
function closed(ranked, opensAt, skew) {
  section.classList.add('is-closed');
  section.classList.remove('is-loading');
  field('title').textContent = 'The lobby is closed';
  field('command').hidden = true;
  if (!ranked?.enabled || opensAt === null) {
    show('date', '');
    show('status', ranked?.enabled ? 'No ranked game is scheduled.' : 'Ranked has not opened yet.');
    show('count', '');
    return;
  }
  const startsAt = ranked.next.startsAt;
  field('command').hidden = false;
  show('date', `Next game ${slotWhen(startsAt, Date.now() + skew)}`);
  show('status', `Check-in opens at ${osloClock(opensAt)}, ${ranked.checkinMinutes} minutes before the game. Then run the command below in your bot folder and keep it running until the game is over.`);
  const render = () => {
    const left = Math.max(0, Math.ceil((opensAt - Date.now() - skew) / 1000));
    const pad = n => String(n).padStart(2, '0');
    show('count', `Check-in opens in ${pad(Math.floor(left / 3600))}:${pad(Math.floor(left / 60) % 60)}:${pad(left % 60)}`);
    if (!left) {
      clearInterval(tick);
      boot();
    }
  };
  clearInterval(tick);
  tick = setInterval(render, 1000);
  render();
}

async function boot() {
  const explicit = params.get('slot');
  if (explicit) return open(explicit);
  const res = await getRanked();
  const ranked = res.ok ? normalizeRanked(res.data) : null;
  if (!ranked) {
    section.classList.remove('is-loading');
    show('status', 'Match status is unavailable. Retrying shortly.');
    return setTimeout(boot, 15000);
  }
  const now = ranked.now ?? Date.now();
  const { slot, opensAt } = lobbySlot(ranked, now);
  if (slot) return open(slot.id);
  closed(ranked, opensAt, now - Date.now());
}

async function showSeason() {
  const res = await getRanked();
  seasonBanner(res.ok ? normalizeRanked(res.data)?.season : null, field('season'));
}

showSeason();
boot();
mountLobbyChat(document.getElementById('lobby-chat'));
