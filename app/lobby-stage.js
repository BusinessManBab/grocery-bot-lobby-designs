import { cleanLook } from './looks.js';
import { createGarageBot } from './garage-bot.js';
import META from './hero-meta.json.js';
import { MAX_SHOWN, lineupSpots, platformPoint } from './lobby-lineup.js';

const STYLE_KEYS = ['left', 'top', 'width', 'zIndex'];

export function createLobbyStage(section) {
  const scene = section.querySelector('[data-lobby-scene]');
  const plate = scene?.querySelector('img');
  const lineup = section.querySelector('#match-roster');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phoneQuery = window.matchMedia('(max-width: 720px)');
  const bots = new Set();
  const placed = new Set();
  const B = META.bot, L = META.lobby;
  const more = scene ? Object.assign(document.createElement('p'), { className: 'lobby-more', hidden: true }) : null;
  if (more) scene.append(more);

  function release(li) {
    for (const key of STYLE_KEYS) li.style[key] = '';
    li.style.removeProperty('--label-w');
    li.classList.remove('is-back', 'is-extra');
    placed.delete(li);
  }

  function layout() {
    if (!scene || !L) return;
    const items = [...lineup.children].filter(li => !li.classList.contains('match-roster-more'));
    for (const li of placed) if (li.parentNode !== lineup) release(li);
    const extra = Math.max(0, items.length - MAX_SHOWN) + Number(lineup.dataset.more || 0);
    more.hidden = !extra;
    more.textContent = extra ? `+${extra} more checked in` : '';
    const box = scene.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const phone = phoneQuery.matches;
    const view = phone ? L.phone : { x: 0, y: 0, w: META.size[0], h: META.size[1] };
    const s = Math.max(box.width / view.w, box.height / view.h);
    const fx = phone ? .5 : .62, fy = phone ? .6 : .5;
    const dx = (box.width - view.w * s) * fx, dy = (box.height - view.h * s) * fy;
    plate.style.objectPosition = `${fx * 100}% ${fy * 100}%`;
    const cw = B.crop[2] - B.crop[0];
    const { spots, rowGap, size } = lineupSpots(items.length, L.slots);
    // Your own bot stands in the middle of the front row.
    const me = items.findIndex(li => li.classList.contains('is-me'));
    if (me >= 0 && me < spots.length) {
      const centre = spots.reduce((best, spot, i) => (!spot.back && (best < 0 || Math.abs(spot.x) < Math.abs(spots[best].x)) ? i : best), -1);
      if (centre >= 0) [items[me], items[centre]] = [items[centre], items[me]];
    }
    // Screen pixels between two neighbours in the same row, used to cap name tags.
    const a = platformPoint(L.slots, 0, 1), b = platformPoint(L.slots, rowGap, 1);
    const labelW = Math.max(56, Math.hypot(b.x - a.x, b.y - a.y) * s - 8);
    items.forEach((li, i) => {
      const spot = spots[i];
      li.classList.toggle('is-extra', !spot);
      if (!spot) return;
      placed.add(li);
      const p = platformPoint(L.slots, spot.x, spot.depth);
      const k = s * p.scale * size;
      li.classList.toggle('is-back', spot.back);
      li.style.setProperty('--label-w', `${Math.round(labelW)}px`);
      Object.assign(li.style, {
        left: `${dx + (p.x - view.x) * s - (B.base[0] - B.crop[0]) * k}px`,
        top: `${dy + (p.y - view.y) * s - (B.base[1] - B.crop[1]) * k}px`,
        width: `${cw * k}px`,
        zIndex: spot.back ? 2 : 3,
      });
    });
  }

  if (scene) {
    new ResizeObserver(layout).observe(scene);
    phoneQuery.addEventListener('change', layout);
    plate?.addEventListener('load', layout);
    new MutationObserver(layout).observe(lineup, { childList: true });
    window.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') for (const bot of bots) bot.lookAt(e.clientX, e.clientY); }, { passive: true });
    document.documentElement.addEventListener('mouseleave', () => { for (const bot of bots) bot.release(); });
  }

  function makeBot(raw, name = 'bot') {
    const look = cleanLook(raw);
    const bot = createGarageBot(null, { look, reduced, label: `Poke ${look.name || name}` });
    bots.add(bot);
    const node = bot.el;
    // The roster item already carries the bot's name; keep the poke target out of the tab order and the reading flow.
    node.tabIndex = -1;
    node.setAttribute('aria-hidden', 'true');
    node.setLook = bot.setLook;
    node.destroy = () => { bots.delete(bot); bot.destroy(); };
    node.setMood = (mood, hold) => bot.setMood(mood, hold);
    return node;
  }

  return { makeBot, layout };
}
