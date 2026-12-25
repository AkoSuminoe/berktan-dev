import { BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Raycaster, SphereGeometry, Vector3 } from 'three';
import { damp, dampVec, v3 } from './figure';
import { cast, find, meshOf, ownMaterial, shadow, type Corner, type Kit, type Press } from './parts';
import { hiss, knock } from './audio';
import { HOME, type Blue } from './blue';

const G = 9.2;
const R = 0.115;
const HOOP = v3(5.4, 2.2, -2.1);
const RIM = 0.2;
const DOWN = v3(0, -1, 0);
const tmp = v3();
const tmp2 = v3();

/** Where a shot can be taken from. Further out needs a longer pull. */
const SPOTS: Record<string, Vector3> = {
  line: HOME,
  left: v3(4.42, 0, -0.55),
  right: v3(6.3, 0, -0.6),
  deep: v3(5.35, 0, 1.7),
};

type Phase = 'dribble' | 'aim' | 'shoot' | 'fly' | 'back' | 'rest';

export class Court implements Corner {
  private ball: Object3D;
  private pos = v3(5, R, 0.95);
  private vel = v3();
  private phase: Phase = 'dribble';
  private clock = 0;
  private beat = 0;
  private turn = v3();
  private from = v3();
  private pull = { x: 0, y: 0 };
  private start: { x: number; y: number } | null = null;
  private shot = { power: 0.5, side: 0 };
  private bounces = 0;
  private made = 0;
  private tried = 0;
  private counted = false;
  private touched = false;
  private streak = 0;
  private best = 0;
  private spot = HOME;
  /** Launch angle in radians, set by the Arc control. */
  private arc = 1;
  private skin: MeshStandardMaterial;
  private net: { at: BufferAttribute; rest: Float32Array; force: number };
  private dots: InstancedMesh;
  private blob: Mesh;
  busy = false;

  constructor(private kit: Kit, private blue: Blue) {
    const { scene } = kit;
    this.ball = find(scene, 'Basketball');
    this.skin = ownMaterial(this.ball);
    this.blob = shadow(scene, 0.42);
    // The net's vertices, taken out of their packed form so they can be moved.
    const mesh = meshOf(find(scene, 'Net'));
    mesh.updateMatrix();
    const geo = mesh.geometry.clone();
    const src = geo.getAttribute('position');
    const rest = new Float32Array(src.count * 3);
    for (let i = 0; i < src.count; i++) {
      tmp.fromBufferAttribute(src, i).applyMatrix4(mesh.matrix).toArray(rest, i * 3);
    }
    const at = new BufferAttribute(rest.slice(), 3);
    geo.setAttribute('position', at);
    mesh.geometry = geo;
    mesh.position.set(0, 0, 0);
    mesh.scale.setScalar(1);
    mesh.rotation.set(0, 0, 0);
    mesh.frustumCulled = false;
    this.net = { at, rest, force: 0 };
    this.dots = new InstancedMesh(
      new SphereGeometry(0.022, 10, 8),
      new MeshBasicMaterial({ color: 0x9aa4ff, transparent: true, opacity: 0.9, depthTest: false }),
      14
    );
    this.dots.visible = false;
    this.dots.frustumCulled = false;
    scene.add(this.dots);
  }

  enter() {
    if (this.tried) this.score();
  }

  leave() {
    this.start = null;
    if (this.phase === 'aim') this.phase = 'dribble';
  }

  press(kind: Press, _ray: Raycaster, x: number, y: number) {
    if (kind === 'down' && (this.phase === 'dribble' || this.phase === 'back')) {
      this.start = { x, y };
      this.pull = { x: 0, y: 0 };
      this.phase = 'aim';
      this.clock = 0;
    } else if (this.start && kind === 'move') {
      this.pull = { x: x - this.start.x, y: y - this.start.y };
    } else if (this.start && (kind === 'up' || kind === 'leave')) {
      this.start = null;
      const power = this.power() + this.sway().power;
      // A tap is not a throw.
      if (power < 0.08) this.phase = 'dribble';
      else this.throwIt(power, this.pull.x + this.sway().side);
    }
  }

  act(id: string, value?: number | string) {
    if (id === 'arc') this.arc = (Number(value) * Math.PI) / 180;
    if (id === 'spot') this.spot = SPOTS[String(value)] ?? HOME;
    if (id !== 'shoot' || (this.phase !== 'dribble' && this.phase !== 'back')) return;
    const off = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    const from = this.blue.who.root.localToWorld(tmp2.set(-0.03, 1.6, 0.22));
    this.throwIt((this.ideal(from) - SLOW) / SPAN + off() * 0.045, off() * 0.05);
  }

  private score(first = '') {
    const run = this.streak > 1 ? ` ${this.streak} in a row.` : '';
    const best = this.best > 1 ? ` Best run ${this.best}.` : '';
    this.kit.say(`${first}${this.made} of ${this.tried}.${run}${best}`);
  }

  private power() {
    return Math.min(1, Math.max(0, -this.pull.y) / 0.9);
  }

  private throwIt(power: number, side: number) {
    this.shot = { power, side };
    this.phase = 'shoot';
    this.clock = 0;
  }

  /** The speed that drops it through the middle from here. */
  private ideal(from: Vector3) {
    const d = Math.hypot(HOOP.x - from.x, HOOP.z - from.z);
    const drop = d * Math.tan(this.arc) - (HOOP.y - from.y);
    return Math.sqrt((G * d * d) / (2 * Math.cos(this.arc) ** 2 * Math.max(0.2, drop)));
  }

  /** The longer it is held, the less steady the hands. */
  private sway() {
    const held = Math.min(1, Math.max(0, this.clock - 1.1) / 2.5);
    return { power: Math.sin(this.clock * 5.3) * 0.05 * held, side: Math.sin(this.clock * 3.7) * 0.12 * held };
  }

  private launch(from: Vector3, power: number, side: number, out: Vector3) {
    const dx = HOOP.x - from.x;
    const dz = HOOP.z - from.z;
    const a = this.arc;
    const need = this.ideal(from);
    let v = SLOW + power * SPAN;
    // Nearly right is helped a little. Wrong stays wrong.
    if (Math.abs(v - need) < need * 0.035) v += (need - v) * 0.5;
    const yaw = Math.atan2(dx, dz) + side * 0.4;
    return out.set(Math.sin(yaw) * Math.cos(a) * v, Math.sin(a) * v, Math.cos(yaw) * Math.cos(a) * v);
  }

  private physics(dt: number) {
    const steps = Math.max(1, Math.ceil(dt * 240));
    const h = dt / steps;
    const { pos, vel } = this;
    for (let s = 0; s < steps; s++) {
      const before = pos.y;
      vel.y -= G * h;
      pos.addScaledVector(vel, h);
      const dx = pos.x - HOOP.x;
      const dz = pos.z - HOOP.z;
      const flat = Math.hypot(dx, dz);
      if (flat > 1e-4) {
        tmp.set(pos.x - (HOOP.x + (dx / flat) * RIM), pos.y - HOOP.y, pos.z - (HOOP.z + (dz / flat) * RIM));
        const d = tmp.length();
        if (d < R + 0.013) {
          tmp.divideScalar(d);
          const into = vel.dot(tmp);
          pos.addScaledVector(tmp, R + 0.013 - d);
          if (into < 0) {
            vel.addScaledVector(tmp, -1.55 * into);
            this.touched = true;
            knock(320, 0.16, -into * 0.2);
          }
        }
      }
      if (!this.counted && before >= HOOP.y && pos.y < HOOP.y && flat < RIM - 0.03) {
        this.counted = true;
        this.made++;
        this.streak++;
        this.best = Math.max(this.best, this.streak);
        this.score(this.touched ? 'In. ' : 'Clean. ');
        this.net.force = 1;
        vel.x *= 0.3;
        vel.z *= 0.3;
        vel.y *= 0.62;
        hiss(2600, 0.32);
      }
      if (pos.z - R < -2.31 && pos.z > -2.42 && Math.abs(dx) < 0.66 && pos.y > 2.05 && pos.y < 2.95 && vel.z < 0) {
        pos.z = -2.31 + R;
        this.touched = true;
        vel.z *= -0.6;
        knock(170, 0.14, 0.7);
      }
      if (pos.z < -2.8 && vel.z < 0) vel.z *= -0.35;
      if (pos.y < R && vel.y < 0) {
        pos.y = R;
        this.bounces++;
        knock(85, 0.12, -vel.y * 0.15);
        vel.y *= -0.68;
        vel.x *= 0.8;
        vel.z *= 0.8;
      }
    }
    this.ball.rotation.x += vel.z * dt * 4;
    this.ball.rotation.z -= vel.x * dt * 4;
  }

  update(dt: number, time: number, active: boolean) {
    const { blue, pos } = this;
    const { who } = blue;
    this.clock += dt;

    if (this.busy) {
      // He is at the table. The ball waits where it was put down.
      this.phase = 'rest';
      dampVec(pos, tmp.set(5.0, R, 0.95), 5, dt);
    } else {
      if (this.phase === 'rest') this.phase = 'dribble';
      const face = Math.atan2(HOOP.x - this.spot.x, HOOP.z - this.spot.z);
      const there = blue.walk(this.phase === 'aim' || this.phase === 'shoot' ? tmp2.copy(blue.at).setY(0) : this.spot, active || this.phase === 'shoot' || this.phase === 'fly' ? face : -0.45, dt);
      this.play(dt, there, active);
    }

    // Three in a row and the ball starts to glow.
    const hot = Math.min(1, Math.max(0, this.streak - 2) / 3);
    this.skin.emissive.setRGB(0.9, 0.22, 0.04);
    this.skin.emissiveIntensity = damp(this.skin.emissiveIntensity, hot * (0.7 + Math.sin(time * 9) * 0.15), 4, dt);
    this.ball.position.copy(pos);
    cast(this.blob, tmp.copy(pos).setY(pos.y - R));

    const { net } = this;
    if (net.force > 0) {
      net.force = Math.max(0, net.force - dt * 0.9);
      const f = net.force ** 2;
      for (let i = 0; i < net.at.count; i++) {
        const x = net.rest[i * 3];
        const y = net.rest[i * 3 + 1];
        const z = net.rest[i * 3 + 2];
        const deep = -y / 0.32;
        const wave = 1 + Math.sin(time * 26 + y * 22) * 0.42 * f * deep;
        net.at.setXYZ(i, x * wave, y * (1 + Math.sin(time * 21) * 0.24 * f), z * wave);
      }
      net.at.needsUpdate = true;
    }
    who.swing(dt);
  }

  private play(dt: number, there: boolean, active: boolean) {
    const { blue, pos, turn } = this;
    const { who } = blue;
    const c = this.clock;
    let held = false;
    this.dots.visible = false;

    if (this.phase === 'dribble') {
      const was = this.beat;
      this.beat = (this.beat + dt / 0.6) % 1;
      if (was < 0.5 && this.beat >= 0.5) knock(80, 0.1, 0.5);
      const u = Math.abs(2 * this.beat - 1);
      const drop = 0.6 * (1 - (1 - u) ** 2) + 0.4 * u;
      blue.stand(dt, { height: 0.69 - (1 - u) * 0.012, lean: 0.17, wide: 0.13, split: 0.09, twist: 0.12 });
      turn.set(-0.31, R + (0.63 - R) * drop, 0.17);
      dampVec(pos, who.root.localToWorld(turn), there ? 60 : 16, dt);
      who.hand('R', v3(-0.3, Math.max(0.76, R * 2 + 0.03 + (0.63 - R) * drop), 0.08), v3(0.05, -0.25, 1), DOWN, dt, 30);
      who.fingers('R', 0.15 + (1 - u) * 0.15);
      who.hand('L', v3(0.27, 0.86, 0.17), v3(-0.3, 0.1, 1), v3(-0.5, -0.8, 0), dt, 12);
      who.fingers('L', 0.4);
      who.head.rotation.set(damp(who.head.rotation.x, active ? -0.12 : 0.12, 6, dt), damp(who.head.rotation.y, active ? 0 : -0.1, 6, dt), 0);
    } else if (this.phase === 'aim' || this.phase === 'shoot') {
      const sway = this.sway();
      const p = this.phase === 'aim' ? this.power() + sway.power : this.shot.power;
      const side = this.phase === 'aim' ? this.pull.x + sway.side : this.shot.side;
      const go = this.phase === 'shoot' ? c : 0;
      // Dip, drive up, let go at the top, come down.
      const dip = this.phase === 'aim' ? Math.min(1, Math.max(0, p)) : Math.max(0, 1 - go / 0.2);
      const rise = Math.min(1, Math.max(0, (go - 0.08) / 0.26));
      const eased = rise * rise * (3 - 2 * rise);
      const air = Math.max(0, Math.sin(Math.min(1, Math.max(0, (go - 0.22) / 0.5)) * Math.PI)) * 0.17;
      blue.stand(dt, { height: 0.73 - dip * 0.12, lean: 0.12 - eased * 0.14, up: air, split: 0.04 });
      turn.set(-0.03, 0.98 + eased * 0.62 - dip * 0.06, 0.27 - eased * 0.05);
      dampVec(pos, who.root.localToWorld(turn), 34, dt);
      held = true;
      who.head.rotation.set(damp(who.head.rotation.x, -0.24, 10, dt), 0, 0);
      if (this.phase === 'aim' && p > 0.08) {
        this.launch(who.root.localToWorld(tmp2.set(-0.03, 1.6, 0.22)), p, side, this.vel);
        for (let i = 0; i < 14; i++) {
          const t = (i + 1) * 0.042;
          MAT.makeScale(1 - i * 0.045, 1 - i * 0.045, 1 - i * 0.045).setPosition(
            tmp2.x + this.vel.x * t,
            tmp2.y + this.vel.y * t - (G * t * t) / 2,
            tmp2.z + this.vel.z * t
          );
          this.dots.setMatrixAt(i, MAT);
        }
        this.dots.instanceMatrix.needsUpdate = true;
        this.dots.visible = true;
      }
      if (this.phase === 'shoot' && c > 0.38) {
        this.launch(pos, p, side, this.vel);
        this.phase = 'fly';
        this.clock = 0;
        this.bounces = 0;
        this.counted = this.touched = false;
        this.tried++;
      }
    } else if (this.phase === 'fly') {
      this.physics(dt);
      const air = Math.max(0, Math.sin(Math.min(1, (c + 0.16) / 0.5) * Math.PI)) * 0.17;
      blue.stand(dt, { height: c < 0.55 ? 0.735 : 0.71, up: air, split: 0.04 });
      who.head.rotation.set(damp(who.head.rotation.x, c < 1 ? -0.28 : 0.05, 8, dt), 0, 0);
      if (c < 0.75) {
        // The follow-through: wrist over, held until it lands.
        who.hand('R', v3(-0.08, 1.52, 0.2), v3(0, -0.35, 1), DOWN, dt, 22, LIFT);
        who.fingers('R', 0.5);
        who.hand('L', v3(0.13, 1.42, 0.2), v3(0, 1, 0.2), v3(-1, 0, 0), dt, 16, LIFT_L);
      } else if (this.counted && c < 1.9) {
        who.hand('R', v3(-0.2, 1.46 + Math.sin(c * 16) * 0.03, 0.05), v3(0, 1, 0), v3(0, 0, 1), dt, 12, LIFT);
        who.fingers('R', 1.5);
        blue.relax('L', dt);
      } else {
        blue.relax('R', dt);
        blue.relax('L', dt);
      }
      if (this.bounces >= 3 || c > 3.4) {
        if (!this.counted) {
          this.streak = 0;
          this.score(this.touched ? 'Off the rim. ' : 'Air ball. ');
        }
        this.phase = 'back';
        this.clock = 0;
        this.from.copy(pos);
      }
    } else if (this.phase === 'back') {
      // One bounce pass back to his hands.
      const k = Math.min(1, c / 0.75);
      const to = who.root.localToWorld(turn.set(-0.05, 0.95, 0.26));
      pos.lerpVectors(this.from, to, k);
      const legs = k < 0.6 ? k / 0.6 : (k - 0.6) / 0.4;
      const base = k < 0.6 ? this.from.y * (1 - legs) + R * legs : R * (1 - legs) + to.y * legs;
      pos.y = base + Math.sin(legs * Math.PI) * (k < 0.6 ? 0.7 : 0.25);
      blue.stand(dt, { height: 0.71, lean: 0.12, split: 0.06 });
      who.head.rotation.set(damp(who.head.rotation.x, 0.08, 8, dt), 0, 0);
      who.hand('R', v3(-0.14, 0.92, 0.2), v3(0.1, 0.3, 1), v3(1, 0, 0), dt, 12);
      who.hand('L', v3(0.1, 0.92, 0.2), v3(-0.1, 0.3, 1), v3(-1, 0, 0), dt, 12);
      if (k === 1) {
        this.phase = 'dribble';
        this.beat = 0;
      }
    }

    if (held) {
      const b = who.root.worldToLocal(tmp.copy(pos));
      const high = Math.min(1, Math.max(0, (b.y - 1) / 0.5));
      who.hand('R', v3(b.x - 0.045, b.y - 0.1, b.z - 0.115), v3(0, 1, 0.25), v3(0.15, 0.3 * high, 1), dt, 60, LIFT);
      who.hand('L', v3(b.x + 0.13, b.y - 0.06, b.z - 0.03), v3(0, 1, 0.3), v3(-1, 0, 0.2), dt, 60, LIFT_L);
      who.fingers('R', 0.25);
      who.fingers('L', 0.25);
    }
  }
}

/** A pull of nothing and a pull of everything, in metres a second. */
const SLOW = 3.4;
const SPAN = 4;
const MAT = new Matrix4();
const LIFT = v3(-0.8, -0.3, 0.6);
const LIFT_L = v3(0.8, -0.3, 0.6);
