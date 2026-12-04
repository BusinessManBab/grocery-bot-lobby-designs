(() => {
  'use strict';

  const root = document.documentElement;
  const today = new Date();
  const month = today.getMonth(), day = today.getDate();
  const forced = new URLSearchParams(location.search).get('theme');
  const winter = forced ? forced === 'winter' : month === 11 || (month === 0 && day <= 6);
  if (winter) root.dataset.theme = 'winter';

  let cached = null;
  try { cached = JSON.parse(localStorage.getItem('gb-season')); } catch { cached = null; }

  function showSeason(season) {
    const named = season && !season.preseason && typeof season.name === 'string' ? season.name : '';
    for (const node of document.querySelectorAll('[data-season-mark]')) {
      const label = node.querySelector('[data-season-name]');
      if (label) label.textContent = named;
      node.hidden = !named;
    }
  }

  function snow() {
    const body = document.body;
    if (!winter || body.matches('.game-page, .dash-page, .town-rush-hud')) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'season-snow';
    canvas.setAttribute('aria-hidden', 'true');
    body.append(canvas);
    const ctx = canvas.getContext('2d');
    let width = 0, height = 0, flakes = [], raf = 0, last = 0;
    const make = (anywhere) => {
      const depth = Math.random();
      return { x: Math.random() * width, y: anywhere ? Math.random() * height : -8, r: 1 + depth * 2.4, fall: 18 + depth * 38,
        sway: 6 + Math.random() * 14, phase: Math.random() * Math.PI * 2, alpha: .35 + depth * .5 };
    };
    const size = () => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      width = window.innerWidth; height = window.innerHeight;
      canvas.width = width * ratio; canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.round(Math.min(110, Math.max(36, width * height / 16000)));
      flakes = Array.from({ length: count }, () => make(true));
    };
    const tick = now => {
      raf = 0;
      const dt = Math.min(.05, (now - (last || now)) / 1000);
      last = now;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#fff';
      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.y += f.fall * dt;
        f.phase += dt * .9;
        if (f.y > height + 8) flakes[i] = make(false);
        ctx.globalAlpha = f.alpha;
        ctx.beginPath();
        ctx.arc(f.x + Math.sin(f.phase) * f.sway, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      schedule();
    };
    const schedule = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(tick); };
    size();
    addEventListener('resize', size);
    document.addEventListener('visibilitychange', () => { last = 0; schedule(); });
    schedule();
  }

  function ready() {
    showSeason(cached);
    (window.gbMe || Promise.resolve(null)).then(me => {
      if (!me || !me.season) return;
      showSeason(me.season);
      try { localStorage.setItem('gb-season', JSON.stringify({ name: me.season.name, preseason: !!me.season.preseason })); } catch { return; }
    });
    snow();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
