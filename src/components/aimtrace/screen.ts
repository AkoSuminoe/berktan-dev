import type { Range, Shot } from './range';
import { RING } from './recording';

/*
 * What the phone shows: the aim on the target, the hand itself, how much it
 * moves, and the shot. My own drawing of the idea, not a screen from the app.
 */
export const SCREEN = { w: 440, h: 953 };
const GLOW = '#8f9aff';
const DIM = 'rgba(245,245,247,.62)';
const INK = '#f5f5f7';

/** The pistol and the hand from the side, in the model's own coordinates. */
const poly = (points: number[]) => {
  const p = new Path2D();
  for (let i = 0; i < points.length; i += 2) p[i ? 'lineTo' : 'moveTo'](points[i], -points[i + 1]);
  p.closePath();
  return p;
};
let shapes: { gun: Path2D; hand: Path2D } | null = null;
function outline() {
  if (shapes) return shapes;
  const gun = poly([-0.76, 0.27, 1.06, 0.27, 1.06, 0, 0.98, -0.17, 0.95, -0.24, 0.95, -0.4, 0.46, -0.4, 0.44, -0.2, 0.42, -0.42, 0.3, -0.5, 0.1, -0.5, -0.1, -0.42, -0.24, -0.66, -0.36, -1.2, -0.78, -1.14, -0.6, -0.36, -0.58, -0.2, -0.76, -0.04]);
  const hand = new Path2D();
  for (const [x, y, x2, y2, r] of [
    [-0.3, -0.27, 0.12, -0.27, 0.1], [-0.35, -0.46, 0.0, -0.48, 0.1], [-0.42, -0.65, -0.06, -0.69, 0.1], [-0.5, -0.83, -0.14, -0.87, 0.09],
    [-1.1, -0.56, -0.4, -0.45, 0.19], [-1.1, -0.6, -0.5, -0.7, 0.18], [-1.9, -0.8, -1.05, -0.58, 0.19],
  ]) {
    const a = Math.atan2(-(y2 - y), x2 - x);
    const one = new Path2D();
    one.arc(x, -y, r, a + Math.PI / 2, a - Math.PI / 2);
    one.arc(x2, -y2, r, a - Math.PI / 2, a + Math.PI / 2);
    one.closePath();
    hand.addPath(one);
  }
  return (shapes = { gun, hand });
}

export type Tilt = { pitch: number; yaw: number; back: number };

export function draw(g: CanvasRenderingContext2D, range: Range, tilt: Tilt, arrived: boolean, font: string, time: number) {
  const { w, h } = SCREEN;
  const taken = range.taken;
  const result: Shot | null = arrived && taken ? taken.shot : null;
  g.fillStyle = '#0b0c13';
  g.fillRect(0, 0, w, h);
  g.textBaseline = 'alphabetic';
  const say = (text: string, x: number, y: number, size: number, color = INK, weight = 500, align: CanvasTextAlign = 'left') => {
    g.font = `${weight} ${size}px ${font}`;
    g.textAlign = align;
    g.fillStyle = color;
    g.fillText(text, x, y);
  };

  // --- Heading
  g.fillStyle = result ? INK : GLOW;
  g.globalAlpha = result ? 1 : 0.55 + 0.45 * Math.sin(time * 6);
  g.beginPath();
  g.arc(48, 62, 8, 0, 7);
  g.fill();
  g.globalAlpha = 1;
  say(result ? 'Shot read' : 'Reading the hand', 70, 72, 28, INK, 600);

  // --- The target and the way the aim took over it
  const cx = w / 2;
  const cy = 272;
  const mm = 162 / 84;
  for (let ring = 1; ring <= 10; ring++) {
    g.beginPath();
    g.arc(cx, cy, (11 - ring) * RING * mm, 0, 7);
    if (ring === 1 || ring === 7) {
      g.fillStyle = ring === 1 ? '#14161f' : '#1f2230';
      g.fill();
    }
    g.strokeStyle = 'rgba(245,245,247,.13)';
    g.lineWidth = 1.5;
    g.stroke();
  }
  const path = result ? taken!.path : range.path;
  // A tenth of a second behind: it had to be sent first.
  const end = result ? taken!.end : Math.max(0, range.count - 11);
  const start = Math.max(0, end - (result ? 220 : 130));
  g.save();
  g.beginPath();
  g.arc(cx, cy, 88 * mm, 0, 7);
  g.clip();
  g.lineCap = g.lineJoin = 'round';
  for (let i = start; i < end; i += 5) {
    const hot = result && i >= end - 20;
    g.beginPath();
    g.moveTo(cx + path[i * 2] * mm, cy - path[i * 2 + 1] * mm);
    for (let k = i + 1; k <= Math.min(end, i + 5); k++) g.lineTo(cx + path[k * 2] * mm, cy - path[k * 2 + 1] * mm);
    g.globalAlpha = hot ? 1 : 0.15 + 0.85 * ((i - start) / Math.max(1, end - start));
    g.strokeStyle = hot ? '#ffffff' : GLOW;
    g.lineWidth = hot ? 7 : 5;
    g.stroke();
  }
  g.globalAlpha = 1;
  if (end > 0) {
    const x = cx + path[end * 2] * mm;
    const y = cy - path[end * 2 + 1] * mm;
    g.beginPath();
    g.arc(x, y, result ? 13 : 9, 0, 7);
    g.fillStyle = result ? '#0b0c13' : '#fff';
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = '#fff';
    if (result) g.stroke();
  }
  g.restore();

  // --- The hand, as the sensor feels it, over a level one
  g.fillStyle = 'rgba(245,245,247,.05)';
  g.beginPath();
  g.roundRect(24, 462, w - 48, 236, 28);
  g.fill();
  const { gun, hand } = outline();
  const place = (turn: number, back: number, up: number) => {
    g.translate(w / 2 + 44 - back * 60, 584 - up);
    g.rotate(-turn);
    g.scale(122, 122);
  };
  g.save();
  g.beginPath();
  g.roundRect(24, 462, w - 48, 236, 28);
  g.clip();
  g.save();
  place(0, 0, 0);
  g.lineWidth = 0.014;
  g.setLineDash([0.05, 0.05]);
  g.strokeStyle = 'rgba(245,245,247,.3)';
  g.stroke(gun);
  g.restore();
  g.save();
  place(tilt.pitch * 1.6, tilt.back, tilt.pitch * 40);
  g.fillStyle = '#5f6bd8';
  g.fill(gun);
  g.fillStyle = '#c3c9ff';
  g.fill(hand);
  g.fillStyle = '#fff';
  g.fillRect(0.47, 0.2, 0.46, 0.17);
  g.restore();
  g.restore();
  const deg = (tilt.pitch * 180) / Math.PI;
  say('Hand', 46, 504, 24, DIM);
  say(`${deg >= 0 ? '+' : '−'}${Math.abs(deg).toFixed(1)}°`, 46, 540, 30, INK, 600);

  // --- How much it moved
  const bars = 44;
  for (let b = 0; b < bars; b++) {
    const i = end - (bars - b) * 5;
    if (i < 1) continue;
    let v = 0;
    for (let k = i; k < i + 5; k++) v += Math.hypot(path[k * 2] - path[k * 2 - 2], path[k * 2 + 1] - path[k * 2 - 1]);
    const tall = 4 + Math.min(1, Math.sqrt(v / 18)) * 66;
    g.fillStyle = result && b >= bars - 4 ? '#fff' : GLOW;
    g.globalAlpha = 0.35 + 0.65 * (b / bars);
    g.beginPath();
    g.roundRect(30 + b * ((w - 60) / bars), 760 - tall / 2, 5, tall, 2.5);
    g.fill();
  }
  g.globalAlpha = 1;

  // --- The numbers
  const show = result ?? range.shots[range.shots.length - 1];
  const cells: [string, string][] = [
    ['Ring', show ? String(show.ring) : '–'],
    ['Hold', show ? `${show.hold.toFixed(1)}` : '–'],
    ['Last 0.2 s', show ? `${show.last.toFixed(1)}` : '–'],
  ];
  cells.forEach(([k, v], n) => {
    const x = [36, 144, 270][n];
    say(v, x, 868, n ? 40 : 54, result ? INK : DIM, 600);
    say(k, x, 904, 22, DIM);
  });
}
