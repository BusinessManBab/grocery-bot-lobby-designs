export const MAX_SHOWN = 10;
// World x of the rendered slots (tools/hero-render/render.py, mode=lobby): back row, then front row.
const ROW_X = [[-1.95, -0.98, 0, 0.98, 1.95], [-2.15, -1.08, 0, 1.08, 2.15]];
const lerp = (a, b, t) => a + (b - a) * t;

// Project a platform point: x is world metres across, depth 0 = back row, 1 = front row.
export function platformPoint(slots, x, depth) {
  const row = r => {
    const xs = ROW_X[r], list = slots.slice(r * 5, r * 5 + 5);
    let i = 0;
    while (i < xs.length - 2 && x > xs[i + 1]) i++;
    const t = (x - xs[i]) / (xs[i + 1] - xs[i]);
    return { x: lerp(list[i].base[0], list[i + 1].base[0], t), y: lerp(list[i].base[1], list[i + 1].base[1], t), scale: lerp(list[i].scale, list[i + 1].scale, t) };
  };
  const back = row(0), front = row(1);
  return { x: lerp(back.x, front.x, depth), y: lerp(back.y, front.y, depth), scale: lerp(back.scale, front.scale, depth) };
}

// How far the back row may extrapolate past the rendered slots and still stand on the platform deck.
export const BACK_REACH = 2.9;

// World x on the back row whose projection lands on screen x `target` (the back row is monotonic in x).
function backXAt(slots, target) {
  let lo = -BACK_REACH, hi = BACK_REACH;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (platformPoint(slots, mid, 0).x < target) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// Small groups stand in one row. Bigger ones zigzag: the front row is spread evenly and each
// back-row bot stands, on screen, halfway between two front-row bots so its body stays visible.
// The camera looks at the platform from the left, so this has to be solved in screen space.
export function lineupSpots(count, slots) {
  const n = Math.min(count, MAX_SHOWN);
  if (!n) return { spots: [], rowGap: 0, size: 0 };
  if (n <= 4) {
    const gap = 1.05;
    return { spots: Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * gap, depth: .62, back: false })), rowGap: gap, size: .78 };
  }
  const front = Math.ceil(n / 2), back = n - front;
  const reach = ROW_X[1][4];
  const gap = Math.min(1.25, (2 * reach) / Math.max(1, front - 1 + (back === front ? .5 : 0)));
  // An even count leaves one back-row bot past the last front-row bot; shift the front left to keep it centred.
  const shift = back === front ? -gap / 4 : 0;
  const fronts = Array.from({ length: front }, (_, i) => ({ x: (i - (front - 1) / 2) * gap + shift, depth: 1, back: false }));
  const screen = fronts.map(f => platformPoint(slots, f.x, 1).x);
  const step = screen.length > 1 ? screen[1] - screen[0] : 0;
  const backs = Array.from({ length: back }, (_, i) => {
    const target = i + 1 < screen.length ? (screen[i] + screen[i + 1]) / 2 : screen[i] + step / 2;
    return { x: backXAt(slots, target), depth: 0, back: true };
  });
  const spots = [];
  fronts.forEach((f, i) => { spots.push(f); if (backs[i]) spots.push(backs[i]); });
  return { spots, rowGap: gap, size: n <= 6 ? .72 : .66 };
}
