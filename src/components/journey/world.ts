import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  Euler,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/*
 * A model of the road, built in code: dark blocks with lit windows. All the
 * solid parts end up in one mesh and all the lights in another, so the whole
 * world is a handful of draw calls however many windows it has.
 */

/** Where each stop stands. A longer gap is a flight. */
export const AT = [0, 30, 45, 75, 107, 141, 158];

let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const between = (a: number, b: number) => a + rnd() * (b - a);

const WARM = 0xffc987;
const COOL = 0xaab4ff;
const PALE = 0xfff0d8;

type V3 = [number, number, number];

class Builder {
  solids: BufferGeometry[] = [];
  private lp: number[] = [];
  private lc: number[] = [];
  private li: number[] = [];
  halos: { at: V3; size: number; color: number; power: number }[] = [];
  private x0 = 0;

  at(x: number) {
    this.x0 = x;
    return this;
  }

  add(g: BufferGeometry, color: number, p: V3, r: V3 = [0, 0, 0], s: V3 = [1, 1, 1]) {
    const m = new Matrix4().compose(new Vector3(p[0] + this.x0, p[1], p[2]), new Quaternion().setFromEuler(new Euler(...r)), new Vector3(...s));
    g.applyMatrix4(m);
    g.deleteAttribute('uv');
    const n = g.attributes.position.count;
    const c = new Color(color);
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new BufferAttribute(a, 3));
    this.solids.push(g);
    return this;
  }

  box(w: number, h: number, d: number, p: V3, color = 0x23232e, ry = 0) {
    return this.add(new BoxGeometry(w, h, d), color, [p[0], p[1] + h / 2, p[2]], [0, ry, 0]);
  }

  /** A lit rectangle. `turn` is about the upright axis; 0 faces the reader. */
  light(w: number, h: number, p: V3, color: number, power = 1, turn = 0) {
    const c = new Color(color).multiplyScalar(power);
    const dx = (Math.cos(turn) * w) / 2;
    const dz = (-Math.sin(turn) * w) / 2;
    const i = this.lp.length / 3;
    const [x, y, z] = [p[0] + this.x0, p[1], p[2]];
    this.lp.push(x - dx, y - h / 2, z - dz, x + dx, y - h / 2, z + dz, x + dx, y + h / 2, z + dz, x - dx, y + h / 2, z - dz);
    for (let k = 0; k < 4; k++) this.lc.push(c.r, c.g, c.b);
    this.li.push(i, i + 1, i + 2, i, i + 2, i + 3);
    return this;
  }

  /** A lit circle, turned like `light`. */
  disc(r: number, p: V3, color: number, power = 1, turn = 0) {
    const c = new Color(color).multiplyScalar(power);
    const first = this.lp.length / 3;
    const [x, y, z] = [p[0] + this.x0, p[1], p[2]];
    this.lp.push(x, y, z);
    this.lc.push(c.r, c.g, c.b);
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      this.lp.push(x + Math.cos(a) * r * Math.cos(turn), y + Math.sin(a) * r, z - Math.cos(a) * r * Math.sin(turn));
      this.lc.push(c.r, c.g, c.b);
      this.li.push(first, first + 1 + i, first + 1 + ((i + 1) % 32));
    }
    return this;
  }

  halo(at: V3, size: number, color: number, power = 0.5) {
    this.halos.push({ at: [at[0] + this.x0, at[1], at[2]], size, color, power });
    return this;
  }

  /** A building with windows on the front and both sides. */
  house(w: number, h: number, d: number, x: number, z: number, o: { lit?: number; tone?: number; color?: number; cell?: number; y?: number; warm?: number } = {}) {
    const { lit = 0.4, tone = 0x23232e, cell = 0.42, y = 0, warm = 0.75 } = o;
    this.box(w, h, d, [x, y, z], tone);
    const rows = Math.max(1, Math.floor((h - 0.25) / cell));
    const face = (len: number, put: (a: number, yy: number, c: number, k: number) => void) => {
      const cols = Math.max(1, Math.floor((len - 0.15) / cell));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (rnd() > lit) continue;
          const a = (c - (cols - 1) / 2) * cell;
          put(a, y + 0.32 + r * cell, o.color ?? (rnd() < warm ? WARM : COOL), between(0.35, 1.05));
        }
      }
    };
    const [ww, hh] = [cell * 0.48, cell * 0.56];
    face(w, (a, yy, c, k) => this.light(ww, hh, [x + a, yy, z + d / 2 + 0.012], c, k));
    face(d, (a, yy, c, k) => this.light(ww, hh, [x + w / 2 + 0.012, yy, z + a], c, k * 0.8, Math.PI / 2));
    face(d, (a, yy, c, k) => this.light(ww, hh, [x - w / 2 - 0.012, yy, z + a], c, k * 0.8, -Math.PI / 2));
    return this;
  }

  roof(w: number, h: number, d: number, p: V3, color = 0x2c2430) {
    return this.add(new ConeGeometry(Math.SQRT1_2, 1, 4), color, [p[0], p[1] + h / 2, p[2]], [0, Math.PI / 4, 0], [1, 1, 1]).stretch(w, h, d, p);
  }

  /** Cones are square only before scaling, so the last one is scaled here. */
  private stretch(w: number, h: number, d: number, p: V3) {
    const g = this.solids.at(-1)!;
    const cx = p[0] + this.x0;
    const cy = p[1] + h / 2;
    g.translate(-cx, -cy, -p[2]).scale(w, h, d).translate(cx, cy, p[2]);
    g.computeVertexNormals();
    return this;
  }

  lamp(x: number, z: number) {
    this.add(new CylinderGeometry(0.025, 0.035, 1.3, 6), 0x30303c, [x, 0.65, z]);
    this.add(new SphereGeometry(0.075, 8, 6), 0xffffff, [x, 1.33, z]);
    this.light(0.12, 0.12, [x, 1.33, z + 0.08], PALE, 1.6);
    return this.halo([x, 1.33, z + 0.1], 1.5, WARM, 0.35);
  }

  tree(x: number, z: number, h = 1.2, y = 0) {
    return this.add(new ConeGeometry(h * 0.17, h, 7), 0x1d2a28, [x, y + h / 2, z]);
  }

  /** A straight bar between two points. */
  bar(a: V3, b: V3, t: number, color: number) {
    const u = new Vector3(...a);
    const v = new Vector3(...b);
    const len = u.distanceTo(v);
    const e = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), v.clone().sub(u).normalize()));
    const m = u.add(v).multiplyScalar(0.5);
    return this.add(new BoxGeometry(t, len, t), color, [m.x, m.y, m.z], [e.x, e.y, e.z]);
  }

  done() {
    const solid = mergeGeometries(this.solids)!;
    this.solids.forEach((g) => g.dispose());
    const lights = new BufferGeometry();
    lights.setAttribute('position', new BufferAttribute(new Float32Array(this.lp), 3));
    lights.setAttribute('color', new BufferAttribute(new Float32Array(this.lc), 3));
    lights.setIndex(this.li);
    return { solid, lights, halos: this.halos };
  }
}

function turkey(b: Builder, office: boolean) {
  // Hills with a town climbing them.
  for (const [x, z, r, h] of [[-5, -9, 8, 3.4], [4, -11, 10, 4.6], [11, -8, 6, 2.4]]) {
    b.add(new SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), 0x191a26, [x, -0.05, z], [0, 0, 0], [r, h, r * 0.7]);
  }
  for (let i = 0; i < 30; i++) {
    const x = between(-9, 12);
    const row = Math.floor(rnd() * 4);
    const w = between(0.8, 1.3);
    const h = between(0.7, 1.2);
    const [y, z] = [row * 0.62, -3.4 - row * 1.15];
    b.house(w, h, 0.9, x, z, { lit: 0.6, y, tone: 0x2b2833, cell: 0.36, warm: 0.92 });
    b.roof(w * 1.14, 0.32, 1.05, [x, y + h, z], 0x4a2c2a);
    if (rnd() < 0.5) b.tree(x + 0.85, z + 0.4, between(0.9, 1.7), y);
  }
  if (office) {
    // Glass from floor to ceiling, and everyone still in.
    b.box(5.4, 3.6, 2.2, [0.6, 0, -1.9], 0x2a2b38);
    for (let f = 0; f < 3; f++) {
      for (let i = 0; i < 9; i++) {
        const on = rnd() < 0.82;
        b.light(0.5, 0.86, [-1.72 + i * 0.58, 0.68 + f * 1.13, -0.78], on ? (rnd() < 0.7 ? 0xc3cbff : WARM) : 0x20222e, on ? between(0.35, 0.8) : 1);
        // A desk and a head against the light.
        if (on && rnd() < 0.55) {
          b.add(new SphereGeometry(0.075, 8, 6), 0x08080c, [-1.72 + i * 0.58, 0.72 + f * 1.13, -0.7]);
          b.box(0.24, 0.24, 0.05, [-1.72 + i * 0.58, 0.4 + f * 1.13, -0.7], 0x08080c);
        }
      }
      b.box(5.5, 0.07, 2.3, [0.6, 1.16 + f * 1.13, -1.9], 0x3a3c4d);
    }
    b.halo([0.6, 1.9, -0.6], 8, COOL, 0.26);
  } else {
    b.house(2.6, 2.5, 1.6, 1.2, -1.9, { lit: 0.7, tone: 0x2a2b38, cell: 0.4, warm: 0.4 });
    b.box(1, 0.5, 0.8, [1.2, 2.5, -1.9], 0x30313f);
    b.halo([1.2, 1.4, -1], 5, WARM, 0.22);
  }
  for (const x of [-3.4, -2.6, 4.6, 5.2]) b.tree(x, -1.5, between(1.4, 2.2));
  b.lamp(-1.9, 0.1).lamp(4.2, 0.1);
}

function clockTower(b: Builder, x: number, z: number) {
  b.house(1.05, 3.5, 1.05, x, z, { lit: 0.5, tone: 0x3a3430, cell: 0.38, color: WARM });
  b.box(1.36, 1.3, 1.36, [x, 3.5, z], 0x463d35);
  for (const [dx, dz, t] of [[0, 0.69, 0], [0.69, 0, Math.PI / 2], [-0.69, 0, -Math.PI / 2]]) {
    b.disc(0.52, [x + dx, 4.15, z + dz], PALE, 1.15, t);
    b.halo([x + dx, 4.15, z + dz], 3.2, WARM, 0.4);
  }
  b.add(new BoxGeometry(0.05, 0.36, 0.02), 0x0a0a0c, [x, 4.3, z + 0.72]);
  b.add(new BoxGeometry(0.05, 0.26, 0.02), 0x0a0a0c, [x + 0.1, 4.12, z + 0.72], [0, 0, 1.9]);
  b.roof(1.5, 0.75, 1.5, [x, 4.8, z], 0x2c2a33).box(0.6, 0.3, 0.6, [x, 5.3, z], 0x463d35).roof(0.75, 0.95, 0.75, [x, 5.6, z], 0x2c2a33);
}

function london(b: Builder) {
  clockTower(b, 2.4, -2.6);
  b.house(8.4, 2.1, 1.5, 7.4, -3, { lit: 0.72, tone: 0x37322f, cell: 0.36, color: WARM });
  for (let i = 0; i < 12; i++) b.roof(0.26, 0.85, 0.26, [3.6 + i * 0.7, 2.1, -2.35], 0x463d35);
  for (let i = 0; i < 8; i++) {
    const x = -7.4 + i * 1.15;
    b.house(1.1, between(2, 2.6), 1.6, x, -3.4, { lit: 0.42, tone: 0x2d2527 });
    b.box(0.16, 0.4, 0.3, [x + 0.35, 2.5, -3.4], 0x3a2e2c);
  }
  for (let i = 0; i < 9; i++) b.house(between(1.4, 2.4), between(3, 6), 2, -9 + i * 2.6, -8 - rnd() * 3, { lit: 0.28, tone: 0x191a24 });
  // A bus going past.
  b.box(2.1, 1.25, 0.62, [-1.9, 0.14, -0.7], 0x8f1f24);
  for (let i = 0; i < 6; i++) for (const y of [0.55, 1.08]) b.light(0.27, 0.27, [-2.72 + i * 0.33, y, -0.38], PALE, 0.8);
  for (const x of [-2.6, -1.2]) b.add(new CylinderGeometry(0.17, 0.17, 0.66, 12), 0x0c0c10, [x, 0.17, -0.7], [Math.PI / 2, 0, 0]);
  b.halo([-1.9, 0.8, -0.3], 3, WARM, 0.22);
  // A red box to phone home from.
  b.box(0.4, 0.95, 0.4, [4.3, 0, -0.6], 0x8f1f24).light(0.26, 0.62, [4.3, 0.52, -0.39], PALE, 0.8);
  b.lamp(0.6, 0).lamp(6, 0);
}

function shop(b: Builder) {
  for (let i = 0; i < 6; i++) b.house(2, between(3, 3.6), 1.8, -5 + i * 2.04, -3, { lit: 0.36, tone: i % 2 ? 0x2d2527 : 0x2a2a34, y: 0 });
  // One long lit window, shelves inside.
  b.box(4.3, 1.35, 0.5, [1.1, 0, -1.95], 0x1f2a26);
  for (let i = 0; i < 4; i++) {
    b.light(0.92, 0.92, [-0.4 + i, 0.62, -1.68], 0xffe2b0, 0.95);
    for (let s = 0; s < 3; s++) b.box(0.86, 0.025, 0.05, [-0.4 + i, 0.32 + s * 0.27, -1.65], 0x2a2018);
    for (let k = 0; k < 14; k++) b.box(0.07, between(0.08, 0.17), 0.05, [-0.76 + i + (k % 7) * 0.12, 0.345 + Math.floor(k / 7) * 0.27, -1.64], [0x7a3b2e, 0x3f6b4c, 0xb08a3e, 0x3e4f86][k % 4]);
  }
  for (let i = 0; i < 9; i++) b.add(new BoxGeometry(0.478, 0.04, 0.7), i % 2 ? 0xc9c4ba : 0x2f5a49, [-0.8 + i * 0.478, 1.5, -1.5], [0.42, 0, 0]);
  b.halo([1.1, 0.7, -1.3], 6, WARM, 0.42);
  // Crates outside.
  for (let i = 0; i < 4; i++) {
    b.box(0.5, 0.3, 0.36, [-1.7 + (i % 2) * 0.55, Math.floor(i / 2) * 0.3, -1.3], 0x5a4027);
    if (i > 1) for (let k = 0; k < 6; k++) b.add(new SphereGeometry(0.075, 7, 5), [0xb5502f, 0x7c9a3b, 0xc99a34][i % 3], [-1.87 + (i % 2) * 0.55 + (k % 3) * 0.16, 0.63, -1.4 + Math.floor(k / 3) * 0.17]);
  }
  b.lamp(-2.8, 0).lamp(4.4, 0);
}

function tokyo(b: Builder) {
  // A lattice tower, orange as they are painted to be seen from the air.
  const [x, z, H] = [3, -4.6, 6.9];
  const R = (y: number) => 1.5 * (1 - y / H) ** 1.7 + 0.1;
  const STEPS = 12;
  const paint = 0xb4482a;
  for (let i = 0; i < STEPS; i++) {
    const [y0, y1] = [(i / STEPS) * H, ((i + 1) / STEPS) * H];
    const [r0, r1] = [R(y0), R(y1)];
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    c.forEach(([sx, sz], k) => {
      const [nx, nz] = c[(k + 1) % 4];
      b.bar([x + sx * r0, y0, z + sz * r0], [x + sx * r1, y1, z + sz * r1], 0.085, paint);
      b.bar([x + sx * r1, y1, z + sz * r1], [x + nx * r1, y1, z + nz * r1], 0.045, paint);
      if (i < 9) b.bar([x + sx * r0, y0, z + sz * r0], [x + nx * r1, y1, z + nz * r1], 0.035, paint);
    });
    b.light(0.12, 0.12, [x - r0, y0 + 0.1, z + r0 + 0.06], WARM, 1.5).light(0.12, 0.12, [x + r0, y0 + 0.1, z + r0 + 0.06], WARM, 1.5);
  }
  b.box(1.7, 0.42, 1.7, [x, 2.7, z], 0x3a3a46).light(1.5, 0.2, [x, 2.92, z + 0.87], PALE, 1.3);
  b.box(0.8, 0.28, 0.8, [x, 4.8, z], 0x3a3a46).light(0.7, 0.14, [x, 4.94, z + 0.42], PALE, 1.3);
  b.bar([x, H, z], [x, H + 0.8, z], 0.05, 0xc9c4ba);
  b.halo([x, 3.6, z + 0.9], 9, 0xff8a4a, 0.4);
  // Streets of signs. No words on any of them.
  const NEON = [0xff5d8f, 0x5fd6ff, 0xffd257, 0x828fff, 0x7dffb8, 0xff7a4a];
  for (let i = 0; i < 17; i++) {
    const back = i % 2;
    const bx = -9 + i * 1.32 + between(-0.15, 0.15);
    const h = between(2, 4.2) + back * 2;
    const bz = back ? -6.8 : -2.8;
    if (!back && Math.abs(bx - x) < 1.7) continue;
    b.house(1.15, h, 1.4, bx, bz, { lit: 0.55, tone: 0x20212c, cell: 0.33, warm: 0.45 });
    if (!back) {
      const c = NEON[i % 6];
      const sh = between(0.8, 1.7);
      b.box(0.3, sh + 0.1, 0.07, [bx + 0.42, h - sh - 0.35, bz + 0.76], 0x101018).light(0.22, sh, [bx + 0.42, h - sh / 2 - 0.3, bz + 0.81], c, 1.1);
      b.halo([bx + 0.42, h - sh / 2 - 0.3, bz + 0.9], 2.4, c, 0.34);
      b.light(0.95, 0.42, [bx, 0.36, bz + 0.72], i % 3 ? 0xffe2b0 : c, 0.9);
    }
  }
  // The road goes through a gate.
  const red = 0xa8321f;
  for (const s of [-1, 1]) b.add(new CylinderGeometry(0.11, 0.14, 2.5, 12), red, [-2.9, 1.25, 1.1 + s * 0.95]);
  b.add(new BoxGeometry(0.2, 0.17, 2.6), red, [-2.9, 2.05, 1.1]);
  b.add(new BoxGeometry(0.28, 0.2, 3.3), red, [-2.9, 2.55, 1.1]).add(new BoxGeometry(0.38, 0.1, 3.6), 0x17171d, [-2.9, 2.7, 1.1]);
}

function greenhouse(b: Builder) {
  const frame = 0x8a90b4;
  const [w, h, d, z] = [5.2, 1.9, 2.4, -2.1];
  const x = 1;
  for (let i = 0; i <= 5; i++) {
    const px = x - w / 2 + (i * w) / 5;
    for (const s of [-1, 1]) {
      b.bar([px, 0, z + (s * d) / 2], [px, h, z + (s * d) / 2], 0.045, frame);
      b.bar([px, h, z + (s * d) / 2], [px, h + 0.95, z], 0.045, frame);
    }
  }
  for (const s of [-1, 1]) for (const y of [0.04, h]) b.bar([x - w / 2, y, z + (s * d) / 2], [x + w / 2, y, z + (s * d) / 2], 0.05, frame);
  b.bar([x - w / 2, h + 0.95, z], [x + w / 2, h + 0.95, z], 0.06, frame);
  // Tubes with holes in them, plants in the holes, water in the tubes.
  for (let r = 0; r < 3; r++) {
    const [ty, tz] = [0.42 + r * 0.5, z + 0.72 - r * 0.62];
    b.add(new CylinderGeometry(0.085, 0.085, w - 0.5, 10), 0xd6d8e2, [x, ty, tz], [0, 0, Math.PI / 2]);
    for (let i = 0; i < 13; i++) {
      const px = x - w / 2 + 0.5 + i * 0.35;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + i;
        b.add(new ConeGeometry(0.05, between(0.2, 0.32), 4), [0x4f9a5a, 0x6bb562, 0x3f8450][k % 3], [px + Math.cos(a) * 0.06, ty + 0.19, tz + Math.sin(a) * 0.06], [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6]);
      }
    }
    b.light(w - 0.7, 0.05, [x, ty + 0.46, tz + 0.05], 0xb9a8ff, 2);
    b.halo([x, ty + 0.3, tz + 0.2], 5, 0x9a86ff, 0.34);
  }
  for (let i = 0; i < 9; i++) b.house(between(1.5, 2.3), between(2.4, 5), 1.8, -8 + i * 2.3, -6.4 - rnd() * 2, { lit: 0.4, tone: 0x21222d });
  b.house(3, 3.2, 1.8, -4.4, -3, { lit: 0.6, tone: 0x37322f, cell: 0.42 });
  b.lamp(-2.3, 0).lamp(4.6, 0);
}

function next(b: Builder) {
  // The skyline ahead, and it is getting light.
  for (let i = 0; i < 30; i++) {
    const x = between(-4, 26);
    const zz = between(-16, -8.5);
    b.house(between(1.1, 2), between(2.4, 7.5), 1.7, x, zz, { lit: 0.36, tone: 0x232434 });
  }
  b.roof(2.6, 13, 2.6, [9, 0, -8], 0x353852);
  for (let i = 0; i < 16; i++) b.light(1.9 * (1 - i / 17), 0.06, [9, 0.7 + i * 0.72, -8 + 1.3 * (1 - (0.7 + i * 0.72) / 13) + 0.03], COOL, 0.9);
  b.add(new CylinderGeometry(0.95, 1.25, 7.4, 20), 0x2b2d42, [14, 3.7, -7]).add(new SphereGeometry(0.95, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0x2b2d42, [14, 7.4, -7], [0, 0, 0], [1, 1.7, 1]);
  for (let r = 0; r < 14; r++) for (let k = 0; k < 7; k++) if (rnd() < 0.55) {
    const a = ((k - 3) / 7) * 2.4;
    const rad = 1.27 - r * 0.02;
    b.light(0.17, 0.2, [14 + Math.sin(a) * rad, 0.5 + r * 0.5, -7 + Math.cos(a) * rad], rnd() < 0.5 ? WARM : COOL, 0.8, a);
  }
  b.add(new TorusGeometry(3, 0.055, 6, 48), 0x9aa2d8, [3, 3.3, -5.6]);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    b.bar([3, 3.3, -5.6], [3 + Math.cos(a) * 3, 3.3 + Math.sin(a) * 3, -5.6], 0.018, 0x6a70a0);
    b.light(0.17, 0.12, [3 + Math.cos(a) * 3.1, 3.3 + Math.sin(a) * 3.1, -5.52], COOL, 1.5);
  }
  b.bar([3, 3.3, -5.6], [1.8, 0, -5], 0.09, 0x9aa2d8).bar([3, 3.3, -5.6], [4.2, 0, -5], 0.09, 0x9aa2d8);
  b.halo([26, 2, -17], 46, 0x828fff, 0.55).halo([28, 0.5, -17], 26, 0xffb48a, 0.5);
  b.lamp(-1.6, 0).lamp(1.8, 0).lamp(5.4, 0);
}

export function buildWorld() {
  seed = 7;
  const b = new Builder();
  turkey(b.at(AT[0]), false);
  london(b.at(AT[1]));
  shop(b.at(AT[2]));
  turkey(b.at(AT[3]), true);
  tokyo(b.at(AT[4]));
  greenhouse(b.at(AT[5]));
  next(b.at(AT[6]));
  return b.done();
}

/** The road, with a climb wherever it crosses the sea. */
export function buildRoad() {
  const p: Vector3[] = [new Vector3(-14, 0.5, 1.4)];
  AT.forEach((x, i) => {
    p.push(new Vector3(x - 3.2, 0.62, 1.1), new Vector3(x + 3.4, 0.62, 1.2));
    const gap = (AT[i + 1] ?? x + 14) - x;
    if (gap > 20) p.push(new Vector3(x + gap * 0.36, 5.4, -0.4), new Vector3(x + gap * 0.64, 5.4, -0.4));
  });
  p.push(new Vector3(AT[6] + 9, 1.6, -1), new Vector3(AT[6] + 18, 4.6, -7));
  return new CatmullRomCurve3(p, false, 'centripetal');
}
