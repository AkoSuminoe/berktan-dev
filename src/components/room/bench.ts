import { CapsuleGeometry, Color, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, PointLight, Raycaster, SphereGeometry, Vector3, type CanvasTexture } from 'three';
import { damp, dampVec, v3 } from './figure';
import { GLOW, canvasTexture, find, onLevel, ownMaterial, type Corner, type Kit, type Press } from './parts';
import { hiss, knock } from './audio';

const TOP = 0.7885;
const HOT = new Color(0xff7a2a);
const BAD = new Color(0xff3b30);
const TIN = new Color(0xc9ccd6);
const DULL = new Color(0x5e5a55);
/** Lift the iron between these two and the joint is good. */
const FROM = 0.56;
const TO = 0.8;

type State = 'empty' | 'cold' | 'good' | 'bridge';
type Pad = { node: Object3D; at: Vector3; mat: MeshStandardMaterial; state: State; heat: number; glow: number; rate: number; bridge: Mesh };

/**
 * Five joints against the clock. Every pad takes heat at its own speed. Lift
 * too soon and the joint is cold; too late and the solder runs to its
 * neighbour. Then the power goes on, and the LED tells the truth.
 */
export class Bench implements Corner {
  private iron: Object3D;
  private rest: Vector3;
  private tip: Vector3;
  private pads: Pad[];
  private led: MeshStandardMaterial;
  private lamp: PointLight;
  private aim: Vector3 | null = null;
  private down = false;
  private job = -1;
  private on = -1;
  private clock = 0;
  private running = false;
  private best = 0;
  private result: 'none' | 'works' | 'flickers' | 'short' = 'none';
  private since = 0;
  private lit = 0;
  private smoke: { mesh: Mesh; age: number }[];
  private puff = 0;
  private gauge: { mesh: Mesh; g: CanvasRenderingContext2D; texture: CanvasTexture };

  constructor(private kit: Kit) {
    const { scene } = kit;
    this.iron = find(scene, 'Iron');
    this.rest = this.iron.position.clone();
    this.tip = this.rest.clone();
    const spots = [1, 2, 3, 4, 5].map((n) => {
      const node = find(scene, `Joint${n}`);
      node.updateWorldMatrix(true, false);
      return { node, at: node.getWorldPosition(v3()).setY(TOP) };
    });
    this.pads = spots.map(({ node, at }, i) => {
      // Where the solder goes when there is too much of it.
      const next = spots[i === 4 ? 3 : i + 1].at;
      const way = next.clone().sub(at);
      const bridge = new Mesh(new CapsuleGeometry(0.006, way.length(), 4, 10), new MeshStandardMaterial({ color: TIN, metalness: 0.9, roughness: 0.3 }));
      bridge.position.copy(at).addScaledVector(way, 0.5);
      bridge.quaternion.setFromUnitVectors(v3(0, 1, 0), way.normalize());
      bridge.visible = false;
      scene.add(bridge);
      return { node, at, mat: ownMaterial(node), state: 'empty', heat: 0, glow: 0, rate: 1, bridge };
    });
    const led = find(scene, 'Led');
    this.led = ownMaterial(led);
    this.led.emissive.copy(GLOW);
    this.led.emissiveIntensity = 0;
    this.lamp = new PointLight(GLOW, 0, 1.2);
    led.updateWorldMatrix(true, false);
    led.getWorldPosition(this.lamp.position).add(v3(0, 0.08, 0));
    scene.add(this.lamp);
    const puff = new SphereGeometry(0.008, 10, 8);
    this.smoke = Array.from({ length: 14 }, () => {
      const mesh = new Mesh(puff, new MeshBasicMaterial({ color: 0xc9c4bd, transparent: true, opacity: 0, depthWrite: false }));
      scene.add(mesh);
      return { mesh, age: 9 };
    });
    const { g, texture } = canvasTexture(128, 128);
    const mesh = new Mesh(new PlaneGeometry(0.115, 0.115), new MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 5;
    mesh.visible = false;
    scene.add(mesh);
    this.gauge = { mesh, g, texture };
    this.wipe();
  }

  private wipe() {
    for (const pad of this.pads) {
      this.clean(pad);
      pad.rate = 0.55 + Math.random() * 0.5;
    }
    this.job = this.on = -1;
    this.clock = 0;
    this.running = false;
    this.result = 'none';
  }

  private clean(pad: Pad) {
    pad.state = 'empty';
    pad.heat = 0;
    pad.bridge.visible = false;
  }

  private tell(why: string) {
    const left = this.pads.filter((p) => p.state === 'empty').length;
    this.kit.say(`${why} ${left ? `${5 - left} of 5 joints.` : ''}`.trim());
  }

  enter() {
    if (this.result === 'none') this.tell('Hold until the needle is in the bright part, then lift.');
  }

  leave() {
    this.aim = null;
    this.down = false;
    this.job = -1;
  }

  press(kind: Press, ray: Raycaster) {
    if (kind === 'leave') {
      this.aim = null;
      this.down = false;
      return;
    }
    if (kind === 'down') {
      this.down = true;
      this.job = -1;
    }
    if (kind === 'up') this.down = false;
    this.aim = onLevel(ray, TOP, this.aim ?? v3());
  }

  act(id: string) {
    if (id === 'again') {
      this.wipe();
      this.tell('New board.');
    } else {
      if (this.result !== 'none') this.wipe();
      this.job = this.pads.findIndex((p) => p.state !== 'good');
    }
  }

  private smokeAt(at: Vector3) {
    const s = this.smoke.reduce((a, b) => (a.age > b.age ? a : b));
    s.age = 0;
    s.mesh.position.copy(at).add(tmp.set((Math.random() - 0.5) * 0.014, 0.02, (Math.random() - 0.5) * 0.008));
  }

  /** The iron has left pad i. What did it leave behind? */
  private lift(i: number) {
    const pad = this.pads[i];
    // Barely touched it.
    if (pad.state === 'bridge' || pad.heat < 0.16) return;
    pad.state = pad.heat < FROM ? 'cold' : 'good';
    knock(pad.state === 'good' ? 1800 : 300, 0.05, 0.4);
    if (this.pads.some((p) => p.state === 'empty')) {
      this.tell(pad.state === 'good' ? 'Good joint.' : 'Cold joint. Heat it again.');
    } else this.power();
  }

  /** Every pad has something on it, so the switch goes on. */
  private power() {
    const bad = (s: State) => this.pads.filter((p) => p.state === s).length;
    const cold = bad('cold');
    const bridges = bad('bridge');
    this.since = 0;
    if (bridges) {
      this.result = 'short';
      hiss(900, 0.7, 1);
      knock(70, 0.3, 1);
      this.kit.say(`Short circuit. ${bridges === 1 ? 'One bridge' : `${bridges} bridges`} to redo.`);
    } else if (cold) {
      this.result = 'flickers';
      this.kit.say(`It flickers. ${cold === 1 ? 'One cold joint' : `${cold} cold joints`} to reheat.`);
    } else {
      this.result = 'works';
      this.running = false;
      this.best = this.best ? Math.min(this.best, this.clock) : this.clock;
      knock(660, 0.5, 0.5);
      this.kit.say(`It lights up. ${this.clock.toFixed(1)} seconds, best ${this.best.toFixed(1)}.`);
    }
  }

  update(dt: number, time: number, active: boolean) {
    let target = this.rest;
    let near = -1;
    if (active && this.job >= 0) {
      near = this.job;
      target = this.pads[near].at;
    } else if (active && this.aim) {
      near = this.pads.findIndex((p) => p.at.distanceTo(this.aim!) < 0.034);
      // The tip is drawn to a pad when it is close, like solder is.
      target = near >= 0 ? this.pads[near].at : this.aim;
    }
    const working = near >= 0 && (this.down || this.job >= 0);
    const up = target === this.rest ? 0 : working ? 0.008 : 0.035;
    dampVec(this.tip, tmp.copy(target).setY(target.y + up), working && this.job < 0 ? 28 : 12, dt);
    this.iron.position.copy(this.tip);
    const out = target === this.rest ? 0 : 1;
    this.iron.rotation.z = damp(this.iron.rotation.z, -0.62 * out, 10, dt);
    this.iron.rotation.x = damp(this.iron.rotation.x, 0.35 * out, 10, dt);

    const touching = working && this.result !== 'works' && this.tip.distanceTo(this.pads[near].at) < 0.02 ? near : -1;
    if (touching !== this.on) {
      const was = this.on;
      this.on = touching;
      if (was >= 0) this.lift(was);
      if (touching >= 0) {
        const pad = this.pads[touching];
        // Going back to one melts it and starts it over.
        if (pad.state !== 'empty') this.clean(pad);
        this.result = 'none';
        this.running = true;
        hiss(5200, 0.5, 0.6);
      }
    }
    if (this.running) this.clock += dt;

    this.pads.forEach((pad, i) => {
      if (i === this.on) {
        pad.heat += pad.rate * dt;
        pad.glow = Math.min(1, pad.heat * 1.4);
        this.puff -= dt;
        if (this.puff < 0) {
          this.puff = 0.1 - Math.min(0.06, pad.heat * 0.05);
          this.smokeAt(pad.at);
        }
        if (this.job === i && pad.heat > (FROM + TO) / 2) this.job = -1;
        if (pad.heat > TO + 0.12 && pad.state !== 'bridge') {
          pad.state = 'bridge';
          pad.bridge.visible = true;
          hiss(2400, 0.4, 0.8);
          this.tell('Too long. It ran to the next pad.');
          if (!this.pads.some((p) => p.state === 'empty')) this.power();
        }
      } else pad.glow = damp(pad.glow, 0, 2.2, dt);
      const full = i === this.on ? Math.min(1.25, Math.max(0, (pad.heat - 0.12) / 0.5)) : pad.state === 'empty' ? 0 : pad.state === 'cold' ? 0.62 : pad.state === 'bridge' ? 1.25 : 1;
      pad.node.visible = full > 0;
      pad.node.scale.set(0.7 + 0.3 * full, Math.max(0.001, full), 0.7 + 0.3 * full);
      if (pad.state === 'cold') pad.node.scale.x *= 1.25;
      pad.mat.color.copy(pad.state === 'cold' ? DULL : TIN);
      pad.mat.roughness = pad.state === 'cold' ? 0.95 : 0.25;
      pad.mat.emissive.copy(HOT);
      pad.mat.emissiveIntensity = pad.glow * 0.7;
      if (pad.bridge.visible) pad.bridge.scale.setScalar(damp(pad.bridge.scale.x, 1, 8, dt));
      else pad.bridge.scale.setScalar(0.3);
    });
    this.meter();

    for (const s of this.smoke) {
      s.age += dt;
      s.mesh.visible = s.age < 1.5;
      if (!s.mesh.visible) continue;
      s.mesh.position.y += dt * 0.11;
      s.mesh.position.x += Math.sin(time * 3 + s.age * 5) * dt * 0.015;
      s.mesh.scale.setScalar(1 + s.age * 2.2);
      (s.mesh.material as MeshBasicMaterial).opacity = 0.2 * Math.sin(Math.min(1, s.age / 1.5) * Math.PI);
    }

    this.since += dt;
    let want = 0;
    if (this.result === 'works') want = 1;
    if (this.result === 'flickers') want = Math.sin(time * 31) + Math.sin(time * 13.7) > 0.7 ? 0.7 : 0.03;
    if (this.result === 'short') {
      want = this.since < 0.12 ? 2.6 : 0;
      if (this.since < 0.8 && Math.random() < dt * 22) this.smokeAt(this.lamp.position);
    }
    this.lit = damp(this.lit, want, this.result === 'works' ? 8 : 40, dt);
    const tone = this.result === 'short' ? BAD : GLOW;
    this.led.emissive.copy(tone);
    this.lamp.color.copy(tone);
    this.led.emissiveIntensity = this.lit * 2.6;
    this.lamp.intensity = this.lit * 0.22;
  }

  /** A dial round the pad being heated: the bright arc is where to let go. */
  private meter() {
    const { mesh, g, texture } = this.gauge;
    const pad = this.pads[this.on];
    mesh.visible = Boolean(pad);
    if (!pad) return;
    mesh.position.copy(pad.at).setY(TOP + 0.004);
    const a = (v: number) => -Math.PI * 1.25 + Math.min(1, v) * Math.PI * 1.5;
    const arc = (from: number, to: number, style: string, width: number) => {
      g.strokeStyle = style;
      g.lineWidth = width;
      g.beginPath();
      g.arc(64, 64, 52, a(from), a(to));
      g.stroke();
    };
    g.clearRect(0, 0, 128, 128);
    g.lineCap = 'butt';
    arc(0, 1, 'rgba(10,10,14,.75)', 14);
    arc(0, FROM, 'rgba(255,255,255,.22)', 6);
    arc(FROM, TO, '#828fff', 9);
    arc(TO, 1, '#ff5a3c', 6);
    const n = a(pad.heat);
    g.strokeStyle = '#fff';
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(64 + Math.cos(n) * 40, 64 + Math.sin(n) * 40);
    g.lineTo(64 + Math.cos(n) * 61, 64 + Math.sin(n) * 61);
    g.stroke();
    texture.needsUpdate = true;
  }
}

const tmp = v3();
