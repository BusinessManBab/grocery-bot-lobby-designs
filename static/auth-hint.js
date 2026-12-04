(() => {
  'use strict';

  let hint = null;
  try { hint = JSON.parse(localStorage.getItem('gb-me')); } catch { hint = null; }
  const state = hint && ['in', 'admin', 'off'].includes(hint.state) ? hint.state : 'out';
  window.gbHint = state === 'in' || state === 'admin' ? hint : null;
  document.documentElement.dataset.auth = state;
  document.documentElement.dataset.path = location.pathname.replace(/(\.html|\/)$/, '') || '/';
  window.gbMe = fetch('/api/me', { credentials: 'include', headers: { Accept: 'application/json' } }).then(response => response.ok ? response.json() : null).catch(() => null);
  if (document.querySelector('meta[name="gb-auth"]')?.content !== 'required') return;
  const login = () => location.replace(`/auth/login?next=${encodeURIComponent(location.pathname + location.search + location.hash)}`);
  window.gbMe.then(me => { if (me && me.loginEnabled && !me.signedIn) login(); });
})();
