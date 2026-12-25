import { BACK, HIT, PITCH, TRAVEL, X, Y, type Feed } from './feed';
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

/** Seconds of movement the strip and the live path show. */
const STRIP = 0.8;
const PATH = 1.2;

/** `read` goes from 0 to 1 when a shot has come in, and back for the next. */
export function draw(g: CanvasRenderingContext2D, range: Range, feed: Feed, read: number, shown: Shot | null, font: string, time: number) {
  const { w, h } = SCREEN;
  const { taken } = range;
  g.globalAlpha = 1;
  g.fillStyle = '#0b0c13';
  g.fillRect(0, 0, w, h);
  g.textBaseline = 'alphabetic';
  g.lineCap = g.lineJoin = 'round';
  const say = (text: string, x: number, y: number, size: number, color = INK, weight = 500, alpha = 1) => {
    g.font = `${weight} ${size}px ${font}`;
    g.globalAlpha = alpha;
    g.fillStyle = color;
    g.fillText(text, x, y);
    g.globalAlpha = 1;
  };

  // --- Heading
  g.fillStyle = GLOW;
  g.globalAlpha = Math.max(read, 0.7 + 0.3 * Math.sin(time * 3));
  g.beginPath();
  g.arc(48, 62, 8, 0, 7);
  g.fill();
  // One after the other: two texts on top of each other cannot be read.
  say('Hand movement, live', 70, 72, 28, INK, 600, Math.max(0, 1 - read * 2));
  say('Shot received', 70, 72, 28, INK, 600, Math.max(0, read * 2 - 1));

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
  g.save();
  g.beginPath();
  g.arc(cx, cy, 88 * mm, 0, 7);
  g.clip();
  /** A line in pieces, brighter towards its end. */
  const trace = (n: number, at: (i: number) => [number, number], alpha: number, hot = 0) => {
    let [x, y] = at(0);
    for (let i = 1; i <= n; i++) {
      const [x2, y2] = at(i);
      g.beginPath();
      g.moveTo(cx + x * mm, cy - y * mm);
      g.lineTo(cx + x2 * mm, cy - y2 * mm);
      const end = i > n - hot;
      g.globalAlpha = alpha * (end ? 1 : 0.9 * (i / n) ** 1.4);
      g.strokeStyle = end ? '#fff' : GLOW;
      g.lineWidth = end ? 7 : 5;
      g.stroke();
      [x, y] = [x2, y2];
    }
    g.globalAlpha = alpha;
    g.beginPath();
    g.arc(cx + x * mm, cy - y * mm, hot ? 13 : 9, 0, 7);
    g.fillStyle = hot ? '#0b0c13' : '#fff';
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = '#fff';
    if (hot) g.stroke();
    g.globalAlpha = 1;
  };
  if (read < 1) trace(48, (i) => {
    const ago = TRAVEL + (1 - i / 48) * PATH;
    return [feed.at(ago, X), feed.at(ago, Y)];
  }, 1 - read);
  if (read > 0 && taken) {
    const long = Math.min(taken.end, 220);
    trace(55, (i) => {
      const j = Math.round(taken.end - (1 - i / 55) * long);
      return [taken.path[j * 2], taken.path[j * 2 + 1]];
    }, read, 5);
  }
  g.restore();

  // --- The hand, as the sensor feels it, over a level one
  g.fillStyle = 'rgba(245,245,247,.05)';
  g.beginPath();
  g.roundRect(24, 462, w - 48, 236, 28);
  g.fill();
  const pitch = feed.at(TRAVEL, PITCH);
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
  place(pitch * 1.6, feed.at(TRAVEL, BACK), pitch * 40);
  g.fillStyle = '#5f6bd8';
  g.fill(gun);
  g.fillStyle = '#c3c9ff';
  g.fill(hand);
  g.fillStyle = '#fff';
  g.fillRect(0.47, 0.2, 0.46, 0.17);
  g.restore();
  g.restore();
  const deg = (pitch * 180) / Math.PI;
  say('Hand', 46, 504, 24, DIM);
  say(`${deg >= 0 ? '+' : '−'}${Math.abs(deg).toFixed(1)}°`, 46, 540, 30, INK, 600);

  // --- The line from the air, running on across the screen
  const steps = 110;
  for (let i = 0; i < steps; i++) {
    const [a, b] = [i / steps, (i + 1) / steps];
    const hot = feed.at(TRAVEL + a * STRIP, HIT);
    g.beginPath();
    g.moveTo(a * w, 762 - feed.wave(TRAVEL + a * STRIP) * 40);
    g.lineTo(b * w, 762 - feed.wave(TRAVEL + b * STRIP) * 40);
    g.globalAlpha = (0.55 + hot * 0.45) * (1 - a ** 3);
    g.strokeStyle = hot > 0.35 ? '#fff' : GLOW;
    g.lineWidth = 5;
    g.stroke();
  }
  g.globalAlpha = 1;

  // --- The numbers
  const cells: [string, string][] = [
    ['Ring', shown ? String(shown.ring) : '–'],
    ['Hold', shown ? shown.hold.toFixed(1) : '–'],
    ['Last 0.2 s', shown ? shown.last.toFixed(1) : '–'],
  ];
  cells.forEach(([k, v], n) => {
    const x = [36, 144, 270][n];
    say(v, x, 868, n ? 40 : 54, INK, 600, 0.62 + read * 0.38);
    say(k, x, 904, 22, DIM);
  });
}
