import { Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, Raycaster, RingGeometry, SphereGeometry, Vector3 } from 'three';
import { damp, v3 } from './figure';
import { canvasTexture, cast, find, onLevel, shadow, type Corner, type Kit, type Press } from './parts';
import { knock } from './audio';

const C = v3(-1.45, 0.752, 1.3);
const r = 0.031;
const HX = 1.037 - r;
const HZ = 0.547 - r;
const POCKETS = [-1, 0, 1].flatMap((x) => [-1, 1].map((z) => [x * 1.055, z * (x ? 0.575 : 0.592)]));
const COLOURS = ['#e9e6dc', '#d9a514', '#1c4fb0', '#c22a22', '#5b2a86', '#d8641a', '#1c7a47', '#7a1f27', '#17171a'];
const IVORY = '#e9e6dc';
/** Metres a second at full strength. */
const FAST = 5.2;
/** Cloth: grip while a ball skids, drag once it rolls. */
const SKID = 1.9;
const ROLL = 0.36;

/** v is how the ball moves, w how its underside is turning; equal when rolling. */
type Ball = { n: number; mesh: Mesh; blob: Mesh; x: number; z: number; vx: number; vz: number; wx: number; wz: number; e: number; sunk: number };
type Who = 'you' | 'me';
type Group = 'solids' | 'stripes';
type Turn = 'aim' | 'place' | 'think' | 'roll' | 'over';

const swap = (w: Who): Who => (w === 'you' ? 'me' : 'you');
const groupOf = (n: number): Group => (n < 8 ? 'solids' : 'stripes');
const Y = v3(0, 1, 0);
const axis = v3();
const turnBy = new Quaternion();

/** Eight ball against the computer, with real follow, draw and side. */
export class Pool implements Corner {
  private balls: Ball[];
  private cue: Object3D;
  private lines: Mesh[];
  private ghost: Mesh;
  private from: Vector3 | null = null;
  private dir = { x: 1, z: 0 };
  private power = 0;
  private back = 0;
  private strike = -1;
  private shown = 0;

  private turn: Turn = 'aim';
  private who: Who = 'you';
  private groups: Record<Who, Group | null> = { you: null, me: null };
  private opening = true;
  private first = 0;
  private downed: number[] = [];
  private wait = 0;
  /** Where the tip meets the ball: x right, y up, both -1 to 1. */
  private tip = { x: 0, y: 0 };
  private speed = 0.55;
  private moving = false;

  constructor(private kit: Kit) {
    const geo = new SphereGeometry(r, 26, 18);
    this.balls = Array.from({ length: 16 }, (_, n) => {
      const { g, texture } = canvasTexture(128, 64);
      const colour = COLOURS[n > 8 ? n - 8 : n];
      g.fillStyle = n > 8 ? IVORY : colour;
      g.fillRect(0, 0, 128, 64);
      if (n > 8) {
        g.fillStyle = colour;
        g.fillRect(0, 17, 128, 30);
      }
      for (const x of [32, 96]) {
        g.beginPath();
        if (!n) {
          // Two small dots, so its spin can be seen.
          g.fillStyle = '#c22a22';
          g.arc(x, 32, 3.4, 0, 7);
          g.fill();
          continue;
        }
        g.fillStyle = IVORY;
        g.arc(x, 32, 10, 0, 7);
        g.fill();
        g.fillStyle = '#111';
        g.font = `700 ${n > 9 ? 12 : 14}px sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(String(n), x, 33);
      }
      const mesh = new Mesh(geo, new MeshStandardMaterial({ map: texture, roughness: 0.16 }));
      kit.scene.add(mesh);
      return { n, mesh, blob: shadow(kit.scene, 0.12), x: 0, z: 0, vx: 0, vz: 0, wx: 0, wz: 0, e: 0, sunk: 0 };
    });
    this.cue = find(kit.scene, 'Cue');
    const hint = (opacity: number) => new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthWrite: false });
    this.ghost = new Mesh(new RingGeometry(r * 0.86, r, 28), hint(0.6));
    // To the ball, where that ball goes, where the white goes.
    this.lines = [0.5, 0.75, 0.25].map((o) => new Mesh(new PlaneGeometry(1, 0.006), hint(o)));
    for (const m of [this.ghost, ...this.lines]) {
      m.rotation.order = 'YXZ';
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      kit.scene.add(m);
    }
    this.rack('you');
  }

  private rack(who: Who) {
    // Eight in the middle, one of each group in the back corners.
    const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 6, 13, 14, 7, 15];
    let k = 0;
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i <= row; i++) {
        const b = this.balls[order[k++]];
        b.x = 0.42 + row * r * 1.76;
        b.z = (i - row / 2) * r * 2.03;
      }
    }
    for (const b of this.balls) {
      b.vx = b.vz = b.wx = b.wz = b.e = b.sunk = 0;
      b.mesh.visible = b.blob.visible = true;
      b.mesh.quaternion.setFromAxisAngle(Y, Math.random() * 6);
    }
    this.spotWhite(-0.55, 0);
    this.groups = { you: null, me: null };
    this.opening = true;
    this.strike = -1;
    this.power = 0;
    this.dir = { x: 1, z: 0 };
    this.next(who, 'aim');
  }

  private spotWhite(x: number, z: number) {
    const w = this.balls[0];
    Object.assign(w, { x, z, vx: 0, vz: 0, wx: 0, wz: 0, e: 0, sunk: 0 });
    w.mesh.visible = w.blob.visible = true;
  }

  private left(who: Who) {
    const g = this.groups[who];
    return g ? this.balls.filter((b) => b.n && b.n !== 8 && !b.sunk && groupOf(b.n) === g).length : 7;
  }

  private next(who: Who, turn: Turn, why = '') {
    this.who = who;
    this.turn = who === 'me' ? 'think' : turn;
    this.wait = 1.1;
    if (who === 'me' && turn === 'place') this.free();
    this.tell(why);
  }

  private tell(why = '') {
    const g = this.groups[this.who];
    const n = this.left(this.who);
    const what = !g ? 'open table' : n ? `${g}, ${n} left` : 'on the eight';
    const does = this.turn === 'place' ? 'Click to put the white down.' : '';
    this.kit.say(`${why} ${this.who === 'you' ? 'Your shot' : 'My shot'}: ${what}. ${does}`.trim());
  }

  enter() {
    this.tell();
  }

  leave() {
    this.from = null;
    this.power = 0;
  }

  press(kind: Press, ray: Raycaster) {
    const hit = onLevel(ray, C.y, v3());
    if (!hit) return;
    if (this.turn === 'over') {
      if (kind === 'down') this.rack('you');
      return;
    }
    if (this.strike >= 0) return;
    const white = this.balls[0];
    if (this.turn === 'place') {
      const x = Math.max(-HX, Math.min(HX, hit.x - C.x));
      const z = Math.max(-HZ, Math.min(HZ, hit.z - C.z));
      if (this.clear(x, z)) this.spotWhite(x, z);
      if (kind === 'up' || (kind === 'down' && matchMedia('(hover: hover)').matches)) {
        this.turn = 'aim';
        this.tell();
      }
      return;
    }
    if (this.turn !== 'aim') return;
    if (kind === 'down') this.from = hit;
    else if (kind === 'move' && this.from) {
      const dx = this.from.x - hit.x;
      const dz = this.from.z - hit.z;
      const d = Math.hypot(dx, dz);
      this.power = Math.min(1, d / 0.8);
      if (d > 0.02) this.dir = { x: dx / d, z: dz / d };
    } else if (kind === 'move') {
      // Not pulling yet: the cue points wherever the pointer is.
      const dx = hit.x - C.x - white.x;
      const dz = hit.z - C.z - white.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.08) this.dir = { x: dx / d, z: dz / d };
    } else if (this.from) {
      this.from = null;
      if (this.power > 0.05 && kind === 'up') this.strike = 0;
      else this.power = 0;
    }
  }

  act(id: string, value?: number | string) {
    if (id === 'rack') this.rack('you');
    else if (id === 'speed') this.speed = Number(value) / 100;
    else if (id === 'side') this.tip.x = Number(value) / 100;
    else if (id === 'top') this.tip.y = Number(value) / 100;
    else if (this.turn === 'aim' && this.strike < 0) {
      if (id === 'left' || id === 'right') {
        const a = Math.atan2(this.dir.z, this.dir.x) + (id === 'left' ? -1 : 1) * 0.012;
        this.dir = { x: Math.cos(a), z: Math.sin(a) };
      } else if (id === 'strike') {
        this.power = Math.max(0.08, this.speed);
        this.strike = -0.4;
      }
    }
  }

  private clear(x: number, z: number) {
    return this.balls.every((b) => !b.n || b.sunk || Math.hypot(b.x - x, b.z - z) > r * 2.05);
  }

  private open(ax: number, az: number, bx: number, bz: number, skip: Ball[]) {
    const d = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / d;
    const uz = (bz - az) / d;
    return this.balls.every((b) => {
      if (b.sunk || skip.includes(b)) return true;
      const along = (b.x - ax) * ux + (b.z - az) * uz;
      if (along < 0 || along > d) return true;
      return Math.abs((b.x - ax) * uz - (b.z - az) * ux) > r * 2.02;
    });
  }

  /** What may be hit first, for whoever is shooting. */
  private targets(who: Who) {
    const g = this.groups[who];
    const up = this.balls.filter((b) => b.n && !b.sunk);
    if (!g) return up.filter((b) => b.n !== 8);
    return this.left(who) ? up.filter((b) => b.n !== 8 && groupOf(b.n) === g) : up.filter((b) => b.n === 8);
  }

  /** The straightest open pot from (x, z). */
  private best(x: number, z: number) {
    const white = this.balls[0];
    let best = { score: -9, x: 0, z: 0, far: 1, cut: 0 };
    for (const b of this.targets(this.who)) {
      for (const [px, pz] of POCKETS) {
        const d = Math.hypot(px - b.x, pz - b.z);
        const ux = (px - b.x) / d;
        const uz = (pz - b.z) / d;
        const sx = b.x - ux * r * 2;
        const sz = b.z - uz * r * 2;
        const g = Math.hypot(sx - x, sz - z);
        const cut = ((sx - x) * ux + (sz - z) * uz) / g;
        if (cut < 0.25 || !this.open(x, z, sx, sz, [white, b]) || !this.open(b.x, b.z, px, pz, [white, b])) continue;
        const score = cut * 2 - d * 0.55 - g * 0.3;
        if (score > best.score) best = { score, x: (sx - x) / g, z: (sz - z) / g, far: d + g, cut };
      }
    }
    return best;
  }

  private free() {
    let top = { score: -99, x: -0.55, z: 0 };
    for (let i = 0; i < 90; i++) {
      const x = (Math.random() * 2 - 1) * HX * 0.94;
      const z = (Math.random() * 2 - 1) * HZ * 0.94;
      if (!this.clear(x, z)) continue;
      const { score } = this.best(x, z);
      if (score > top.score) top = { score, x, z };
    }
    this.spotWhite(top.x, top.z);
  }

  private think() {
    const white = this.balls[0];
    let { x, z, far, cut, score } = this.best(white.x, white.z);
    this.power = Math.min(0.85, 0.26 + (far * 0.2) / Math.max(0.35, cut));
    if (score === -9) {
      // Nothing on. Hit something legal and hope.
      const t = this.targets('me').sort((a, b) => Number(this.open(white.x, white.z, b.x, b.z, [white, b])) - Number(this.open(white.x, white.z, a.x, a.z, [white, a])))[0];
      far = Math.hypot(t.x - white.x, t.z - white.z);
      [x, z] = [(t.x - white.x) / far, (t.z - white.z) / far];
      this.power = 0.5;
    }
    if (this.opening) this.power = 1;
    const a = Math.atan2(z, x) + (Math.random() + Math.random() - 1) * 0.021;
    this.dir = { x: Math.cos(a), z: Math.sin(a) };
    this.strike = -0.7;
  }

  /** Everything has stopped: whose turn is it, and why. */
  private judge() {
    const { who, first, downed, groups } = this;
    const g = groups[who];
    const broke = this.opening;
    this.opening = false;
    const mine = downed.filter((n) => n && n !== 8);
    // Counted as it stood before this shot.
    const cleared = g !== null && this.left(who) === 0 && !mine.some((n) => groupOf(n) === g);
    const wrong = first === 0 || (g ? (cleared ? first !== 8 : first === 8 || groupOf(first) !== g) : first === 8 && !broke);
    const white = downed.includes(0);
    const foul = white || wrong;
    if (downed.includes(8)) {
      if (broke) {
        this.rack(who);
        this.tell('Eight on the break, so again.');
        return;
      }
      const won = cleared && !foul;
      this.turn = 'over';
      this.kit.say(`${won ? 'Eight ball down.' : 'The eight went too early.'} ${(who === 'you') === won ? 'You win.' : 'I win.'} Click to rack again.`);
      return;
    }
    if (foul) {
      if (white) this.spotWhite(-0.55, this.clear(-0.55, 0) ? 0 : 0.2);
      const why = white ? 'White down.' : first === 0 ? 'Nothing hit.' : 'Wrong ball first.';
      this.next(swap(who), 'place', `Foul: ${why}`);
      return;
    }
    if (!g && !broke && mine.length) {
      groups[who] = groupOf(mine[0]);
      groups[swap(who)] = groups[who] === 'solids' ? 'stripes' : 'solids';
    }
    const again = mine.some((n) => !groups[who] || groupOf(n) === groups[who]);
    this.next(again ? who : swap(who), 'aim', again ? 'Good pot.' : '');
  }

  private physics(h: number) {
    const live = this.balls.filter((b) => !b.sunk);
    for (const b of live) {
      const v = Math.hypot(b.vx, b.vz);
      const ux = b.vx - b.wx;
      const uz = b.vz - b.wz;
      const slip = Math.hypot(ux, uz);
      if (!v && !slip) continue;
      if (slip > 0.02) {
        // Skidding: the cloth slows the slide and turns the ball.
        const k = Math.min(SKID * h, slip / 3.5) / slip;
        b.vx -= ux * k;
        b.vz -= uz * k;
        b.wx += ux * k * 2.5;
        b.wz += uz * k * 2.5;
      } else {
        const k = v ? Math.max(0, v - ROLL * h) / v : 0;
        b.wx = b.vx *= k;
        b.wz = b.vz *= k;
      }
      b.e *= 1 - 0.5 * h;
      b.x += b.vx * h;
      b.z += b.vz * h;
      if (POCKETS.some(([x, z]) => Math.hypot(b.x - x, b.z - z) < 0.064)) {
        b.sunk = 1e-4;
        this.downed.push(b.n);
        knock(210, 0.16, 0.7);
        continue;
      }
      // No cushion in front of a pocket's mouth.
      const mouthX = Math.abs(b.x) > 0.95 || Math.abs(b.x) < 0.055;
      const mouthZ = Math.abs(b.z) > 0.46;
      if (Math.abs(b.x) > HX && b.vx * b.x > 0 && !mouthZ) {
        const s = Math.sign(b.x);
        b.x = s * HX;
        // Side bites the cushion and throws the ball along it.
        b.vz += -s * b.e * Math.min(1, Math.abs(b.vx)) * 0.9;
        b.vx *= -0.78;
        b.wx *= -0.3;
        b.wz = b.vz;
        b.e *= 0.55;
        knock(140, 0.06, v * 0.25);
      }
      if (Math.abs(b.z) > HZ && b.vz * b.z > 0 && !mouthX) {
        const s = Math.sign(b.z);
        b.z = s * HZ;
        b.vx += s * b.e * Math.min(1, Math.abs(b.vz)) * 0.9;
        b.vz *= -0.78;
        b.wz *= -0.3;
        b.wx = b.vx;
        b.e *= 0.55;
        knock(140, 0.06, v * 0.25);
      }
      if (Math.abs(b.x) > 1.07) (b.x = Math.sign(b.x) * 1.07), (b.vx *= -0.4);
      if (Math.abs(b.z) > 0.6) (b.z = Math.sign(b.z) * 0.6), (b.vz *= -0.4);
    }
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i];
        const b = live[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d >= r * 2 || d === 0) continue;
        const nx = dx / d;
        const nz = dz / d;
        const fix = (r * 2 - d) / 2;
        a.x -= nx * fix;
        a.z -= nz * fix;
        b.x += nx * fix;
        b.z += nz * fix;
        const into = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (into <= 0) continue;
        if (!a.n && !this.first) this.first = b.n;
        // Only the push is shared. Each ball keeps its own turning, which is
        // what makes the white follow or come back.
        const k = into * 0.97;
        a.vx -= k * nx;
        a.vz -= k * nz;
        b.vx += k * nx;
        b.vz += k * nz;
        if (into > 0.04) knock(1500, 0.03, into * 0.4);
      }
    }
  }

  update(dt: number, time: number, active: boolean) {
    const white = this.balls[0];
    if (this.moving) {
      const steps = Math.max(1, Math.ceil(dt * 360));
      for (let i = 0; i < steps; i++) this.physics(dt / steps);
    }
    const was = this.moving;
    this.moving = false;
    for (const b of this.balls) {
      if (b.sunk) {
        b.sunk += dt;
        b.x += b.vx * dt * 0.3;
        b.z += b.vz * dt * 0.3;
        if (b.sunk > 0.3) b.mesh.visible = b.blob.visible = false;
        else this.moving = true;
      } else {
        const v = Math.hypot(b.vx, b.vz);
        const w = Math.hypot(b.wx, b.wz);
        if (v > 0.004 || Math.hypot(b.vx - b.wx, b.vz - b.wz) > 0.03) this.moving = true;
        else b.vx = b.vz = b.wx = b.wz = b.e = 0;
        if (w > 0.002) {
          axis.set(b.wz / w, 0, -b.wx / w);
          b.mesh.quaternion.premultiply(turnBy.setFromAxisAngle(axis, (w * dt) / r));
        }
        if (b.e) b.mesh.quaternion.premultiply(turnBy.setFromAxisAngle(Y, b.e * dt * 9));
      }
      b.mesh.position.set(C.x + b.x, C.y + r - 0.001 - Math.min(0.12, b.sunk * b.sunk * 2.4), C.z + b.z);
      cast(b.blob, axis.copy(b.mesh.position).setY(C.y), C.y + 0.0015, 0.8);
    }
    if (was && !this.moving && this.turn === 'roll') this.judge();
    if (this.turn === 'think' && active && this.strike === -1 && (this.wait -= dt) < 0) this.think();

    // The cue: drawn back with the pull, thrown forward on release.
    const { dir } = this;
    if (this.strike < 0 && this.strike > -1) {
      this.strike = Math.min(0, this.strike + dt);
      this.back = damp(this.back, this.power * 0.3, 9, dt);
      if (this.strike === 0) this.back = this.power * 0.3;
    } else if (this.strike >= 0) {
      this.strike += dt;
      this.back = this.power * 0.3 * Math.max(0, 1 - (this.strike / 0.07) ** 2) - 0.02;
      if (this.strike > 0.07 && this.power) {
        const v = 0.3 + this.power * FAST;
        const tip = this.who === 'you' ? this.tip : { x: 0, y: 0 };
        white.vx = dir.x * v;
        white.vz = dir.z * v;
        white.wx = white.vx * tip.y * 1.25;
        white.wz = white.vz * tip.y * 1.25;
        white.e = tip.x * (0.5 + this.power);
        this.moving = true;
        this.first = 0;
        this.downed = [];
        this.turn = 'roll';
        this.power = 0;
        knock(1100, 0.04, 0.5 + v * 0.1);
      }
      if (this.strike > 0.3) this.strike = -1;
    } else this.back = damp(this.back, this.power * 0.3 + (this.turn === 'think' ? Math.sin(time * 5) * 0.02 : 0), 24, dt);

    const aiming = active && !white.sunk && (this.turn === 'aim' || this.turn === 'think' || this.strike >= 0);
    this.shown = damp(this.shown, aiming ? 1 : 0, 10, dt);
    this.cue.visible = this.shown > 0.02 || !active;
    if (active) {
      const gap = r + 0.02 + this.back + (1 - this.shown) * 0.25;
      const { x: tx, y: ty } = this.who === 'you' ? this.tip : { x: 0, y: 0 };
      axis.set(-dir.x, 0.14, -dir.z).normalize();
      this.cue.quaternion.setFromUnitVectors(Y, axis);
      this.cue.position
        .set(C.x + white.x - dir.z * tx * r * 0.55, C.y + r + 0.004 + ty * r * 0.5, C.z + white.z + dir.x * tx * r * 0.55)
        .addScaledVector(axis, gap);
    } else {
      // Laid across the rail while nobody is playing.
      this.cue.quaternion.setFromUnitVectors(Y, axis.set(0.93, 0.0, 0.36).normalize());
      this.cue.position.set(C.x - 0.75, C.y + 0.05, C.z + 0.18);
    }
    this.guide(active && this.turn === 'aim' && this.strike === -1);
  }

  private stretch(line: Mesh, x: number, z: number, dx: number, dz: number, long: number) {
    line.visible = long > 0.004;
    line.scale.x = Math.max(0.001, long);
    line.rotation.y = Math.atan2(-dz, dx);
    line.position.set(C.x + x + (dx * long) / 2, C.y + 0.003, C.z + z + (dz * long) / 2);
  }

  private guide(on: boolean) {
    const [aim, theirs, ours] = this.lines;
    this.ghost.visible = aim.visible = theirs.visible = ours.visible = on;
    if (!on) return;
    const { dir } = this;
    const white = this.balls[0];
    let reach = 3;
    let met: Ball | null = null;
    for (const b of this.balls) {
      if (!b.n || b.sunk) continue;
      const along = (b.x - white.x) * dir.x + (b.z - white.z) * dir.z;
      const off = Math.abs((b.x - white.x) * dir.z - (b.z - white.z) * dir.x);
      if (along <= 0 || off >= r * 2) continue;
      const d = along - Math.sqrt(4 * r * r - off * off);
      if (d < reach) [reach, met] = [d, b];
    }
    const wall = Math.min(
      dir.x ? (Math.sign(dir.x) * HX - white.x) / dir.x : 9,
      dir.z ? (Math.sign(dir.z) * HZ - white.z) / dir.z : 9
    );
    if (wall < reach) [reach, met] = [wall, null];
    const gx = white.x + dir.x * reach;
    const gz = white.z + dir.z * reach;
    this.ghost.position.set(C.x + gx, C.y + 0.003, C.z + gz);
    this.stretch(aim, white.x + dir.x * r, white.z + dir.z * r, dir.x, dir.z, reach - r * 2);
    theirs.visible = ours.visible = false;
    if (!met) return;
    const nx = (met.x - gx) / (r * 2);
    const nz = (met.z - gz) / (r * 2);
    const full = dir.x * nx + dir.z * nz;
    this.stretch(theirs, met.x + nx * r, met.z + nz * r, nx, nz, 0.26 * full);
    const tx = dir.x - nx * full;
    const tz = dir.z - nz * full;
    const side = Math.hypot(tx, tz);
    if (side > 0.05) this.stretch(ours, gx + (tx / side) * r, gz + (tz / side) * r, tx / side, tz / side, 0.2 * side);
  }
}
