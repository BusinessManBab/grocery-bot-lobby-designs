export const OSLO = 'Europe/Oslo';
export const NAME_MIN = 2;
export const NAME_MAX = 24;
export const DEFAULT_MIN_MATCHES = 5;
export const TOP_RANKED = 10;
export const WAREHOUSE_FLOOR = 1400;
export const RANKS = [
  { id: 'unranked', name: 'Unranked', range: 'Fewer than 5 ranked games' },
  { id: 'bag', name: 'Bag', range: 'Under 1000' },
  { id: 'basket', name: 'Basket', range: '1000–1099' },
  { id: 'cart', name: 'Cart', range: '1100–1199' },
  { id: 'forklift', name: 'Forklift', range: '1200–1299' },
  { id: 'truck', name: 'Truck', range: '1300–1399' },
  { id: 'roadtrain', name: 'Road Train', range: '1400 and up' },
  { id: 'warehouse', name: 'Warehouse', range: `Top ${TOP_RANKED} among Road Train players` },
];
const LEGACY_TIERS = { provemaned: 'unranked', plastpose: 'bag', handlekurv: 'basket', handlevogn: 'cart', pantemaskin: 'forklift', ferskvaredisk: 'truck', butikksjef: 'roadtrain', grossist: 'roadtrain' };

export function normalizeTier(tier) {
  const id = LEGACY_TIERS[tier?.id] || tier?.id;
  const rank = RANKS.find(r => r.id === id);
  return rank ? { id: rank.id, name: rank.name } : null;
}
export const PROVISIONAL_TIER = normalizeTier({ id: 'unranked' });

export function ratingTier(rating, matches, minMatches = DEFAULT_MIN_MATCHES, place = null) {
  if (!Number.isFinite(rating) || !(matches >= minMatches)) return PROVISIONAL_TIER;
  if (Number.isInteger(place) && place <= TOP_RANKED && rating >= WAREHOUSE_FLOOR) return normalizeTier({ id: 'warehouse' });
  const steps = ['basket', 'cart', 'forklift', 'truck', 'roadtrain'];
  return normalizeTier({ id: rating < 1000 ? 'bag' : steps[Math.min(steps.length - 1, Math.floor((rating - 1000) / 100))] });
}

export function rankRows(rows, minMatches = DEFAULT_MIN_MATCHES) {
  const isRanked = row => row.matches >= minMatches && Number.isFinite(row.rating);
  let place = 0;
  return [...rows.filter(isRanked).sort((a, b) => a.rank - b.rank).map(row => {
    place += 1;
    return { ...row, tier: ratingTier(row.rating, row.matches, minMatches, place) };
  }), ...rows.filter(row => !isRanked(row)).map(row => ({ ...row, rank: null, rating: null, lastDelta: null, tier: PROVISIONAL_TIER }))];
}

export function rankedProgress(matches, minMatches = DEFAULT_MIN_MATCHES) {
  return `${Math.min(num(matches), minMatches)} of ${minMatches} games played`;
}
export const SLOT_HOURS = ['13:00', '19:00'];
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export function slotHours(ranked) {
  const times = Array.isArray(ranked?.times) ? ranked.times.filter(t => typeof t === 'string' && HHMM.test(t)) : [];
  return times.length ? times : SLOT_HOURS;
}

export function normalizeSeason(payload) {
  if (!payload || typeof payload !== 'object' || typeof payload.id !== 'string' || !payload.id) return null;
  const preseason = payload.preseason === true;
  const name = typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : (preseason ? 'Pre-season' : payload.id);
  return { id: payload.id, name, preseason, note: preseason && typeof payload.note === 'string' ? payload.note : null };
}

export function normalizeSeasons(list) {
  return (Array.isArray(list) ? list : []).map(normalizeSeason).filter(Boolean);
}

const clockFormat = new Intl.DateTimeFormat('en-GB', { timeZone: OSLO, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: OSLO, year: 'numeric', month: '2-digit', day: '2-digit' });
const dateFormat = new Intl.DateTimeFormat('en-GB', { timeZone: OSLO, weekday: 'short', day: 'numeric', month: 'short' });
const shortDateFormat = new Intl.DateTimeFormat('en-GB', { timeZone: OSLO, day: 'numeric', month: 'short', year: 'numeric' });

export function toMs(value) {
  if (Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

const num = (value, fallback = 0) => (Number.isFinite(value) ? value : fallback);
const str = value => (typeof value === 'string' ? value.trim() : '');

export function osloClock(ms) {
  return clockFormat.format(ms);
}

export function osloDay(ms) {
  return dayFormat.format(ms);
}

export function osloDate(ms) {
  return shortDateFormat.format(ms);
}

export function slotWhen(startsAt, now) {
  const at = toMs(startsAt);
  if (at === null) return '';
  const time = `at ${osloClock(at)}`;
  const day = osloDay(at);
  if (day === osloDay(now)) return `today ${time}`;
  if (day === osloDay(now + 86400000)) return `tomorrow ${time}`;
  if (day === osloDay(now - 86400000)) return `yesterday ${time}`;
  return `${dateFormat.format(at).replace(',', '')} ${time}`;
}

const pad = n => String(n).padStart(2, '0');

export function formatCountdown(ms) {
  if (!Number.isFinite(ms)) return '';
  const total = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (days > 0) return `${days} d ${hours} h`;
  if (hours > 0) return `${hours} h ${pad(minutes)} min`;
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function spokenCountdown(ms) {
  if (!Number.isFinite(ms)) return '';
  const total = Math.max(0, Math.ceil(ms / 60000));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours >= 24) return `${Math.floor(hours / 24)} days`;
  if (hours > 0) return `${hours} h ${minutes} min`;
  return total <= 1 ? 'under a minute' : `${total} minutes`;
}

export function botsLabel(count) {
  const n = num(count);
  if (n <= 0) return 'No bots checked in yet';
  return n === 1 ? '1 bot checked in' : `${n} bots checked in`;
}

export const PHASE_STEPS = ['Scheduled', 'Check-in', 'Playing', 'Finished'];

const REASONS = { insufficient_players: 'Too few bots checked in.', cancelled_by_admin: 'Cancelled by an admin.' };

export function normalizeSlot(slot) {
  if (!slot || typeof slot !== 'object') return null;
  const startsAt = toMs(slot.startsAt);
  if (startsAt === null) return null;
  const lobbies = (Array.isArray(slot.lobbies) ? slot.lobbies : []).filter(l => l && typeof l.code === 'string').map(l => ({
    code: l.code,
    status: str(l.status) || 'countdown',
    players: Array.isArray(l.players) ? l.players.length : num(l.players),
    ...(l.wave == null ? {} : { wave: num(l.wave) }),
    watchUrl: typeof l.watchUrl === 'string' && l.watchUrl ? l.watchUrl : null,
    town: str(l.town?.name),
    results: (Array.isArray(l.results) ? l.results : []).filter(r => r && typeof r.name === 'string').map(r => ({
      placement: num(r.placement, null),
      name: r.name,
      accountId: r.accountId ?? null,
      score: num(r.score, null),
      delivered: num(r.delivered, null),
      onTime: num(r.onTime, null),
      ratingBefore: num(r.ratingBefore, null),
      ratingAfter: num(r.ratingAfter, null),
      tier: normalizeTier(r.tier),
      delta: num(r.delta, null),
      matches: num(r.matches, null),
    })).sort((a, b) => num(a.placement, 99) - num(b.placement, 99)),
  }));
  return {
    id: slot.id,
    startsAt,
    checkinOpensAt: toMs(slot.checkinOpensAt) ?? startsAt - 15 * 60000,
    status: str(slot.status) || 'scheduled',
    kind: slot.kind === 'adhoc' ? 'adhoc' : 'scheduled',
    difficulty: str(slot.difficulty),
    checkedIn: num(slot.checkedIn),
    finishedAt: toMs(slot.finishedAt),
    reason: REASONS[str(slot.reason)] ?? str(slot.reason),
    ...(Array.isArray(slot.waves) ? { waves: slot.waves.map(w => ({
      number: num(w.number), startsAt: toMs(w.startsAt), status: str(w.status),
    })) } : {}),
    lobbies,
  };
}

export function normalizeRanked(payload) {
  if (!payload || typeof payload !== 'object') return null;
  return {
    enabled: payload.enabled === true,
    now: toMs(payload.now),
    checkinMinutes: num(payload.checkinMinutes, 15),
    minMatches: num(payload.minMatches, DEFAULT_MIN_MATCHES),
    minLobby: num(payload.minLobby, 5),
    maxLobby: num(payload.maxLobby, 10),
    times: slotHours(payload),
    season: normalizeSeason(payload.season),
    next: normalizeSlot(payload.next),
    recent: (Array.isArray(payload.recent) ? payload.recent : []).map(normalizeSlot).filter(Boolean),
  };
}

export const LOBBY_GRACE_MS = 15 * 60000;
const MATCH_MS = 10 * 60000;

export function slotEndsAt(slot) {
  if (slot.finishedAt != null) return slot.finishedAt;
  if (slot.status === 'cancelled') return slot.startsAt;
  const waves = (slot.waves || []).map(w => w.startsAt).filter(Number.isFinite);
  return Math.max(slot.startsAt, ...waves) + MATCH_MS;
}

export function lobbySlot(ranked, now) {
  if (!ranked?.enabled) return { slot: null, opensAt: null };
  const next = ranked.next;
  if (next && (['checkin', 'running'].includes(next.status) || now >= next.checkinOpensAt)) return { slot: next, opensAt: next.checkinOpensAt };
  const done = ranked.recent.find(s => ['finished', 'cancelled'].includes(s.status) && now < slotEndsAt(s) + LOBBY_GRACE_MS);
  if (done) return { slot: done, opensAt: null };
  return { slot: null, opensAt: next?.checkinOpensAt ?? null };
}

export function rankedPhase(ranked, now) {
  if (!ranked) return { phase: 'error', step: -1, title: 'Ranked status is unavailable', detail: 'We can’t reach the game server right now. Try again in a minute.', target: null };
  if (!ranked.enabled) return { phase: 'disabled', step: -1, title: 'Ranked has not opened yet', detail: 'Practice locally or in the browser while you wait.', target: null };
  const slot = ranked.next;
  if (!slot) return { phase: 'none', step: -1, title: 'No ranked game scheduled', detail: `Ranked games run every day at ${slotHours(ranked).join(' and ')}.`, target: null };
  const when = slotWhen(slot.startsAt, now);
  const base = { slot, when };
  if (slot.status === 'cancelled') return { ...base, phase: 'cancelled', step: -1, title: 'The game was cancelled', detail: slot.reason || 'Too few bots checked in.', target: null };
  if (slot.status === 'finished') return { ...base, phase: 'finished', step: 3, title: 'The game is finished', detail: 'See the results on the leaderboard.', target: null };
  if (slot.status === 'running') {
    const n = slot.lobbies.length;
    return { ...base, phase: 'running', step: 2, title: 'Games are running', detail: n === 1 ? '1 lobby is playing now.' : `${n} lobbies are playing now.`, target: null };
  }
  if (slot.status === 'checkin' || now >= slot.checkinOpensAt) {
    if (now >= slot.startsAt) return { ...base, phase: 'starting', step: 2, title: 'Setting up the lobbies', detail: botsLabel(slot.checkedIn) + '.', target: null };
    const short = slot.checkedIn < ranked.minLobby ? ` At least ${ranked.minLobby} are needed to play.` : '';
    return { ...base, phase: 'checkin', step: 1, title: 'Check-in is open', detail: `Start your bot with grocerybot ranked now.${short}`, label: 'Starts in', target: slot.startsAt };
  }
  return { ...base, phase: 'waiting', step: 0, title: `Next ranked game ${when}`, detail: `Check-in opens at ${osloClock(slot.checkinOpensAt)}, ${ranked.checkinMinutes} minutes before the start.`, label: 'Check-in opens in', target: slot.checkinOpensAt };
}

export function formatRating(value) {
  if (!Number.isFinite(value)) return '–';
  return String(Math.round(value));
}

export function formatDelta(value) {
  if (!Number.isFinite(value)) return { text: '–', dir: 'none', label: 'No change yet' };
  const rounded = Math.round(value);
  if (rounded === 0) return { text: '±0', dir: 'flat', label: 'Unchanged' };
  const abs = String(Math.abs(rounded));
  return rounded > 0
    ? { text: `+${abs}`, dir: 'up', label: `Up ${abs}` }
    : { text: `−${abs}`, dir: 'down', label: `Down ${abs}` };
}

export function formatScore(value) {
  return Number.isFinite(value) ? String(Math.round(value)) : '–';
}

export function normalizeRatingRows(payload) {
  const rows = Array.isArray(payload?.rows) ? payload.rows : [];
  return rows
    .filter(row => row && typeof row.name === 'string' && row.name.trim())
    .map((row, index) => ({
      rank: Number.isInteger(row.rank) && row.rank > 0 ? row.rank : Number.isFinite(row.rating) ? index + 1 : null,
      accountId: row.accountId ?? null,
      name: row.name.trim(),
      rating: num(row.rating, null),
      tier: normalizeTier(row.tier),
      matches: num(row.matches),
      wins: num(row.wins),
      podiums: num(row.podiums),
      lastDelta: num(row.lastDelta, null),
      lastPlayedAt: toMs(row.lastPlayedAt),
      eligible: row.eligible === true,
      look: row.look && typeof row.look === 'object' ? row.look : null,
      ...(Array.isArray(row.badges) ? { badges: row.badges.filter(b => typeof b === 'string') } : {}),
    }));
}

export function normalizeLeaderboard(payload) {
  return {
    enabled: payload?.enabled !== false,
    minMatches: num(payload?.minMatches, DEFAULT_MIN_MATCHES),
    rows: normalizeRatingRows(payload),
    season: normalizeSeason(payload?.season),
    seasons: normalizeSeasons(payload?.seasons),
  };
}

export function normalizeAccountRating(payload) {
  const rating = payload?.rating;
  const minMatches = num(payload?.minMatches, DEFAULT_MIN_MATCHES);
  const ranked = Number.isFinite(rating?.rating) && !(rating.matches < minMatches);
  const tier = rating => Number.isFinite(rating.matches)
    ? ratingTier(rating.rating, rating.matches, minMatches, Number.isInteger(rating.rank) ? rating.rank : null)
    : normalizeTier(rating.tier);
  return {
    enabled: payload?.enabled === true,
    minMatches,
    season: normalizeSeason(payload?.season),
    rating: ranked ? { ...rating, tier: tier(rating) }
      : rating && typeof rating === 'object' ? { ...rating, rating: null, rank: null, tier: PROVISIONAL_TIER } : null,
  };
}

export function checkedInLobbyHref(checkedIn) {
  if (!checkedIn?.lobbyCode) return null;
  return checkedIn.watchUrl || `/lobby?slot=${encodeURIComponent(checkedIn.slotId)}#lobby-${encodeURIComponent(checkedIn.lobbyCode)}`;
}

export function normalizeMatchRows(payload) {
  const rows = Array.isArray(payload?.rows) ? payload.rows : Array.isArray(payload) ? payload : [];
  return rows.filter(row => row && toMs(row.startsAt) !== null).map(row => ({
    slotId: row.slotId ?? null,
    startsAt: toMs(row.startsAt),
    lobbyCode: typeof row.lobbyCode === 'string' ? row.lobbyCode : '',
    placement: num(row.placement, null),
    lobbySize: num(row.lobbySize, null),
    score: num(row.score, null),
    delivered: num(row.delivered, null),
    ratingBefore: num(row.ratingBefore, null),
    ratingAfter: num(row.ratingAfter, null),
    tier: normalizeTier(row.tier),
    delta: num(row.delta, null),
    matches: num(row.matches, null),
    season: typeof row.season === 'string' && row.season ? row.season : null,
  }));
}

export function seasonName(id) {
  if (id === 'preseason') return 'Pre-season';
  const found = /^s(\d+)$/.exec(id || '');
  return found ? `Season ${Number(found[1])}` : id || '';
}

export function ordinal(n) {
  const tens = n % 100;
  return `${n}${tens >= 11 && tens <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
}

export function placementLabel(placement, size) {
  if (!Number.isFinite(placement)) return '–';
  return Number.isFinite(size) ? `${ordinal(placement)} of ${size}` : ordinal(placement);
}

export function leaderboardPath(limit = 100, eligible = false, season = null) {
  return `/api/leaderboard/rating?limit=${limit}&eligible=${eligible ? 'true' : 'false'}${season ? `&season=${encodeURIComponent(season)}` : ''}`;
}

export function replayHref(code) {
  return code ? `/game/${encodeURIComponent(code)}` : null;
}

export function playerHref(accountId) {
  return accountId === null || accountId === undefined || accountId === '' ? null : `/player?id=${encodeURIComponent(accountId)}`;
}

export function rankedCommand(token) {
  return `GROCERYBOT_API_KEY=${token || 'gb2_...'} grocerybot ranked`;
}

export function tokenView(state) {
  const info = state?.info;
  if (state?.token) {
    return {
      state: 'created',
      title: 'Your new API token',
      body: 'Copy your token now. This is the only time it is shown, and the old one stopped working when you created this.',
      token: state.token,
      command: rankedCommand(state.token),
      actions: [{ id: 'done', label: 'Done, I saved it' }],
    };
  }
  if (state?.loading) return { state: 'loading', title: 'API token', body: 'Loading your token ...', actions: [] };
  if (state?.error && !info) return { state: 'error', title: 'API token', body: 'We couldn’t load your token. Try again.', actions: [{ id: 'retry', label: 'Try again' }] };
  const has = Boolean(info && info.prefix);
  const failed = state?.error ? ' We couldn’t create a new token. Try again.' : '';
  if (state?.confirm && has) {
    return {
      state: 'confirm',
      title: 'Create a new token?',
      body: `The old token (${info.prefix}...) stops working immediately. Bots that use it can no longer play ranked.`,
      actions: [{ id: 'create', label: 'Yes, create a new token', primary: true }, { id: 'cancel', label: 'Cancel' }],
    };
  }
  if (has) {
    const created = toMs(info.createdAt);
    return {
      state: 'active',
      title: 'API token',
      body: `Active token ${info.prefix}...${created ? `, created ${osloDate(created)}` : ''}. Lost it? Create a new one. The old token stops working immediately.${failed}`,
      command: rankedCommand(),
      actions: [{ id: 'confirm', label: 'Create a new token' }],
    };
  }
  return {
    state: 'none',
    title: 'API token',
    body: `Create a token to play ranked. Anyone with the token plays as you, so keep it to yourself.${failed}`,
    actions: [{ id: 'create', label: 'Create API token', primary: true }],
  };
}

export function validateName(value, current = '') {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name) return 'Enter a name.';
  if ([...name].length < NAME_MIN) return `Use at least ${NAME_MIN} characters.`;
  if ([...name].length > NAME_MAX) return `Use at most ${NAME_MAX} characters.`;
  if (!/^[\p{L}\p{N} ._-]+$/u.test(name)) return 'Use only letters, numbers, spaces and - _ .';
  if (current && name === current.trim()) return 'That is already your name.';
  return null;
}

const nameTimeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: OSLO, year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

export function nameChangeMessage(allowedAt, now) {
  const at = toMs(allowedAt);
  return at !== null && at > now ? `You can change your name again on ${nameTimeFormat.format(at)} (Oslo time).` : 'You can change your name now.';
}

export function nameErrorMessage(status, body, now) {
  const messages = {
    too_short: `Use at least ${NAME_MIN} characters.`,
    too_long: `Use at most ${NAME_MAX} characters.`,
    bad_chars: 'Use only letters, numbers, spaces and - _ .',
    taken: 'That name is taken. Pick another.',
  };
  if (messages[body?.code]) return messages[body.code];
  if (body?.code === 'too_soon' || status === 429) {
    const retryAt = toMs(body?.retryAt);
    return retryAt !== null ? `You can change your name once a day. ${nameChangeMessage(retryAt, now)}` : 'You can change your name once a day.';
  }
  if (status === 409) return messages.taken;
  if (status === 400) return 'That name was rejected. Use 2 to 24 characters.';
  if (status === 401) return 'You are logged out. Log in again.';
  return 'We couldn’t save the name. Try again.';
}

export function checkinStatus({ me, ranked, hasToken, now }) {
  const assignment = me?.checkedIn;
  if (assignment?.wave) {
    if (assignment.waveStatus === 'cancelled') return { tone: 'warn', text: 'Your lobby was a no contest. Your rating did not change.' };
    if (assignment.waveStatus === 'queued') {
      return { tone: 'ok', text: `Wave ${assignment.wave} starts around ${osloClock(assignment.startsAt)} Oslo time. Keep grocerybot ranked running.` };
    }
    if (assignment.waveStatus === 'finished') return { tone: 'ok', text: `Your bot finished wave ${assignment.wave}.` };
    return { tone: 'ok', text: `Your bot is in wave ${assignment.wave}, which started at ${osloClock(assignment.startsAt)} Oslo time.` };
  }
  const phase = rankedPhase(ranked, now);
  const slot = phase.slot;
  const mine = me?.checkedIn && slot && String(me.checkedIn.slotId) === String(slot.id);
  if (mine) {
    if (phase.phase === 'running' || phase.phase === 'starting') return { tone: 'ok', text: `Your bot is playing the game ${phase.when}.` };
    return { tone: 'ok', text: `Your bot is checked in for the game ${phase.when}. Keep grocerybot ranked running.` };
  }
  if (!slot || ['none', 'disabled', 'error', 'cancelled', 'finished'].includes(phase.phase)) {
    return { tone: 'muted', text: phase.phase === 'cancelled' ? `The game ${phase.when} was cancelled.` : `Check-in is closed. Ranked games run at ${slotHours(ranked).join(' and ')}.` };
  }
  if (!hasToken) return { tone: 'warn', text: 'Create an API token before you check in.' };
  if (phase.phase === 'checkin') return { tone: 'warn', text: `Check-in is open. Run grocerybot ranked now to join the game ${phase.when}.` };
  if (phase.phase === 'waiting') return { tone: 'muted', text: `Not checked in. Check-in for the game ${phase.when} opens at ${osloClock(slot.checkinOpensAt)}.` };
  return { tone: 'muted', text: `Your bot is not in the game ${phase.when}.` };
}

export const STATS = [
  { id: 'deliveries', name: 'Orders delivered', desc: 'Orders your trucks got to the customer.', colour: 'green', icon: 'box' },
  { id: 'on_time', name: 'On time', desc: 'Orders delivered before the deadline.', colour: 'blue', icon: 'clock' },
  { id: 'on_time_rate', name: 'On-time rate', desc: 'Share of your orders that arrived on time.', colour: 'teal', icon: 'clock', unit: '%', min: true },
  { id: 'pickups', name: 'Items picked up', desc: 'Every item your robots took off a shelf.', colour: 'orange', icon: 'hand' },
  { id: 'items_delivered', name: 'Items delivered', desc: 'Single items that reached a customer.', colour: 'gold', icon: 'box' },
  { id: 'perfect_orders', name: 'Perfect orders', desc: 'Orders where the customer was 100 % happy.', colour: 'purple', icon: 'smile' },
  { id: 'happiness', name: 'Customer happiness', desc: 'Average happiness across your orders.', colour: 'purple', icon: 'smile', unit: '%', min: true },
  { id: 'road_metres', name: 'Distance driven', desc: 'Kilometres your trucks drove on real Kongsberg roads.', colour: 'silver', icon: 'road', unit: ' km' },
  { id: 'delivery_streak', name: 'Delivery streak', desc: 'Most deliveries in a row without a gap.', colour: 'orange', icon: 'flame' },
  { id: 'comeback', name: 'Biggest comeback', desc: 'The largest deficit you came back from to take the lead.', colour: 'red', icon: 'up', unit: ' pts' },
  { id: 'first_delivery_seconds', name: 'Fastest first delivery', desc: 'Seconds from the start to your first delivered order.', colour: 'gold', icon: 'bolt', unit: ' s' },
  { id: 'biggest_delivery', name: 'Biggest delivery', desc: 'Most points from a single order.', colour: 'gold', icon: 'star', unit: ' pts' },
  { id: 'rush_deliveries', name: 'Rush hour hero', desc: 'Deliveries during rush hour, when the roads are full.', colour: 'red', icon: 'rush' },
  { id: 'night_deliveries', name: 'Night owl', desc: 'Deliveries after 20:00 game time.', colour: 'blue', icon: 'moon' },
  { id: 'orders_stolen', name: 'Order thief', desc: 'Orders you grabbed right after a rival let go of them.', colour: 'silver', icon: 'mask' },
  { id: 'wins', name: 'Wins', desc: 'Lobbies you won.', colour: 'gold', icon: 'trophy' },
];

export function formatStat(stat, value, mode) {
  if (!Number.isFinite(value)) return '–';
  let shown = stat.id === 'road_metres' ? value / 1000 : value;
  const decimals = stat.unit === '%' || mode === 'avg' || (stat.id === 'road_metres' && shown < 100) ? 1 : 0;
  shown = shown.toLocaleString('en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return `${shown}${stat.unit || ''}`;
}
