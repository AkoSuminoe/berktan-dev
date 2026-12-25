/*
 * What the television shows when nothing is off the shelf: four short loops,
 * drawn in code. The people in them are made up for this set. None of them is
 * from a series, and none should start to look like it.
 */
type G = CanvasRenderingContext2D;
export type Channel = { name: string; paint: (g: G, t: number) => void };

export const CW = 320;
export const CH = 240;

const sky = (g: G, ...stops: string[]) => {
  const s = g.createLinearGradient(0, 0, 0, CH);
  stops.forEach((c, i) => s.addColorStop(i / (stops.length - 1), c));
  g.fillStyle = s;
  g.fillRect(0, 0, CW, CH);
};
const disc = (g: G, x: number, y: number, r: number, c?: string) => {
  if (c) g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};
const limb = (g: G, c: string, w: number, ...p: number[]) => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.stroke();
};
const noise = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5;
  return s - Math.floor(s);
};
const ease = (k: number) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;

type Look = { hair: string; skin: string; top: string; legs: string; style: 'curls' | 'bob' | 'tail' };
const KID: Look = { hair: '#2b1712', skin: '#e9b08d', top: '#1f6fd0', legs: '#22242e', style: 'curls' };
const FRIEND: Look = { hair: '#1f8a8a', skin: '#f3c7a6', top: '#f2b53c', legs: '#4a3a66', style: 'bob' };
const RIVAL: Look = { hair: '#8c93b8', skin: '#eac0a4', top: '#7a2f5e', legs: '#1c1c26', style: 'tail' };

/** A head, 20 units across, looking along `turn` (-1 to 1). */
function head(g: G, l: Look, turn = 0, mood: 'calm' | 'keen' | 'asleep' | 'happy' = 'calm', wind = 0) {
  g.fillStyle = l.hair;
  if (l.style === 'tail') limb(g, l.hair, 6, -turn * 8, -6, -turn * 18 - wind, 0, -turn * 24 - wind * 2, 10 + Math.sin(wind) * 3);
  if (l.style === 'curls') for (let i = 0; i < 11; i++) disc(g, Math.cos(i * 0.571) * 11, -4 + Math.sin(i * 0.571) * 9, 5.4);
  if (l.style === 'bob') {
    g.beginPath();
    g.ellipse(0, -1, 13, 13, 0, 0, 7);
    g.fill();
    g.fillRect(-13, -1, 26, 9);
  }
  if (l.style === 'tail') disc(g, 0, -3, 12.2);
  g.fillStyle = l.skin;
  g.beginPath();
  g.ellipse(turn * 1.5, 1.5, 9.4, 9, 0, 0, 7);
  g.fill();
  // Fringe
  g.fillStyle = l.hair;
  if (l.style === 'curls') for (let i = -2; i < 3; i++) disc(g, turn + i * 4.6, -7 + Math.abs(i) * 0.9, 3.7);
  else {
    g.beginPath();
    g.moveTo(-11, 1);
    for (let i = 0; i <= 5; i++) g.lineTo(-10 + i * 4 + turn, i % 2 ? -1.5 : -5);
    g.lineTo(11, 0);
    g.quadraticCurveTo(9, -14, 0, -14);
    g.quadraticCurveTo(-9, -14, -11, 1);
    g.fill();
  }
  for (const s of [-1, 1]) {
    const x = turn * 4 + s * 4;
    if (mood === 'asleep' || mood === 'happy') {
      g.strokeStyle = '#1a1216';
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(x, mood === 'happy' ? 4 : 2, 2.2, mood === 'happy' ? Math.PI : 0, mood === 'happy' ? 0 : Math.PI);
      g.stroke();
      continue;
    }
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(x, 2.6, 2.3, mood === 'keen' ? 2.2 : 3, 0, 0, 7);
    g.fill();
    g.fillStyle = '#1a1216';
    g.beginPath();
    g.ellipse(x + turn, 2.8, 1.5, mood === 'keen' ? 2 : 2.6, 0, 0, 7);
    g.fill();
    disc(g, x + turn - 0.5, 1.8, 0.65, '#fff');
    if (mood === 'keen') limb(g, '#1a1216', 1.4, x - 2.6, s < 0 ? -1.4 : 0.2, x + 2.6, s < 0 ? 0.2 : -1.4);
  }
  if (mood === 'happy') disc(g, turn * 4, 6.6, 1.5, '#8c3328');
  else limb(g, '#7a3a2c', 1, turn * 4 - 1.3, 7, turn * 4 + 1.3, 7);
}

const at = (g: G, x: number, y: number, s: number, draw: () => void, turn = 0) => {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(s, s);
  draw();
  g.restore();
};

function run(g: G, t: number) {
  sky(g, '#0d1030', '#3a2a6b', '#c65a7c');
  disc(g, 236, 62, 26, '#ffe9c4');
  for (let i = 0; i < 26; i++) disc(g, noise(i) * CW, noise(i + 40) * 90, 0.7 + noise(i + 9), 'rgba(255,255,255,.7)');
  // Two rows of city, the near one faster.
  for (const [k, speed, c, lamp] of [[0, 14, '#2a2256', '#8d7bd0'], [1, 34, '#1a1638', '#ffcf7a']] as const) {
    const off = t * speed;
    for (let i = Math.floor(off / 38) - 1; i < off / 38 + 10; i++) {
      const h = 46 + noise(i + k * 99) * 60 - k * 12;
      const x = i * 38 - off;
      g.fillStyle = c;
      g.fillRect(x, 176 - h + k * 18, 35, h + 60);
      g.fillStyle = lamp;
      for (let w = 0; w < 8; w++) if (noise(i * 9 + w + k) > 0.6) g.fillRect(x + 5 + (w % 3) * 10, 184 - h + k * 18 + Math.floor(w / 3) * 13, 4, 6);
    }
  }
  const pace = 150;
  const far = t * pace;
  const span = 230;
  for (let i = Math.floor(far / span) - 1; i < far / span + 3; i++) {
    const x = i * span - far;
    g.fillStyle = '#0b0a18';
    g.fillRect(x, 186, span - 62, 60);
    g.fillStyle = '#4b3f7e';
    g.fillRect(x, 186, span - 62, 3);
    limb(g, '#0b0a18', 3, x + 118, 186, x + 118, 150);
    limb(g, '#0b0a18', 2, x + 108, 156, x + 128, 156);
  }
  // In the air while the gap goes by underneath.
  const here = (far + 96) % span;
  const air = (here - (span - 84)) / 106;
  const jump = air > 0 && air < 1 ? Math.sin(air * Math.PI) * 46 : here < 22 ? Math.sin(((here + 84) / 106) * Math.PI) * 46 : 0;
  const up = Math.max(0, jump);
  const p = t * 13;
  at(g, 96, 158 - up, 1.45, () => {
    const swing = up > 3 ? 0.9 : Math.sin(p);
    const back = up > 3 ? -0.9 : Math.sin(p + Math.PI);
    const leg = (s: number, c: string) => limb(g, c, 5, 0, 4, s * 8, 11, s * 9 - (up > 3 ? s * 3 : 5 + s * 2), 19 - Math.max(0, -s) * 5);
    const arm = (s: number, c: string) => limb(g, c, 4, 1, -8, s * 7, -2, s * 7 + 6, -5);
    arm(-back, '#164f96');
    leg(back, '#14151c');
    // Scarf
    limb(g, '#e2483d', 4, 0, -12, -12, -13 + Math.sin(p * 0.9) * 2, -24, -10 + Math.sin(p * 0.9 + 1) * 4, -34, -12 + Math.sin(p * 0.9 + 2) * 5);
    limb(g, KID.top, 10, 0, 2, 2, -8);
    leg(swing, KID.legs);
    arm(-swing, KID.top);
    g.translate(4, -21);
    g.scale(0.85, 0.85);
    head(g, KID, 0.9, 'keen');
  }, 0.12 - up * 0.004);
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = 1;
  for (let i = 0; i < 9; i++) {
    const x = CW - ((t * 420 + noise(i) * 700) % 700);
    const y = 60 + noise(i + 5) * 150;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 60, y);
    g.stroke();
  }
}

const burst = (g: G, x: number, y: number, t: number, c: string, inner = 60) => {
  g.fillStyle = c;
  const step = Math.floor(t * 12);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2 + noise(step + i) * 0.1;
    const w = 0.012 + noise(i * 3 + step) * 0.028;
    const r = inner + noise(i + step * 7) * 40;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    g.lineTo(x + Math.cos(a - w) * 330, y + Math.sin(a - w) * 330);
    g.lineTo(x + Math.cos(a + w) * 330, y + Math.sin(a + w) * 330);
    g.fill();
  }
};

function point(g: G, time: number) {
  const t = time % 7;
  if (t < 1.9) {
    // Two stares, one above the other.
    for (const [i, l, c] of [[0, KID, '#123e86'], [1, RIVAL, '#5a1c44']] as const) {
      g.save();
      g.beginPath();
      if (i) g.rect(0, 122, CW, 118);
      else g.rect(0, 0, CW, 118);
      g.clip();
      g.fillStyle = c;
      g.fillRect(0, 0, CW, CH);
      g.fillStyle = 'rgba(255,255,255,.13)';
      for (let k = 0; k < 12; k++) g.fillRect(((k * 61 + t * (i ? -500 : 500)) % 420 + 420) % 420 - 60, i * 122 + k * 10, 80, 2);
      at(g, 160 + (i ? 1 : -1) * (26 - ease(t) * 26), i ? 176 : 54, 7.4 + t * 0.2, () => head(g, l, i ? -0.3 : 0.3, 'keen', 3));
      g.restore();
    }
    g.fillStyle = '#fff';
    g.fillRect(0, 118, CW, 4);
  } else if (t < 3.1) {
    const k = t - 1.9;
    sky(g, '#0b1a44', '#2f6fe0');
    burst(g, 214, 82, t, 'rgba(255,255,255,.6)', 70);
    at(g, 128 - k * 8, 150 - ease(k * 2) * 18, 3, () => {
      limb(g, KID.legs, 6, -3, 14, -12, 24, -22, 20);
      limb(g, KID.legs, 6, 3, 14, 11, 25, 6, 36);
      limb(g, KID.top, 14, 0, 10, 2, -4);
      limb(g, KID.top, 5, -4, -5, -14, 2, -18, -6);
      const hit = ease((k - 0.25) * 5);
      const hx = -6 + hit * 28;
      const hy = -30 + hit * 9;
      limb(g, KID.skin, 4.4, 6, -5, 12 - (1 - hit) * 8, -16, hx, hy);
      disc(g, hx + 3 + hit * 4, hy - 7 + hit * 3, 8, '#d02a2a');
      g.translate(3, -18);
      head(g, KID, 0.8, 'keen');
    }, -0.15);
    if (k > 0.35) {
      const b = (k - 0.35) * 260;
      disc(g, 212 + b, 78 + b * 0.35, 7, '#fff');
    }
    if (k > 0.35 && k < 0.47) {
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.fillRect(0, 0, CW, CH);
    }
  } else if (t < 5) {
    const k = t - 3.1;
    sky(g, '#1a0716', '#6b1c3c', '#e0662f');
    burst(g, 160, 120, t, 'rgba(255,220,160,.35)', 90);
    for (let i = 14; i >= 0; i--) {
      const s = k - i * 0.035;
      if (s < 0) continue;
      g.globalAlpha = 1 - i / 15;
      disc(g, 30 + s * 145, 150 - Math.sin(s * 1.7) * 66, 17 - i, i > 4 ? '#ff6a2a' : i > 1 ? '#ffd45c' : '#fff');
    }
    g.globalAlpha = 1;
  } else {
    const k = t - 5;
    sky(g, '#23304f', '#6c86b8');
    g.fillStyle = '#1d5fc0';
    g.fillRect(0, 176, CW, 64);
    g.fillStyle = '#fff';
    g.fillRect(0, 176, CW, 4);
    // Missed it by the width of a bat, and is fine about it.
    at(g, 210 + ease(k) * 22, 160, 2.6, () => {
      limb(g, RIVAL.top, 15, 0, 22, 0, 2);
      limb(g, RIVAL.top, 5, -6, 2, -20, -2, -28, -10);
      disc(g, -32, -16, 8, '#22242e');
      g.translate(0, -12);
      head(g, RIVAL, -0.7, k > 0.9 ? 'happy' : 'keen', 2 + Math.sin(t * 6));
    }, 0.28 - ease(k) * 0.2);
    disc(g, 60 - k * 90, 120 - k * 26, 6, '#fff');
    if (k > 0.5) {
      g.fillStyle = '#fff';
      g.font = '800 34px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      at(g, 92, 74, 1 + (1 - ease((k - 0.5) * 4)) * 0.7, () => g.fillText('11 : 9', 0, 0), -0.08);
    }
  }
}

function train(g: G, t: number) {
  g.fillStyle = '#2c3145';
  g.fillRect(0, 0, CW, CH);
  for (const x of [16, 118, 220]) {
    g.save();
    g.beginPath();
    g.roundRect(x, 34, 86, 82, 8);
    g.clip();
    sky(g, '#0a0f2c', '#1e2a5e', '#41508f');
    disc(g, 250 - x * 0.1, 56, 9, '#f6ecd0');
    for (const [k, speed, c] of [[0, 26, '#18204a'], [1, 90, '#0c1130']] as const) {
      const off = t * speed;
      for (let i = Math.floor(off / 30) - 1; i < off / 30 + 13; i++) {
        const h = 16 + noise(i + k * 50) * 28;
        g.fillStyle = c;
        g.fillRect(i * 30 - off, 116 - h, 28, h);
        if (noise(i + 7) > 0.4) {
          g.fillStyle = '#ffd487';
          g.fillRect(i * 30 - off + 8, 122 - h, 4, 5);
        }
      }
    }
    // Now and then a lamp by the track.
    const l = 420 - ((t * 330) % 900);
    g.fillStyle = 'rgba(255,214,140,.5)';
    g.fillRect(l, 34, 12, 82);
    g.restore();
    g.strokeStyle = '#4b5270';
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(x, 34, 86, 82, 8);
    g.stroke();
  }
  const rock = Math.sin(t * 5.2) * 0.8;
  g.fillStyle = '#7a2f3c';
  g.beginPath();
  g.roundRect(-10, 146, 340, 60, 8);
  g.fill();
  g.fillStyle = '#93404c';
  g.fillRect(-10, 186, 340, 24);
  g.fillStyle = '#1c2030';
  g.fillRect(0, 210, CW, 30);
  g.strokeStyle = '#8b93b5';
  g.lineWidth = 2;
  for (const x of [62, 160, 258]) {
    const s = Math.sin(t * 2.1 + x) * 3;
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + s, 16);
    g.stroke();
    g.beginPath();
    g.arc(x + s, 22, 6, 0, 7);
    g.stroke();
  }
  const sit = (x: number, l: Look, tilt: number, mood: 'asleep' | 'calm', turn: number) =>
    at(g, x, 172 + rock, 2.1, () => {
      limb(g, l.legs, 6, -4, 12, -5, 15, -6, 27);
      limb(g, l.legs, 6, 4, 12, 5, 15, 5, 27);
      limb(g, l.top, 15, 0, 8, 0, -4);
      limb(g, l.top, 5, -7, -4, -9, 6, -2, 9);
      limb(g, l.top, 5, 7, -4, 9, 6, 2, 9);
      g.translate(0, -17);
      g.rotate(tilt);
      head(g, l, turn, mood);
    });
  sit(126, KID, 0.02, t % 6 > 5.7 ? 'asleep' : 'calm', -0.25);
  sit(170, FRIEND, -0.42 + Math.sin(t * 1.1) * 0.03, 'asleep', -0.2);
  // The cat has the seat by the window.
  at(g, 236, 184 + rock, 1.5, () => {
    g.fillStyle = '#15161d';
    g.beginPath();
    g.ellipse(0, 0, 15, 9 + Math.sin(t * 2) * 0.6, 0, 0, 7);
    g.fill();
    disc(g, -13, -5, 7);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(-13 + s * 6, -7);
      g.lineTo(-13 + s * 5.5, -15);
      g.lineTo(-13 + s, -11);
      g.fill();
    }
    limb(g, '#15161d', 4, 13, 2, 21, -2 + Math.sin(t * 1.7) * 3, 19, -10 + Math.sin(t * 1.7) * 4);
    limb(g, '#ffd45c', 1, -17, -5, -14.5, -5);
    limb(g, '#ffd45c', 1, -11.5, -5, -9, -5);
  });
}

function giant(g: G, time: number) {
  const t = time % 9;
  const rise = ease(t / 2.4);
  const punch = t > 4.6 ? ease((t - 4.6) * 4) - ease((t - 6.4) * 1.4) : 0;
  const boom = t > 4.85 ? t - 4.85 : -1;
  const shake = (t < 2.2 ? 1.6 : 0) + (boom >= 0 && boom < 0.7 ? 5 * (1 - boom / 0.7) : 0);
  sky(g, '#130a24', '#4a1c4d', '#e06a4a');
  g.save();
  g.translate(Math.sin(time * 61) * shake, Math.cos(time * 53) * shake);
  for (let i = 0; i < 9; i++) {
    g.fillStyle = '#2a1436';
    const h = 30 + noise(i + 3) * 44;
    g.fillRect(i * 38 - 8, 200 - h, 32, h + 40);
  }
  // A machine built out of a computer: case, glass, fans, two cables for arms.
  at(g, 112, 262 - rise * 128, 1, () => {
    limb(g, '#4a5078', 20, -24, 60, -28, 100, -30, 150);
    limb(g, '#4a5078', 20, 24, 60, 28, 100, 30, 150);
    limb(g, '#5f6794', 15, -40, -22, -62, 6, -56, 38);
    g.fillStyle = '#737cad';
    g.beginPath();
    g.roundRect(-42, -44, 84, 110, 10);
    g.fill();
    g.fillStyle = '#0c0d14';
    g.beginPath();
    g.roundRect(-34, -34, 56, 90, 6);
    g.fill();
    for (const y of [-14, 14, 42]) {
      g.strokeStyle = '#828fff';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(-6, y, 11, 0, 7);
      g.stroke();
      for (let k = 0; k < 5; k++) {
        const a = time * 9 + (k * Math.PI * 2) / 5;
        limb(g, '#5963b8', 2.4, -6, y, -6 + Math.cos(a) * 8, y + Math.sin(a) * 8);
      }
    }
    const ex = 58 + punch * 74;
    const ey = 14 - punch * 62;
    limb(g, '#5f6794', 15, 40, -22, 60 + punch * 20, -4 - punch * 24, ex, ey);
    disc(g, ex, ey, 14, '#8d96c9');
    g.fillStyle = '#5f6794';
    g.beginPath();
    g.roundRect(-24, -80, 48, 34, 9);
    g.fill();
    const lit = t > 2.3;
    g.fillStyle = lit ? '#cfd5ff' : '#14151d';
    g.fillRect(-17, -68, 34, 7);
    limb(g, '#5f6794', 3, 14, -80, 20, -96);
    disc(g, 20, -98, 3, lit && time % 1 < 0.5 ? '#ff5a3c' : '#5a2a24');
    // The pilot, on the shoulder, because there was no room inside.
    at(g, -36, -58, 0.95, () => {
      limb(g, KID.top, 9, 0, 8, 0, 0);
      limb(g, KID.top, 3.5, 3, 0, 9, -5 - punch * 7, 13, -9 - punch * 9);
      g.translate(0, -10);
      head(g, KID, 0.7, boom > 0.5 ? 'happy' : 'keen');
    });
  });
  // What it is here for.
  if (boom < 0) {
    const k = Math.max(0, t - 2.2) / 2.65;
    const x = 330 - k * 72;
    const y = -26 + k * 92;
    for (let i = 10; i > 0; i--) disc(g, x + i * 9, y - i * 10, 22 - i * 1.8, `rgba(255,${150 - i * 9},60,.35)`);
    disc(g, x, y, 21, '#5b3a34');
    disc(g, x - 6, y + 4, 5, '#3e2622');
    disc(g, x + 7, y - 6, 4, '#3e2622');
  } else if (boom < 1.8) {
    for (let i = 0; i < 22; i++) {
      const a = i * 0.77;
      const d = ease(boom / 1.5) * (50 + noise(i) * 110);
      g.globalAlpha = Math.max(0, 1 - boom / 1.8);
      disc(g, 256 + Math.cos(a) * d, 66 + Math.sin(a) * d + boom * boom * 26, 3 + noise(i + 2) * 7, i % 3 ? '#ffb04a' : '#5b3a34');
    }
    g.globalAlpha = 1;
  }
  g.restore();
  if (boom >= 0 && boom < 0.14) {
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.fillRect(0, 0, CW, CH);
  }
}

export const channels: Channel[] = [
  { name: 'Rooftop Run', paint: run },
  { name: 'Match Point', paint: point },
  { name: 'Last Train', paint: train },
  { name: 'Tower Unit One', paint: giant },
];
