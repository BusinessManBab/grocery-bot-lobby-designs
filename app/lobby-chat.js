// Lobby chat: signed-in players talk while they wait for the ranked game.
// Polls /api/lobby/chat (ETag, so an unchanged feed is a cheap 304) and posts new messages to it.
// The server checks every message (links, English and Norwegian swearing, slurs) before anyone sees it.
import { COLORS, botSvg, cleanLook, mix } from './looks.js';

const FEED = '/api/lobby/chat';
const POLL_MS = 3000;
const RETRY_MS = 10000;
const GLASS = '#221c1e';         // the chat panel's dark glass over the lobby, for name contrast
const LIGHT = '#f6f2ee';
const MIN_CONTRAST = 3;          // bold names; ink, plum and red bots get a lighter shade of their colour
const COLLAPSED_KEY = 'gb-lobby-chat-collapsed';

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const channel = c => { const v = c / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
  return .2126 * channel(n >> 16) + .7152 * channel((n >> 8) & 255) + .0722 * channel(n & 255);
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + .05) / (lo + .05);
}

/** The bot's own colour, lightened only as far as needed to stay readable on the dark chat panel. */
export function nameColor(color) {
  const base = COLORS[color] || COLORS.red;
  for (let k = 0; k <= 1; k += .05) {
    const shade = k ? mix(base, LIGHT, k) : base;
    if (contrast(shade, GLASS) >= MIN_CONTRAST) return shade;
  }
  return LIGHT;
}

/** "14:05" today, "Fri 21:14" earlier. Local time, 24-hour clock. */
export function chatTime(at, now = Date.now()) {
  const when = new Date(at), today = new Date(now);
  const clock = when.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return when.toDateString() === today.toDateString() ? clock : `${when.toLocaleDateString('en-GB', { weekday: 'short' })} ${clock}`;
}

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}

function readCollapsed(phone) {
  try {
    const saved = localStorage.getItem(COLLAPSED_KEY);
    return saved === null ? phone : saved === '1';
  } catch { return phone; }
}

function saveCollapsed(on) {
  try { localStorage.setItem(COLLAPSED_KEY, on ? '1' : '0'); } catch { /* private mode */ }
}

export function mountLobbyChat(root, { fetchImpl = (...args) => fetch(...args), phone = matchMedia('(max-width: 720px)').matches } = {}) {
  if (!root) return () => {};
  const title = node('h2', 'lobby-chat-title', 'Lobby chat');
  title.id = 'lobby-chat-title';
  const badge = node('span', 'lobby-chat-unread');
  badge.hidden = true;
  const toggle = node('button', 'lobby-chat-toggle');
  toggle.type = 'button';
  toggle.setAttribute('aria-controls', 'lobby-chat-body');
  toggle.append(title, badge, node('span', 'lobby-chat-chevron'));
  const head = node('header', 'lobby-chat-head');
  head.append(toggle);

  const feed = node('ol', 'lobby-chat-feed');
  feed.tabIndex = 0;
  feed.setAttribute('aria-label', 'Lobby messages');
  feed.setAttribute('aria-live', 'polite');
  const empty = node('p', 'lobby-chat-empty', 'No messages yet. Say hi to the other players.');
  const latest = node('button', 'lobby-chat-latest', 'New messages');
  latest.type = 'button';
  latest.hidden = true;
  const form = node('form', 'lobby-chat-compose');
  const input = node('input');
  Object.assign(input, { type: 'text', name: 'text', maxLength: 200, autocomplete: 'off', placeholder: 'Say something to the lobby…', enterKeyHint: 'send' });
  input.setAttribute('aria-label', 'Message to the lobby');
  const send = node('button', 'lobby-chat-send', 'Send');
  send.type = 'submit';
  form.append(input, send);
  const status = node('p', 'lobby-chat-status');
  status.setAttribute('role', 'status');
  const body = node('div', 'lobby-chat-body');
  body.id = 'lobby-chat-body';
  body.append(feed, empty, latest, form, status);
  root.replaceChildren(head, body);

  let me = null, admin = false, etag = null, timer = null, stopped = false, sending = false;
  let messages = [], seenId = 0, signature = '';
  let collapsed = readCollapsed(phone);

  const nearBottom = () => feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40;
  const toBottom = () => { feed.scrollTop = feed.scrollHeight; latest.hidden = true; };

  function setCollapsed(on) {
    collapsed = on;
    root.classList.toggle('is-collapsed', on);
    toggle.setAttribute('aria-expanded', String(!on));
    body.hidden = on;
    if (!on) {
      seenId = messages.at(-1)?.id ?? seenId;
      badge.hidden = true;
      requestAnimationFrame(toBottom);
    }
  }

  function row(message) {
    const look = cleanLook(message.look);
    const item = node('li', 'lobby-chat-msg');
    item.dataset.id = String(message.id);
    if (message.accountId === me) item.classList.add('is-mine');
    const top = node('div', 'lobby-chat-meta');
    const face = node('span', 'lobby-chat-bot');
    face.innerHTML = botSvg(look, 'lobby-chat-bot-art');
    const name = node('strong', 'lobby-chat-name', message.name);
    name.style.color = nameColor(look.color);
    const time = node('time', null, chatTime(message.at));
    time.dateTime = new Date(message.at).toISOString();
    time.title = new Date(message.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
    top.append(face, name, time);
    if (admin) {
      const remove = node('button', 'lobby-chat-remove', 'Remove');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Remove message from ${message.name}`);
      remove.addEventListener('click', () => hide(message.id, remove));
      top.append(remove);
    }
    item.append(top, node('p', 'lobby-chat-text', message.text));
    return item;
  }

  function render() {
    const next = JSON.stringify([me, admin, messages.map(m => [m.id, m.name, m.look?.color, m.look?.shape, m.look?.eyes])]);
    empty.hidden = messages.length > 0;
    if (next === signature) return;
    const stick = nearBottom() || !signature;
    const lastShown = Number(feed.lastElementChild?.dataset.id || 0);
    signature = next;
    feed.replaceChildren(...messages.map(row));
    if (stick) toBottom();
    else if ((messages.at(-1)?.id ?? 0) > lastShown) latest.hidden = false;
    if (collapsed) {
      const unread = messages.filter(m => m.id > seenId && m.accountId !== me).length;
      badge.textContent = unread > 9 ? '9+' : String(unread);
      badge.hidden = !unread;
    } else {
      seenId = messages.at(-1)?.id ?? seenId;
    }
  }

  function composer(data) {
    const can = Boolean(data.canSend);
    form.hidden = !data.signedIn;
    input.disabled = send.disabled = !can || sending;
    const lock = !data.signedIn ? 'Log in to chat.'
      : can ? '' : data.mutedUntil ? `You can chat again at ${chatTime(data.mutedUntil)}.` : 'Your account can’t use chat right now.';
    if (lock) note(lock, 'lock');
    else if (status.dataset.kind === 'lock') note('');
  }

  function note(text, kind = '') {
    status.textContent = text;
    status.dataset.kind = kind;
    status.hidden = !text;
  }

  async function poll() {
    clearTimeout(timer);
    if (stopped) return;
    if (document.hidden) return;
    let wait = POLL_MS;
    try {
      const res = await fetchImpl(FEED, { credentials: 'include', cache: 'no-store', headers: { accept: 'application/json', ...(etag ? { 'If-None-Match': etag } : {}) } });
      if (res.status === 304) return;
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error(data?.error || 'unavailable');
      if (!data.enabled) {
        root.hidden = true;
        stopped = true;
        return;
      }
      etag = res.headers.get('ETag');
      root.hidden = false;
      me = data.accountId ?? null;
      admin = Boolean(data.isAdmin);
      messages = Array.isArray(data.messages) ? data.messages : [];
      if (status.dataset.kind === 'offline') note('');
      composer(data);
      render();
    } catch {
      wait = RETRY_MS;
      if (!root.hidden && messages.length) note('Chat is reconnecting…', 'offline');
    } finally {
      if (!stopped) timer = setTimeout(poll, wait);
    }
  }

  async function post(text) {
    const res = await fetchImpl(FEED, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ text }) });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  }

  async function hide(id, button) {
    button.disabled = true;
    const res = await fetchImpl(`${FEED}/${encodeURIComponent(id)}`, { method: 'DELETE', credentials: 'include', headers: { accept: 'application/json' } }).catch(() => null);
    if (res?.ok) {
      messages = messages.filter(m => m.id !== id);
      render();
    } else {
      button.disabled = false;
      note('Could not remove that message.', 'error');
    }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || sending) return;
    sending = true;
    send.disabled = true;
    try {
      const res = await post(text).catch(() => ({ ok: false, status: 0, data: null }));
      if (res.ok && res.data?.message) {
        input.value = '';
        note('');
        if (!messages.some(m => m.id === res.data.message.id)) messages = [...messages, res.data.message];
        render();
        toBottom();
      } else {
        note(res.data?.error || 'Message not sent. Try again.', 'error');
      }
    } finally {
      sending = false;
      send.disabled = input.disabled;
      input.focus();
      poll();
    }
  });
  input.addEventListener('input', () => { if (status.dataset.kind === 'error') note(''); });
  feed.addEventListener('scroll', () => { if (nearBottom()) latest.hidden = true; });
  latest.addEventListener('click', toBottom);
  toggle.addEventListener('click', () => {
    setCollapsed(!collapsed);
    saveCollapsed(collapsed);
    if (!collapsed) input.focus({ preventScroll: true });
  });
  const wake = () => { if (!document.hidden) poll(); };
  document.addEventListener('visibilitychange', wake);

  root.hidden = true;
  setCollapsed(collapsed);
  note('');
  poll();
  return () => {
    stopped = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', wake);
  };
}
