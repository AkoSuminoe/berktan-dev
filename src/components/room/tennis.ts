import { InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Raycaster, SphereGeometry } from 'three';
import { damp, dampVec, v3 } from './figure';
import { cast, find, shadow, type Corner, type Kit, type Press } from './parts';
import { knock } from './audio';
import type { Blue } from './blue';
import type { Court } from './court';

const TABLE = { x: 3, y: 0.7, z: 1.15, half: 1.1, wide: 0.625, net: 0.853 };
const FAR = v3(3, 0, -0.5);
const NEAR = TABLE.z + TABLE.half + 0.08;
const AWAY = TABLE.z - TABLE.half - 0.05;
const r = 0.024;
/* Gentler than real, so a person with a mouse has time to think. */
const G = 6.4;
/** What a full turn of topspin or sidespin does to the flight. */
const DIP = 2.4;
const CURVE = 1.5;

const LEVELS = {
  easy: { speed: 1.5, slip: 0.12, smash: 0.12, spin: 0.15, pace: 1.12 },
  normal: { speed: 2.5, slip: 0.07, smash: 0.4, spin: 0.4, pace: 1 },
  hard: { speed: 4, slip: 0.03, smash: 0.8, spin: 0.75, pace: 0.88 },
};

type Side = 'me' | 'him';
const other = (s: Side): Side => (s === 'me' ? 'him' : 'me');
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const tmp = v3();
const tmp2 = v3();
const MAT = new Matrix4();
const TRAIL = 14;

/**
 * Table tennis to eleven, two clear. The ball obeys one set of physics for
 * both sides: it can clip the net, sail long, curve and kick off the table.
 */
export class Tennis implements Corner {
  private mine: Object3D;
  private his: Object3D;
  private ball: Mesh;
  private blob: Mesh;
  private trail: InstancedMesh;
  private path = Array.from({ length: TRAIL }, () => v3(0, -9, 0));
  private pos = v3();
  private vel = v3();
  /** top: 1 is full topspin, -1 full backspin. */
  private spin = { top: 0, side: 0 };
  private aim = v3(TABLE.x + 0.25, 0.95, NEAR);
  private bat = v3(TABLE.x + 0.2, 0.9, NEAR);
  private batSpeed = v3();
  private far = v3(TABLE.x - 0.15, 0.92, AWAY);
  private want = v3(TABLE.x - 0.15, 0.92, AWAY);
  private swing = { mine: 0, his: 0 };
  private slam = 0;
  private level = LEVELS.normal;

  private state: 'serve' | 'play' | 'point' | 'done' = 'point';
  private wait = 0.6;
  private score = { me: 0, him: 0 };
  private by: Side = 'him';
  private serving = false;
  private bounces = 0;
  /** It has landed properly and may be hit. */
  private good = false;
  private netted = false;
  private rally = 0;
  private auto = false;
  private ready = false;

  constructor(private kit: Kit, private blue: Blue, private court: Court) {
    this.mine = find(kit.scene, 'PaddleA');
    this.his = find(kit.scene, 'PaddleB');
    this.ball = new Mesh(new SphereGeometry(r, 18, 12), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, emissive: 0x555555 }));
    kit.scene.add(this.ball);
    this.blob = shadow(kit.scene, 0.12);
    this.trail = new InstancedMesh(
      new SphereGeometry(r * 0.9, 10, 8),
      new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, depthWrite: false }),
      TRAIL
    );
    this.trail.frustumCulled = false;
    this.trail.visible = false;
    kit.scene.add(this.trail);
    this.lay();
  }

  private lay() {
    this.mine.position.set(TABLE.x + 0.36, TABLE.y + 0.012, TABLE.z + 0.72);
    this.mine.rotation.set(-Math.PI / 2, 0, 0.5);
    this.his.position.set(TABLE.x - 0.3, TABLE.y + 0.012, TABLE.z - 0.74);
    this.his.rotation.set(-Math.PI / 2, 0, -2.4);
    this.ball.position.set(TABLE.x + 0.16, TABLE.y + r, TABLE.z + 0.6);
    cast(this.blob, this.ball.position, TABLE.y + 0.004);
    this.trail.visible = false;
  }

  enter() {
    this.court.busy = true;
    this.fresh();
  }

  leave() {
    this.court.busy = false;
    this.ready = false;
    this.auto = false;
    this.lay();
  }

  private fresh() {
    this.score = { me: 0, him: 0 };
    this.state = 'point';
    this.wait = 0.7;
    this.tell('First to eleven.');
  }

  private tell(what: string) {
    this.kit.say(`You ${this.score.me}, me ${this.score.him}. ${what}`);
  }

  /** Two serves each, one each once it is ten all. */
  private server(): Side {
    const { me, him } = this.score;
    const played = me + him;
    const turn = played >= 20 ? played : Math.floor(played / 2);
    return turn % 2 ? 'me' : 'him';
  }

  press(kind: Press, ray: Raycaster) {
    if (kind !== 'move' && kind !== 'down') return;
    const { origin, direction } = ray.ray;
    const k = (NEAR - origin.z) / direction.z;
    if (k <= 0) return;
    this.auto = false;
    this.aim.set(
      clamp(origin.x + direction.x * k, TABLE.x - 0.95, TABLE.x + 0.95),
      clamp(origin.y + direction.y * k, 0.76, 1.5),
      NEAR
    );
    if (kind !== 'down') return;
    if (this.state === 'done') this.fresh();
    else if (this.state === 'serve') this.serve('me');
    else if (matchMedia('(hover: hover)').matches) this.slam = 0.22;
  }

  act(id: string, value?: number | string) {
    if (id === 'auto') this.auto = true;
    if (id === 'new') this.fresh();
    if (id === 'level') this.level = LEVELS[value as keyof typeof LEVELS] ?? LEVELS.normal;
  }

  /** Leave now, land at (x, z) in `t` seconds with this spin. */
  private hit(by: Side, x: number, z: number, t: number, top = 0, side = 0) {
    this.by = by;
    this.good = this.netted = this.serving = false;
    this.bounces = 0;
    this.spin = { top, side };
    const { pos } = this;
    this.vel.set(
      (x - pos.x) / t - (side * CURVE * t) / 2,
      (TABLE.y + r - pos.y) / t + ((G + top * DIP) * t) / 2,
      (z - pos.z) / t
    );
    this.rally++;
    knock(900, 0.05, clamp(0.45 / t, 0.4, 1));
  }

  private serve(by: Side) {
    const s = by === 'me' ? -1 : 1;
    const x = by === 'me' ? this.bat.x : this.far.x;
    this.pos.set(clamp(x, TABLE.x - 0.5, TABLE.x + 0.5), 0.95, by === 'me' ? NEAR - 0.06 : AWAY + 0.06);
    const to = TABLE.x + (by === 'me' ? clamp(this.batSpeed.x * 0.15, -0.45, 0.45) : (Math.random() - 0.5) * 0.9);
    this.spin = { top: 0, side: by === 'him' ? (Math.random() - 0.5) * this.level.spin : 0 };
    this.vel.set((to - this.pos.x) / 0.79, -1.6, s * 2.45);
    this.by = by;
    this.serving = true;
    this.good = this.netted = false;
    this.bounces = this.rally = 0;
    this.state = 'play';
    this.swing[by === 'me' ? 'mine' : 'his'] = 1;
    for (const p of this.path) p.copy(this.pos);
    knock(900, 0.05, 0.6);
  }

  private point(to: Side, why: string) {
    this.score[to]++;
    const { me, him } = this.score;
    if (Math.max(me, him) >= 11 && Math.abs(me - him) > 1) {
      this.state = 'done';
      this.tell(me > him ? 'You win. Click for another.' : 'I win this one. Click for another.');
      return;
    }
    this.state = 'point';
    this.wait = 1.15;
    this.tell(why);
  }

  private bounce() {
    const { pos, vel, spin, by } = this;
    pos.y = TABLE.y + r;
    vel.y *= -0.92 * (1 - spin.top * 0.1);
    vel.z *= 1 + spin.top * 0.2;
    vel.x += spin.side * 0.35;
    spin.top *= 0.6;
    spin.side *= 0.5;
    knock(1300, 0.035, 0.45);
    if (this.state !== 'play') return;
    const half: Side = pos.z > TABLE.z ? 'me' : 'him';
    const due = this.serving && this.bounces === 0 ? by : other(by);
    this.bounces++;
    if (this.good) this.point(by, by === 'me' ? 'Twice on my side.' : 'Twice on yours.');
    else if (half !== due) this.point(other(by), this.netted ? 'Net.' : 'Own half.');
    else if (half !== by) this.good = true;
  }

  /** How the ball leaves my bat: from where it met it and how it was moving. */
  private strike(dx: number, dy: number) {
    const { pos, spin, batSpeed } = this;
    const up = batSpeed.y;
    const off = Math.hypot(dx, dy) / 0.17;
    const into = spin.top * (this.level === LEVELS.easy ? 0.1 : 0.28);
    const x = TABLE.x + clamp(-dx * 1.5 + batSpeed.x * 0.16, -0.95, 0.95);
    // Off the middle of the bat it goes long or drops short.
    let z = TABLE.z - 0.62 - Math.sign(dy) * Math.max(0, off - 0.4) * 1.5 - into;
    let t = 0.6;
    let top = 0;
    if (this.auto) {
      const roll = Math.random();
      z = TABLE.z - 0.6 - Math.random() * 0.2;
      if (pos.y > 1.05 && roll < 0.5) t = 0.29;
      else if (roll < 0.4) [t, top] = [0.44, 0.8];
    } else if (this.slam > 0 || up < -2.6) {
      // Hard is also wild: the further from the middle, the wilder.
      t = 0.27;
      z -= 0.12 + (Math.random() - 0.4) * (0.35 + off * 0.8);
      top = 0.2;
      this.kit.say('Smash');
    } else if (up > 1) {
      top = clamp(up / 3.2, 0.3, 1);
      t = 0.54 - top * 0.13;
      z += into * 0.8;
    } else if (up < -0.7) {
      top = -clamp(-up / 2.4, 0.3, 1);
      t = 0.7;
      z += 0.16;
    }
    this.slam = 0;
    this.swing.mine = 1;
    this.hit('me', this.auto ? TABLE.x + (Math.random() - 0.5) * 0.9 : x, z, t, top, this.auto ? 0 : clamp(batSpeed.x * 0.18, -1, 1));
  }

  private reply() {
    const { level, pos, vel } = this;
    this.swing.his = 1;
    const pace = Math.hypot(vel.x, vel.z);
    // Away from where the bat is waiting, as far as he can place it.
    const away = this.bat.x > TABLE.x ? -1 : 1;
    let x = TABLE.x + (Math.random() < level.smash ? away : Math.sign(Math.random() - 0.5)) * (0.12 + Math.random() * 0.4);
    let z = TABLE.z + 0.5 + Math.random() * 0.25;
    let t = 0.62 * level.pace;
    let top = 0;
    const side = (Math.random() - 0.5) * level.spin;
    if (pos.y > 1.08 && Math.random() < level.smash) t = 0.33 * level.pace;
    else if (Math.random() < level.spin) [t, top] = [0.5 * level.pace, 0.4 + Math.random() * 0.5];
    else if (Math.random() < level.spin * 0.4) [t, top] = [0.7, -0.6];
    else if (Math.random() < level.smash * 0.5) [x, t] = [TABLE.x + away * (0.35 + Math.random() * 0.2), 0.46 * level.pace];
    if (Math.random() < level.slip + this.rally * 0.004 + Math.max(0, pace - 3.4) * 0.05 + Math.abs(this.spin.top) * 0.05) {
      if (Math.random() < 0.5) z += 0.75;
      else [x, z, t] = [x, TABLE.z + 0.1, 0.2];
    }
    this.hit('him', x, z, t, top, side);
  }

  private step(h: number) {
    const { pos, vel, spin } = this;
    const z = pos.z;
    vel.y -= (G + spin.top * DIP) * h;
    vel.x += spin.side * CURVE * h;
    pos.addScaledVector(vel, h);
    const across = Math.abs(pos.x - TABLE.x);
    if (across < TABLE.wide + 0.02 && Math.abs(pos.z - TABLE.z) < TABLE.half + 0.02 && vel.y < 0 && pos.y < TABLE.y + r && pos.y > TABLE.y - 0.08) this.bounce();
    // The net: a clip of the tape can still roll over.
    if ((z - TABLE.z) * (pos.z - TABLE.z) <= 0 && across < TABLE.wide + 0.1 && pos.y < TABLE.net + r && pos.y > TABLE.y) {
      this.netted = true;
      const clip = pos.y > TABLE.net - 0.004;
      if (clip) vel.set(vel.x * 0.5, 0.55, vel.z * 0.4);
      else {
        pos.z = TABLE.z + Math.sign(z - TABLE.z || 1) * (r + 0.004);
        vel.set(vel.x * 0.2, 0, vel.z * -0.08);
      }
      knock(260, 0.09, 0.4);
    }
    if (this.state !== 'play') return;
    if (this.good && this.by === 'him' && vel.z > 0 && pos.z > NEAR - 0.02 && pos.z < NEAR + 0.14) {
      const dx = pos.x - this.bat.x;
      const dy = pos.y - this.bat.y;
      if (Math.hypot(dx, dy) < 0.17) this.strike(dx, dy);
    }
    const gone = pos.y < TABLE.y - 0.2 || pos.z > NEAR + 0.8 || pos.z < AWAY - 0.7;
    if (gone) {
      const me = this.by === 'me';
      if (this.good) this.point(this.by, me ? (this.rally > 7 ? `Out of my reach after ${this.rally}.` : 'Past me.') : 'Past you.');
      else this.point(other(this.by), this.netted ? 'Net.' : 'Out.');
    }
  }

  /** When and where he can meet it, once it has landed on his side. */
  private meet() {
    const { pos, vel, spin } = this;
    const g = G + spin.top * DIP;
    const plane = (AWAY - pos.z) / vel.z;
    const fall = (vel.y + Math.sqrt(Math.max(0, vel.y ** 2 + 2 * g * (pos.y - TABLE.y - r)))) / g;
    const short = pos.z + vel.z * fall > AWAY + 0.04;
    const t = Math.max(0, short ? fall * 0.66 : plane);
    this.want.set(
      pos.x + vel.x * t + (spin.side * CURVE * t * t) / 2,
      clamp(pos.y + vel.y * t - (g * t * t) / 2, 0.76, 1.45),
      Math.min(TABLE.z - 0.3, pos.z + vel.z * t)
    );
    return t;
  }

  update(dt: number, time: number, active: boolean) {
    if (!active) return;
    const { blue, pos, vel, level } = this;
    const { who } = blue;
    tmp2.copy(FAR).setX(TABLE.x + clamp(this.far.x - TABLE.x, -0.8, 0.8) * 0.75 + 0.12);
    if (blue.walk(this.ready ? tmp2 : FAR, 0, dt)) this.ready = true;
    this.slam = Math.max(0, this.slam - dt);

    if (this.state === 'play' || (this.state !== 'serve' && pos.y > 0.05)) {
      const steps = Math.max(1, Math.ceil(dt * 240));
      for (let i = 0; i < steps; i++) this.step(dt / steps);
      if (pos.y < r) {
        pos.y = r;
        vel.set(vel.x * 0.7, Math.abs(vel.y) * 0.6, vel.z * 0.7);
      }
    }

    // His half of it.
    this.want.set(TABLE.x - 0.12, 0.92, AWAY);
    if (this.state === 'play' && this.by === 'me') {
      if (this.good) {
        const t = this.meet();
        if (t < dt * 1.2) {
          if (tmp.copy(this.far).sub(this.want).length() < 0.2) this.reply();
        }
      } else if (vel.z < 0) this.want.x = clamp(pos.x + vel.x * 0.5, TABLE.x - 0.7, TABLE.x + 0.7);
    }
    tmp.copy(this.want).sub(this.far);
    const d = tmp.length();
    if (d > 1e-4) this.far.addScaledVector(tmp, Math.min(1, (level.speed * dt) / d, 1 - Math.exp(-14 * dt)));

    if (this.state === 'point') {
      this.wait -= dt;
      if (this.wait < 0 && this.ready) {
        this.state = 'serve';
        this.wait = 0.9;
        if (this.server() === 'me' && !this.auto) this.tell('Your serve. Click.');
      }
    } else if (this.state === 'serve') {
      const mine = this.server() === 'me';
      pos.copy(mine ? this.bat : this.far).add(tmp.set(mine ? 0 : 0.05, 0.09 + Math.sin(time * 3) * 0.006, mine ? -0.05 : 0.08));
      vel.set(0, 0, 0);
      this.wait -= dt;
      if (this.wait < 0 && (!mine || this.auto)) this.serve(mine ? 'me' : 'him');
    } else if (this.state === 'done' && this.auto) this.fresh();

    this.ball.position.copy(pos);
    this.ball.rotation.x += this.spin.top * dt * 30;
    const over = Math.abs(pos.x - TABLE.x) < TABLE.wide && Math.abs(pos.z - TABLE.z) < TABLE.half && pos.y > TABLE.y;
    cast(this.blob, pos, over ? TABLE.y + 0.004 : 0.012);

    // A tail as long as the ball is fast.
    const flying = this.state === 'play';
    this.trail.visible = flying;
    if (flying) {
      this.path.unshift(this.path.pop()!.copy(pos));
      for (let i = 0; i < TRAIL; i++) {
        const s = Math.max(1e-3, 1 - (i + 1) / TRAIL) * 0.85;
        this.trail.setMatrixAt(i, MAT.makeScale(s, s, s).setPosition(this.path[i]));
      }
      this.trail.instanceMatrix.needsUpdate = true;
      (this.trail.material as MeshBasicMaterial).color.setHex(this.spin.top > 0.25 ? 0x828fff : this.spin.top < -0.25 ? 0xffb070 : 0xffffff);
    }

    if (this.auto && this.state === 'play' && this.by === 'him' && vel.z > 0) {
      const t = Math.max(0, (NEAR - pos.z) / vel.z);
      this.aim.set(pos.x + vel.x * t + Math.sin(time * 3) * 0.03, t < 0.3 && this.good ? clamp(pos.y + vel.y * t - (G * t * t) / 2, 0.78, 1.4) : 0.95, NEAR);
    }
    this.batSpeed.copy(this.bat);
    dampVec(this.bat, this.aim, this.auto ? 14 : 34, dt);
    this.batSpeed.sub(this.bat).divideScalar(-Math.max(dt, 0.001));

    const { swing } = this;
    swing.mine = damp(swing.mine, 0, 9, dt);
    swing.his = damp(swing.his, 0, 9, dt);
    const lean = clamp((this.bat.x - TABLE.x) * 1.2, -1, 1);
    const push = Math.sin(swing.mine * Math.PI) * 0.1 + (this.slam > 0 ? 0.08 : 0);
    this.mine.position.set(this.bat.x, this.bat.y, this.bat.z - push);
    this.mine.rotation.set(-0.25 - swing.mine * 0.5 + clamp(this.batSpeed.y * 0.12, -0.5, 0.5), lean * 0.3, -lean * 0.9);

    blue.stand(dt, { height: 0.69, lean: 0.24, wide: 0.15, split: 0.03 });
    const put = this.ready ? this.far : tmp2.set(blue.at.x - 0.2, 0.9, blue.at.z + 0.25);
    this.his.position.set(put.x, put.y, put.z + Math.sin(swing.his * Math.PI) * 0.09);
    this.his.rotation.set(0.25 + swing.his * 0.5, 0, 0.75);
    // His hand sits on the handle, which hangs down and out from the blade.
    this.his.updateMatrixWorld();
    const grip = who.root.worldToLocal(this.his.localToWorld(v3(0, -0.15, 0)));
    const up = who.root.worldToLocal(this.his.localToWorld(v3(0, 0, 0))).sub(grip).normalize();
    who.hand('R', grip.addScaledVector(up, -0.02).add(v3(-0.015, 0, -0.025)), up, v3(0.3, 0, 1), dt, 40);
    who.fingers('R', 1.1);
    who.hand('L', v3(0.25, 0.86, 0.2), v3(-0.3, 0.1, 1), v3(-0.5, -0.8, 0), dt, 12);
    who.fingers('L', 0.4);
    const look = Math.atan2(pos.x - blue.at.x, pos.z - blue.at.z);
    who.head.rotation.set(damp(who.head.rotation.x, 0.12, 8, dt), damp(who.head.rotation.y, clamp(look, -0.5, 0.5), 8, dt), 0);
  }
}
