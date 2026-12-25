/*
 * A made-up recording, so the scene has something to replay. Five attempts at
 * a hundred samples a second: where the aim point was on the paper, in
 * millimetres from the middle. Seeded, so the server and the browser agree,
 * and labelled as a sample wherever it is shown. No real session is in here.
 */
export const RATE = 100;
/** Seconds from the start to the moment of the shot, and a little after. */
export const MOMENT = 3;
export const LENGTH = 3.4;
export const COUNT = Math.round(LENGTH * RATE) + 1;
export const MARK = Math.round(MOMENT * RATE);
/** Rings on the paper are this far apart, ten in the middle. */
export const RING = 8;

export type Attempt = {
  /** x, y, x, y ... */
  path: Float32Array;
  /** Movement in millimetres a second, for the strip underneath. */
  speed: Float32Array;
  mark: { x: number; y: number };
  /** Widest distance from its own centre in the second before the last 0.2. */
  hold: number;
  /** How far the aim point travelled in the last 0.2 seconds. */
  last: number;
  ring: number;
};

function random(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** shake: how unsteady; rest: where the hold settles; pull: the last flinch. */
function make(seed: number, shake: number, rest: [number, number], pull: [number, number]): Attempt {
  const r = random(seed);
  const waves = Array.from({ length: 7 }, (_, i) => ({
    f: 0.5 + i * 0.75 + r() * 0.5,
    a: (shake * (0.5 + r())) / (1 + i * 0.75),
    p: r() * 7,
    q: r() * 7,
  }));
  const from = [-46 - r() * 18, 38 + r() * 20];
  const path = new Float32Array(COUNT * 2);
  const speed = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const t = i / RATE;
    const settle = Math.exp(-t * 2.5) * (1 + t * 1.6);
    // Steadier as the attempt goes on, the way a breath being let out is.
    const calm = 0.45 + 0.9 * Math.exp(-t * 0.9);
    const late = Math.min(1, Math.max(0, (t - (MOMENT - 0.2)) / 0.2));
    const after = Math.max(0, t - MOMENT);
    const flinch = late * late * (3 - 2 * late) + after * 3.2;
    let x = rest[0] + from[0] * settle + pull[0] * flinch;
    let y = rest[1] + from[1] * settle + pull[1] * flinch;
    for (const w of waves) {
      x += w.a * calm * Math.sin(w.f * Math.PI * 2 * t * 0.62 + w.p);
      y += w.a * calm * Math.sin(w.f * Math.PI * 2 * t * 0.55 + w.q) * 0.9;
    }
    path[i * 2] = x;
    path[i * 2 + 1] = y;
    if (i) speed[i] = Math.hypot(x - path[i * 2 - 2], y - path[i * 2 - 1]) * RATE;
  }
  speed[0] = speed[1];
  return { path, speed, ...read(path, MARK) };
}

/** What a recording says about the shot at sample `end`. */
export function read(path: ArrayLike<number>, end: number) {
  const mark = { x: path[end * 2], y: path[end * 2 + 1] };
  const from = Math.max(0, end - 120);
  const to = Math.max(from + 1, end - 20);
  let cx = 0;
  let cy = 0;
  for (let i = from; i < to; i++) {
    cx += path[i * 2] / (to - from);
    cy += path[i * 2 + 1] / (to - from);
  }
  let hold = 0;
  let last = 0;
  for (let i = from; i < to; i++) hold = Math.max(hold, Math.hypot(path[i * 2] - cx, path[i * 2 + 1] - cy));
  for (let i = Math.max(1, end - 19); i <= end; i++)
    last += Math.hypot(path[i * 2] - path[i * 2 - 2], path[i * 2 + 1] - path[i * 2 - 1]);
  return { mark, hold, last, ring: Math.max(0, 10 - Math.floor(Math.hypot(mark.x, mark.y) / RING)) };
}

export const attempts: Attempt[] = [
  make(11, 7.5, [9, -4], [17, -21]),
  make(23, 5.6, [-7, 5], [-15, -9]),
  make(37, 4.6, [5, 6], [9, -13]),
  make(41, 3.4, [-4, -2], [5, -7]),
  make(59, 2.4, [1, 1], [1.5, -3]),
];
