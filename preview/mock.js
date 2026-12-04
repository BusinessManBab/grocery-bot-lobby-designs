// Preview only: a fake grocerybot.no API so the real lobby page runs on GitHub Pages.
// ?state=live|finished|starting  ?you=racing|watching
(() => {
  'use strict';
  const params = new URLSearchParams(location.search);
  const STATE = ['live', 'finished', 'starting'].includes(params.get('state')) ? params.get('state') : 'live';
  const RACING = params.get('you') !== 'watching';
  const MIN = 60000;
  const now = Date.now();
  let seed = 20261204;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const pick = list => list[Math.floor(rand() * list.length)];

  const BOT_NAMES = ['Kongsberg Express', 'Ruteplanleggeren', 'Nattravnen', 'Melkeruta', 'Grådig Greedy', 'Lasse Lastebil', 'Dijkstras Datter',
    'Tikk Takk Levert', 'Hylleplukkeren', 'Rushtidsrytteren', 'Sølvbyen Sprint', 'Bananbudet', 'A-stjerne', 'Lagerkongen', 'Fem Biler',
    'Nummer Null', 'Ostebilen', 'Seed 7', 'Brødbilen', 'Kortest Vei', 'Gulrotgjengen', 'Siste Mil', 'Kø-knuseren', 'Hamsteren', 'Laksen',
    'Rett Fram', 'Fjordfrakt', 'Brunost Bud', 'Polarkjøreren', 'Nordlys Levering', 'Vaffelvogna', 'Trikkesnarveien', 'Rundkjøringen',
    'Matpakka', 'Pølsebilen', 'Bryggekjøreren', 'Regnbyen', 'Ishavsbudet', 'Midnattsol', 'Kjøttkaka', 'Byvekta', 'Tunnelrotta', 'Ferjefri',
    'Sykkelbudet', 'Kaffekjøreren', 'Smørbukk', 'Turbotralle', 'Butikkbjørnen', 'Lyntog', 'Torvet Først', 'Varebilvenn', 'Kjapp Kurv',
    'Rimfrost', 'Tyttebær', 'Grunnlinja', 'Bakkebremsen', 'Sjøsprøyt', 'Hjemkjøring', 'Pakkepilen', 'Grisgrendt', 'Måkeskrik', 'Dobbel Dose', 'Q-læreren'];
  const OWNERS = ['Team Fjord', 'NTNU Bots', 'Ola N.', 'Kari', 'AI Bergen', 'Byte Me', 'Team Nord', 'Simen', 'Ingrid', 'Datakjeks', 'Mathias', 'Sara', 'Lab 4'];
  const SHAPES = ['bean', 'round', 'box', 'tall', 'dome'];
  const COLOURS = ['red', 'ink', 'leaf', 'milk', 'carrot', 'plum', 'lemon', 'oat'];
  const EYES = ['dots', 'happy', 'wink', 'visor', 'sleepy'];
  const look = name => ({ shape: pick(SHAPES), color: pick(COLOURS), eyes: pick(EYES), carriage: 'box', head: 'flat', visor: 'none', decal: 'stripe', name });

  const ME = { accountId: 1001, name: 'Kvikk Kurv', look: { shape: 'round', color: 'red', eyes: 'happy', carriage: 'cooler', head: 'nose', visor: 'none', decal: 'band', name: 'Tomat Turbo' } };
  const startsAt = STATE === 'starting' ? now - 20000 : STATE === 'finished' ? now - 14 * MIN : now - 3 * MIN;
  const slotId = 'scheduled-preview';
  // Server order: wave 1 by town, then wave 2. Your lobby (Tromsø) is fifth, so the move to the top shows.
  const LOBBIES = [
    ['OSL4QK', 'Oslo', 8, 1], ['BRG7MT', 'Bergen', 8, 1], ['TRD2XA', 'Trondheim', 7, 1], ['KBG9RW', 'Kongsberg', 7, 1],
    ['TOS3HN', 'Tromsø', 6, 1], ['BOD8LP', 'Bodø', 6, 1], ['MOL5ZE', 'Molde', 7, 1], ['GRM6UC', 'Grimstad', 8, 2], ['OSL2DJ', 'Oslo', 7, 2],
  ];
  const MINE = 'TOS3HN';
  let names = [...BOT_NAMES];
  const participants = [];
  let id = 2000;
  for (const [code, , size] of LOBBIES) {
    for (let i = 0; i < size; i++) {
      if (RACING && code === MINE && i === 2) { participants.push({ ...ME, lobbyCode: code }); continue; }
      const bot = names.splice(Math.floor(rand() * names.length), 1)[0] || `Bot ${id}`;
      const named = rand() < .55;
      participants.push({ accountId: id++, name: named ? pick(OWNERS) : bot, look: look(named ? bot : undefined), lobbyCode: code });
    }
  }
  const status = (wave, code) => {
    if (STATE === 'finished') return 'finished';
    if (STATE === 'starting') return wave === 1 ? 'countdown' : 'queued';
    if (wave === 2) return 'queued';
    return code === 'BOD8LP' ? 'countdown' : 'running';
  };
  const results = code => {
    if (STATE !== 'finished') return [];
    const rows = participants.filter(p => p.lobbyCode === code).map(p => ({ p, score: Math.round(2400 + rand() * 3200) }));
    if (code === MINE) {
      const mine = rows.find(row => row.p.accountId === ME.accountId);
      if (mine) mine.score = Math.max(...rows.map(row => row.score)) - 140;
    }
    rows.sort((a, b) => b.score - a.score);
    return rows.map(({ p, score }, i) => ({ placement: i + 1, name: p.look.name || p.name, accountId: p.accountId, score, delivered: Math.round(score / 92),
      onTime: Math.round(score / 120), delta: Math.round((((rows.length - 1) / 2 - i) * .6 + rand() * .3) * 10) / 10, matches: 12 + Math.floor(rand() * 20) }));
  };
  const lobbies = LOBBIES.map(([code, town, players, wave]) => ({ code, status: status(wave, code), players, wave, watchUrl: `/game/${code}`,
    town: { id: town.toLowerCase(), name: town }, results: results(code) }));
  const slot = {
    id: slotId, kind: 'scheduled', difficulty: 'medium', startsAt, checkinOpensAt: startsAt - 15 * MIN, checkedIn: participants.length,
    status: STATE === 'finished' ? 'finished' : 'running', finishedAt: STATE === 'finished' ? now - 3 * MIN : null,
    waves: [{ number: 1, startsAt, status: STATE === 'finished' ? 'finished' : 'running' }, { number: 2, startsAt: STATE === 'finished' ? startsAt + 11 * MIN : now + 8 * MIN, status: STATE === 'finished' ? 'finished' : 'queued' }],
    lobbies,
  };
  const me = { loginEnabled: true, signedIn: true, accountId: ME.accountId, name: ME.name, isAdmin: false, look: ME.look,
    checkedIn: RACING && STATE !== 'finished' ? { slotId, startsAt, lobbyCode: MINE, watchUrl: `/game/${MINE}`, wave: 1, waveStatus: 'running' } : null };
  const chat = [
    ['Nattravnen', { shape: 'dome', color: 'plum', eyes: 'visor' }, 'Lykke til alle sammen 🍀'],
    ['Melkeruta', { shape: 'box', color: 'leaf', eyes: 'dots' }, 'Tromsø lobby is stacked tonight 😅'],
    ['Lagerkongen', { shape: 'tall', color: 'lemon', eyes: 'wink' }, 'Mine still sends two trucks to the same street'],
    ['Polarkjøreren', { shape: 'bean', color: 'milk', eyes: 'happy' }, 'Rushtid ved brua er brutal'],
    ['Fjordfrakt', { shape: 'round', color: 'carrot', eyes: 'sleepy' }, 'gg in advance!'],
  ].map(([name, l, text], i) => ({ id: i + 1, accountId: 3000 + i, name, look: l, text, at: now - (6 - i) * 83000 }));

  function route(path, method, body) {
    if (path === '/api/me') return [200, me];
    if (path === '/api/ranked') return [200, { enabled: true, now: Date.now(), checkinMinutes: 15, minMatches: 5, minLobby: 5, maxLobby: 10,
      season: { id: 'season-1', name: 'Season 1' }, next: { ...slot, lobbies: slot.lobbies.map(({ results: _, ...l }) => l) }, recent: [] }];
    if (path === `/api/ranked/slots/${slotId}`) return [200, { ...slot, participants }];
    if (path === '/api/lobby/chat') {
      if (method === 'POST') {
        let text = '';
        try { text = String(JSON.parse(body).text || '').trim(); } catch { text = ''; }
        if (!text) return [400, { error: 'Write 1 to 200 characters of plain text.' }];
        const message = { id: chat.length + 1, accountId: ME.accountId, name: ME.look.name, look: ME.look, text: text.slice(0, 200), at: Date.now() };
        chat.push(message);
        return [201, { ok: true, message }];
      }
      return [200, { enabled: true, signedIn: true, accountId: ME.accountId, isAdmin: false, canSend: true, mutedUntil: null, maxLength: 200, messages: chat }];
    }
    return [404, { error: 'Not in the preview.' }];
  }

  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href);
    const at = url.pathname.indexOf('/api/');
    if (url.origin !== location.origin || at < 0) return realFetch(input, init);
    const [code, data] = route(url.pathname.slice(at), String(init.method || 'GET').toUpperCase(), init.body);
    await new Promise(resolve => setTimeout(resolve, 90));
    return new Response(JSON.stringify(data), { status: code, headers: { 'Content-Type': 'application/json' } });
  };
  try { localStorage.setItem('gb-me', JSON.stringify({ state: 'in', name: ME.name })); } catch { /* private mode */ }

  // Links to the rest of the site only exist on grocerybot.no.
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link || link.closest('.pv-bar')) return;
    const href = link.getAttribute('href');
    if (!href.startsWith('/') || href.startsWith(window.PREVIEW_BASE)) return;
    event.preventDefault();
    const toast = document.querySelector('.pv-toast') || document.body.appendChild(Object.assign(document.createElement('p'), { className: 'pv-toast' }));
    toast.textContent = `Preview only: on grocerybot.no this opens ${href}`;
    toast.classList.add('is-on');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => toast.classList.remove('is-on'), 2200);
  }, true);

  // The switcher strip on top of the page.
  const DESIGNS = [['1-podium', '1 · Podium'], ['2-pinned', '2 · Pinned'], ['3-wall', '3 · Wall']];
  const here = location.pathname.split('/').filter(Boolean).at(-1);
  const link = (href, text, on) => `<a href="${href}"${on ? ' aria-current="page"' : ''}>${text}</a>`;
  const query = changes => { const q = new URLSearchParams(location.search); for (const [k, v] of Object.entries(changes)) q.set(k, v); return `?${q}`; };
  const bar = document.createElement('nav');
  bar.className = 'pv-bar';
  bar.setAttribute('aria-label', 'Preview controls');
  bar.innerHTML = `<a class="pv-home" href="${window.PREVIEW_BASE}">Lobby designs</a>`
    + `<span class="pv-group">${DESIGNS.map(([dir, text]) => link(`${window.PREVIEW_BASE}${dir}/${location.search}`, text, dir === here)).join('')}</span>`
    + `<span class="pv-group">${[['starting', 'Starting'], ['live', 'Live'], ['finished', 'Finished']].map(([v, t]) => link(query({ state: v }), t, v === STATE)).join('')}</span>`
    + `<span class="pv-group">${[['racing', 'You race'], ['watching', 'You watch']].map(([v, t]) => link(query({ you: v }), t, (v === 'racing') === RACING)).join('')}</span>`;
  document.addEventListener('DOMContentLoaded', () => document.body.prepend(bar));
})();
