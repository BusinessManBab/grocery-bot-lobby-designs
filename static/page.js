(() => {
  'use strict';

  const json = path => fetch(path, { credentials: 'include', headers: { Accept: 'application/json' } }).then(response => response.ok ? response.json() : null).catch(() => null);

  const me = window.gbMe = window.gbMe || json('/api/me');
  for (const link of document.querySelectorAll('.band nav a')) {
    if (link.getAttribute('href') === location.pathname) link.setAttribute('aria-current', 'page');
  }
  const root = document.documentElement;
  const signedIn = () => root.dataset.auth === 'in' || root.dataset.auth === 'admin';
  const account = document.querySelector('[data-nav-account]');
  const point = () => {
    if (account) account.href = signedIn() ? '/account' : '/auth/login?next=' + encodeURIComponent(location.pathname === '/' ? '/account' : location.pathname + location.search);
  };
  if (account && location.pathname === '/account') account.setAttribute('aria-current', 'page');
  point();
  me.then(user => {
    if (!user) return;
    const state = !user.loginEnabled ? 'off' : !user.signedIn ? 'out' : user.isAdmin ? 'admin' : 'in';
    root.dataset.auth = state;
    point();
    try { localStorage.setItem('gb-me', JSON.stringify({ state, name: user.signedIn ? user.name : null, look: user.signedIn ? user.look : null })); } catch { return; }
  });
  document.addEventListener('submit', event => {
    if (!/\/auth\/logout/.test(event.target.action || '')) return;
    try { localStorage.removeItem('gb-me'); localStorage.removeItem('gb-tier'); } catch { return; }
  });
  if (new URLSearchParams(location.search).get('login') === 'failed') {
    const main = document.getElementById('main');
    const notice = document.createElement('p');
    notice.className = 'notice shell';
    notice.setAttribute('role', 'status');
    notice.textContent = 'Login was cancelled or failed. Please try again.';
    if (main) main.before(notice);
  }

  const limit = document.querySelector('[data-lobby-size]');
  if (limit) json('/api/ranked').then(data => {
    if (data?.enabled && Number.isInteger(data.minLobby) && Number.isInteger(data.maxLobby)) {
      limit.textContent = ' of ' + data.minLobby + ' to ' + data.maxLobby;
    }
  });

  const box = document.querySelector('[data-next-game]');
  if (!box) return;
  const label = box.querySelector('[data-next-label]'), clock = box.querySelector('[data-next-clock]'), note = box.querySelector('[data-next-note]');
  const watch = box.querySelector('[data-watch-game]');
  const two = n => String(Math.max(0, n)).padStart(2, '0');
  const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
  let ranked = null, skew = 0, shownClock = '';

  function when(ms) {
    const date = new Date(ms), today = new Date(Date.now() + skew);
    const days = Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - new Date(today.getFullYear(), today.getMonth(), today.getDate())) / 864e5);
    const day = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : date.toLocaleDateString('en-GB', { weekday: 'long' });
    return day + ' at ' + date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }

  function render() {
    const slot = ranked && ranked.enabled && ranked.next;
    box.hidden = !slot;
    if (!slot) return;
    const now = Date.now() + skew, left = Math.max(0, Math.ceil((slot.startsAt - now) / 1000));
    const state = slot.status === 'running' ? 'running' : slot.status === 'checkin' || now >= slot.checkinOpensAt ? 'checkin' : 'scheduled';
    box.dataset.state = state;
    watch.href = '/lobby?slot=' + encodeURIComponent(slot.id);
    watch.textContent = state === 'running' ? 'Watch live' : 'Match lobby';
    let text;
    if (state === 'running') {
      const lobbies = (slot.lobbies || []).length;
      label.textContent = 'Ranked game';
      text = 'Live';
      note.textContent = plural(slot.checkedIn, 'bot') + (lobbies ? ' in ' + plural(lobbies, 'lobby').replace('lobbys', 'lobbies') : '') + ' playing now';
    } else {
      label.textContent = state === 'checkin' ? 'Check-in is open' : 'Next ranked game';
      text = two(Math.floor(left / 3600)) + '<i>:</i>' + two(Math.floor(left / 60) % 60) + '<i>:</i>' + two(left % 60);
      note.textContent = when(slot.startsAt) + (state === 'checkin' ? ' · ' + plural(slot.checkedIn, 'bot') + ' checked in' : '');
    }
    if (text !== shownClock) {
      shownClock = text;
      clock.innerHTML = text;
    }
    if (state !== 'running' && left === 0 && !render.reloading) {
      render.reloading = true;
      setTimeout(load, 3000);
    }
  }

  function load() {
    json('/api/ranked').then(data => {
      render.reloading = false;
      if (data) {
        ranked = data;
        if (typeof data.now === 'number') skew = data.now - Date.now();
      }
      render();
    });
  }
  load();
  setInterval(render, 250);
  setInterval(() => { if (!document.hidden) load(); }, 20000);
})();
