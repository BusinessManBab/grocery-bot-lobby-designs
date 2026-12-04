export const ME_TIMEOUT_MS = 4000;

export function authUrls(base, locationHref) {
  try {
    const href = new URL(locationHref);
    const server = new URL(base || locationHref);
    const crossOrigin = server.origin !== href.origin;
    const next = crossOrigin ? href.href : href.pathname + href.search;
    const build = (path, withNext) => {
      const url = new URL(path, server);
      if (withNext) url.searchParams.set('next', next);
      return crossOrigin ? url.toString() : url.pathname + url.search;
    };
    return { me: build('/api/me'), login: build('/auth/login', true), logout: build('/auth/logout', true), account: '/account' };
  } catch {
    return null;
  }
}

export function loginHref(next) {
  return `/auth/login?next=${encodeURIComponent(next || '/')}`;
}

export function normalizeMe(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const loginEnabled = payload.loginEnabled === true;
  const signedIn = loginEnabled && payload.signedIn === true;
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const assignment = payload.checkedIn;
  const checkedIn = signedIn && assignment && assignment.slotId !== undefined ? { slotId: assignment.slotId, startsAt: assignment.startsAt,
    lobbyCode: typeof assignment.lobbyCode === 'string' ? assignment.lobbyCode : null,
    watchUrl: typeof assignment.watchUrl === 'string' ? assignment.watchUrl : null,
    ...(Number.isInteger(assignment.wave) ? { wave: assignment.wave, waveStatus: assignment.waveStatus } : {}) } : null;
  return {
    loginEnabled,
    signedIn,
    name: name || 'Player',
    accountId: signedIn ? payload.accountId ?? null : null,
    isAdmin: signedIn && payload.isAdmin === true,
    look: signedIn && payload.look && typeof payload.look === 'object' ? payload.look : null,
    checkedIn,
    nameChangeAllowedAt: signedIn && Number.isFinite(payload.nameChangeAllowedAt) ? payload.nameChangeAllowedAt : null,
    needsDisplayName: signedIn && payload.needsDisplayName === true,
  };
}

export async function fetchMe(urls, fetchImpl = globalThis.fetch) {
  if (!urls || !fetchImpl) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ME_TIMEOUT_MS);
  try {
    const response = await fetchImpl(urls.me, { credentials: 'include', signal: controller.signal, headers: { accept: 'application/json' } });
    if (!response.ok) return null;
    return normalizeMe(await response.json());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function link(href, text, className) {
  const a = document.createElement('a');
  a.href = href;
  a.textContent = text;
  if (className) a.className = className;
  return a;
}

function logoutForm(action) {
  const form = document.createElement('form');
  form.method = 'post';
  form.action = action;
  form.className = 'auth-logout';
  const button = document.createElement('button');
  button.type = 'submit';
  button.textContent = 'Log out';
  form.append(button);
  return form;
}

export function renderAuth(container, me, urls) {
  if (!container || !me || !me.loginEnabled || !urls) return;
  const items = me.signedIn
    ? [link(urls.account, me.name, 'auth-name'), logoutForm(urls.logout)]
    : [link(urls.login, 'Log in', 'auth-login')];
  container.replaceChildren(...items);
  container.hidden = false;
}

export function applyLoginOnly(root, me, urls) {
  if (!root || !me || !urls) return;
  if (me.loginEnabled) for (const el of root.querySelectorAll('[data-login-only]')) el.hidden = false;
  if (me.isAdmin) for (const el of root.querySelectorAll('[data-admin-only]')) el.hidden = false;
  for (const a of root.querySelectorAll('a[data-account-link]')) a.href = urls.account;
}

export async function initAuth(root = document, base = '', fetchImpl = globalThis.fetch) {
  const urls = authUrls(base, globalThis.location?.href);
  const me = await fetchMe(urls, fetchImpl);
  if (!me) return null;
  for (const mount of root.querySelectorAll('[data-auth]')) renderAuth(mount, me, urls);
  applyLoginOnly(root, me, urls);
  return me;
}
