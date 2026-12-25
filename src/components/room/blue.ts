import type { Mesh, Object3D, Vector3 } from 'three';
import { Figure, damp, dampVec, v3 } from './figure';
import { cast, shadow } from './parts';

/** Where he stands with the ball unless told otherwise. */
export const HOME = v3(5.3, 0, 0.75);

const tmp = v3();
const tmp2 = v3();

/** Blue shirt: owns the court, and walks over when somebody wants a rally. */
export class Blue {
  who: Figure;
  yaw = 0;
  private stride = 0;
  private pace = 0;
  private feet = { L: v3(0.1, 0.076, 0), R: v3(-0.1, 0.076, 0) };
  private blob: Mesh;

  constructor(scene: Object3D) {
    this.who = new Figure(scene, 'Blue');
    this.who.root.position.copy(HOME);
    this.blob = shadow(scene, 0.85);
  }

  get at() {
    return this.who.root.position;
  }

  /** Walk there, then turn. True once standing on the spot. */
  walk(to: Vector3, yaw: number, dt: number) {
    tmp.copy(to).sub(this.at).setY(0);
    const d = tmp.length();
    const there = d < 0.03;
    this.pace = damp(this.pace, there ? 0 : Math.min(2.6, 0.5 + d * 3), 9, dt);
    if (!there) {
      this.at.addScaledVector(tmp.normalize(), Math.min(d, this.pace * dt));
      if (d > 0.25) yaw = Math.atan2(tmp.x, tmp.z);
    }
    let turn = (yaw - this.yaw) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    this.yaw += turn * (1 - Math.exp(-9 * dt));
    return there && Math.abs(turn) < 0.4;
  }

  /** Everything below the ribs. `up` lifts him off the ground. */
  stand(dt: number, { height = 0.735, lean = 0.05, up = 0, wide = 0.1, split = 0.05, twist = 0 } = {}) {
    const { who, pace } = this;
    this.stride += pace * dt * 1.15;
    const go = Math.min(1, pace / 1.2);
    who.root.rotation.y = this.yaw;
    who.root.position.y = up;
    who.hips.position.y = damp(who.hips.position.y, height - go * 0.02 + Math.abs(Math.sin(this.stride * Math.PI * 2)) * 0.02 * go, 20, dt);
    who.chest.rotation.set(damp(who.chest.rotation.x, lean + go * 0.1, 12, dt), damp(who.chest.rotation.y, twist, 12, dt), 0);
    who.settle();
    for (const side of ['L', 'R'] as const) {
      const s = side === 'L' ? 1 : -1;
      const u = (this.stride + (side === 'L' ? 0 : 0.5)) % 1;
      const swing = u > 0.5;
      const k = swing ? (u - 0.5) * 2 : u * 2;
      const walkZ = (swing ? -1 + 2 * k : 1 - 2 * k) * 0.19;
      const walkY = swing ? Math.sin(k * Math.PI) * 0.09 : 0;
      tmp2.set(
        s * (wide * (1 - go) + 0.075 * go),
        0.076 + walkY * go,
        s * split * (1 - go) + walkZ * go
      );
      dampVec(this.feet[side], tmp2, 26, dt);
      who.foot(side, this.feet[side], s * 0.15 * (1 - go), (up > 0.01 ? 0.55 : 0) + walkY * go * 2);
    }
    cast(this.blob, tmp.copy(this.at).setY(up), 0.012, 0.75);
  }

  /** Arms loose at the sides, swinging if he is walking. */
  relax(side: 'L' | 'R', dt: number) {
    const s = side === 'L' ? 1 : -1;
    const k = Math.sin((this.stride + (side === 'L' ? 0.25 : 0.75)) * Math.PI * 2) * Math.min(1, this.pace) * 0.2;
    this.who.hand(side, tmp.set(s * 0.235, 0.69 + Math.abs(k) * 0.2, 0.04 + k), tmp2.set(0, -1, 0.15), v3(-s, 0, 0), dt, 14);
    this.who.fingers(side, 0.35);
  }
}
