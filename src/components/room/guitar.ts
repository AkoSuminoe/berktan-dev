import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Object3D, Raycaster, Vector3 } from 'three';
import { Figure, damp, v3 } from './figure';
import { find, type Corner, type Kit, type Press } from './parts';
import { pluck } from './audio';

const BRIDGE = -0.12;
const NUT = 0.44;
const FACE = 0.0335;
const SEG = 28;
const OPEN = [82.41, 110, 146.83, 196, 246.94, 329.63];
const PENTA = [0, 3, 5, 7, 10];
const PLACES = [5, 8, 12, 15, 12, 10];

const fretX = (n: number) => NUT - (NUT - BRIDGE) * (1 - 2 ** (-n / 12));
const spread = (x: number) => 0.0255 - ((x - BRIDGE) / (NUT - BRIDGE)) * 0.0085;
const stringY = (i: number, x: number) => spread(x) * (1 - (i / 5) * 2);

/*
 * Red shirt, Black Cherry guitar. Left alone he improvises over A minor
 * pentatonic (made up as it goes, so it is nobody's song); a pointer on the
 * strings takes the picking hand over until it leaves.
 */
export class Guitar implements Corner {
  private who: Figure;
  private guitar: Object3D;
  private lines: { mesh: Mesh; at: BufferAttribute; swing: number; born: number }[] = [];
  private step = 0;
  private next = 0;
  private place = 5;
  private fret = 5;
  private string = 2;
  private neckX = 0.2;
  private pickX = -0.05;
  private pickY = 0;
  private press4 = [0.8, 0.8, 0.8, 0.8];
  private hold = -10;
  private touch: { x: number; y: number; t: number } | null = null;
  private now = 0;
  private glance = 0;

  constructor({ scene }: Kit) {
    this.who = new Figure(scene, 'Red');
    this.guitar = find(scene, 'Guitar');
    this.who.chest.add(this.guitar);
    this.guitar.position.set(-0.075, 0.075, 0.172);
    this.guitar.rotation.set(0, -0.2, 0.34, 'YZX');
    const metal = new MeshBasicMaterial({ color: 0xc9ccd6, side: DoubleSide });
    for (let i = 0; i < 6; i++) {
      const geo = new BufferGeometry();
      const at = new BufferAttribute(new Float32Array((SEG + 1) * 6), 3);
      const index: number[] = [];
      for (let k = 0; k < SEG; k++) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
      geo.setAttribute('position', at);
      geo.setIndex(index);
      const mesh = new Mesh(geo, metal);
      mesh.frustumCulled = false;
      this.guitar.add(mesh);
      this.lines.push({ mesh, at, swing: 0, born: 0 });
      this.draw(i, 0);
    }
  }

  private draw(i: number, amount: number) {
    const { at } = this.lines[i];
    const half = 0.00085 - i * 0.00008;
    for (let k = 0; k <= SEG; k++) {
      const u = k / SEG;
      const x = BRIDGE + (NUT - BRIDGE) * u;
      const y = stringY(i, x) + Math.sin(u * Math.PI) * amount;
      at.setXYZ(k * 2, x, y - half, FACE);
      at.setXYZ(k * 2 + 1, x, y + half, FACE);
    }
    at.needsUpdate = true;
  }

  private play(i: number, fret: number, strength: number) {
    const line = this.lines[i];
    line.swing = 0.0045 * strength;
    line.born = this.now;
    pluck(OPEN[i] * 2 ** (fret / 12), strength);
  }

  private improvise() {
    const s = this.step++;
    if (s % 16 === 0) this.place = PLACES[Math.floor(Math.random() * PLACES.length)];
    if (s % 32 === 0) this.glance = Math.random() < 0.5 ? 1 : 0;
    // Runs up and down the box, with a held note at the end of most bars.
    const bar = s % 16;
    if (bar > 12 && s % 32 < 16) return;
    const run = bar < 8 ? bar : 15 - bar;
    const i = Math.min(5, Math.max(0, 1 + Math.floor(run / 2) + (s % 32 >= 16 ? 1 : 0)));
    // Semitones above A for this string at this place, snapped to the scale.
    const low = Math.round(12 * Math.log2(OPEN[i] / 110)) + this.place;
    let f = this.place + (run % 2 ? 3 : 0);
    for (let k = 0; k < 3; k++) {
      const degree = (((low + (f - this.place)) % 12) + 12) % 12;
      if (PENTA.includes(degree)) break;
      f--;
    }
    this.fret = Math.max(0, f);
    this.string = i;
    this.play(i, this.fret, 0.8);
    this.press4 = this.press4.map((_, k) => (k === (run % 2 ? 2 : 0) ? 1.25 : 0.8));
  }

  press(kind: Press, ray: Raycaster) {
    if (kind === 'leave') {
      this.touch = null;
      return;
    }
    // The ray in the guitar's own space, met with the plane of the strings.
    const o = this.guitar.worldToLocal(ray.ray.origin.clone());
    const d = this.guitar.worldToLocal(ray.ray.origin.clone().add(ray.ray.direction)).sub(o);
    const k = (FACE - o.z) / d.z;
    const x = o.x + d.x * k;
    const y = o.y + d.y * k;
    if (x < -0.22 || x > NUT || Math.abs(y) > 0.12) {
      this.touch = null;
      return;
    }
    const was = this.touch;
    this.touch = { x, y, t: this.now };
    if (!was) return;
    for (let i = 0; i < 6; i++) {
      const line = stringY(i, x);
      if (was.y < line !== y < line) {
        this.hold = this.now;
        this.string = i;
        this.play(i, this.fret, Math.min(1, 0.45 + Math.abs(y - was.y) * 14));
      }
    }
  }

  act() {
    this.hold = this.now;
    this.place = this.fret = 5;
    [0, 1, 2, 3, 4, 5].forEach((i) =>
      setTimeout(() => {
        this.pickY = stringY(i, -0.05);
        this.hold = this.now;
        this.play(i, [5, 7, 7, 5, 5, 5][i], 0.9);
      }, i * 26)
    );
  }

  update(dt: number, time: number) {
    this.now = time;
    const { who } = this;
    const mine = time - this.hold > 2.2;
    if (mine && time > this.next) {
      this.next = Math.max(this.next + 0.125, time);
      this.improvise();
    }

    const beat = time * Math.PI * 4;
    const nod = Math.sin(beat) * 0.5 + 0.5;
    who.root.position.set(-3.5, 0, -1.5);
    who.root.rotation.y = 0.12;
    who.hips.position.y = 0.664;
    who.hips.rotation.set(-0.05, 0, 0);
    who.chest.rotation.set(0.12 + nod * 0.025, Math.sin(time * 0.9) * 0.05, -0.03 + Math.sin(beat / 2) * 0.02);
    const up = this.glance;
    const headX = damp(who.head.rotation.x, up ? -0.02 + nod * 0.07 : 0.3 + nod * 0.13, 7, dt);
    const headY = damp(who.head.rotation.y, up ? 0.08 : 0.42, 5, dt);
    who.head.rotation.set(headX, headY, damp(who.head.rotation.z, up ? 0.05 : -0.07, 5, dt));
    who.settle();
    who.foot('L', LEFT_FOOT, 0.3);
    who.foot('R', RIGHT_FOOT, -0.25, -Math.max(0, Math.sin(beat)) * 0.16);

    // Fretting hand: thumb behind the neck, fingers over the front.
    this.neckX = damp(this.neckX, Math.min(0.41, fretX(this.fret + 1.4)), 16, dt);
    who.hand('L', this.local(this.neckX, -0.084, 0.056), this.turn(-0.1, 1, -0.05), this.turn(0, 0, -1), dt, 40, ELBOW_L);
    who.fingers('L', this.press4);

    // Picking hand, down on one string and up on the next.
    const over = this.touch && !mine ? this.touch : null;
    const pickX = over ? Math.min(0.02, Math.max(-0.1, over.x)) : -0.055;
    const pickY = over ? over.y : mine ? stringY(this.string, -0.05) + Math.sin(time * Math.PI * 8) * 0.012 : this.pickY;
    this.pickX = damp(this.pickX, pickX, 14, dt);
    this.pickY = damp(this.pickY, Math.max(-0.05, Math.min(0.05, pickY)), over ? 30 : 26, dt);
    who.hand('R', this.local(this.pickX - 0.082, this.pickY + 0.062, 0.078), this.turn(0.78, -0.6, -0.24), this.turn(-0.1, -0.25, -1), dt, 40, ELBOW_R);
    who.fingers('R', [0.5, 0.85, 1, 1.1]);
    who.swing(dt);

    this.lines.forEach((line, i) => {
      if (!line.swing) return;
      const age = time - line.born;
      const left = line.swing * Math.exp(-age * 3.2);
      if (left < 0.00012) line.swing = 0;
      this.draw(i, line.swing ? left * Math.sin(age * (95 + i * 14)) : 0);
    });
  }

  /** A point on the guitar, in the player's space. */
  private local(x: number, y: number, z: number): Vector3 {
    return this.who.root.worldToLocal(this.guitar.localToWorld(v3(x, y, z)));
  }
  private turn(x: number, y: number, z: number): Vector3 {
    return this.local(x, y, z).sub(this.local(0, 0, 0)).normalize();
  }
}

const LEFT_FOOT = v3(0.15, 0.078, 0.3);
const RIGHT_FOOT = v3(-0.13, 0.078, 0.24);
const ELBOW_L = v3(0.75, -0.7, 0.1);
const ELBOW_R = v3(-1, 0.05, -0.5);
