import { MathUtils, Matrix4, Object3D, Quaternion, Vector3 } from 'three';

export type Side = 'L' | 'R';
export const v3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const damp = MathUtils.damp;

/** Move a vector towards another, frame-rate independent. */
export function dampVec(a: Vector3, b: Vector3, lambda: number, dt: number) {
  return a.lerp(b, 1 - Math.exp(-lambda * dt));
}

const THIGH = 0.335;
const SHIN = 0.32;
const UPPER = 0.25;
const FORE = 0.225;

const inv = new Matrix4();
const m = new Matrix4();
const t = v3();
const p = v3();
const e = v3();
const h = v3();
const x = v3();
const y = v3();
const z = v3();
const q = new Quaternion();
const q2 = new Quaternion();

function basis(out: Quaternion, yAxis: Vector3, xHint: Vector3) {
  y.copy(yAxis).normalize();
  x.copy(xHint).addScaledVector(y, -xHint.dot(y)).normalize();
  z.crossVectors(x, y);
  return out.setFromRotationMatrix(m.makeBasis(x, y, z));
}

type Hand = { at: Vector3; dir: Vector3; palm: Vector3 };

/*
 * A person made of rigid parts on joints. Nothing is keyframed: whoever owns
 * the figure says where the hands and feet should be, and two-bone inverse
 * kinematics works out the elbows and knees every frame.
 *
 * All positions are in the figure's own space: x to its left, y up, z ahead.
 */
export class Figure {
  root: Object3D;
  hips: Object3D;
  chest: Object3D;
  head: Object3D;
  hair: Object3D;
  private joints: Record<string, Object3D> = {};
  private hands: Record<Side, Hand> = {
    L: { at: v3(0.2, 0.6, 0.05), dir: v3(0, -1, 0), palm: v3(-1, 0, 0) },
    R: { at: v3(-0.2, 0.6, 0.05), dir: v3(0, -1, 0), palm: v3(1, 0, 0) },
  };
  private lag = v3();
  private lagSpeed = v3();
  private last = v3();
  private here = v3();

  constructor(scene: Object3D, name: string) {
    const get = (part: string) => scene.getObjectByName(`${name}_${part}`)!;
    this.root = scene.getObjectByName(name)!;
    this.hips = get('Hips');
    this.chest = get('Chest');
    this.head = get('Head');
    this.hair = get('Hair');
    for (const side of ['L', 'R']) {
      for (const part of ['Arm', 'Fore', 'Hand', 'Thigh', 'Shin', 'Foot', 'F1', 'F2', 'F3', 'F4']) {
        this.joints[part + side] = get(part + side);
      }
    }
  }

  /** Call after placing root, hips and chest, before the limbs. */
  settle() {
    this.root.updateWorldMatrix(true, true);
  }

  private limb(
    parent: Object3D,
    a: Object3D,
    b: Object3D,
    end: Object3D,
    la: number,
    lb: number,
    target: Vector3,
    pole: Vector3
  ) {
    inv.copy(parent.matrixWorld).invert().multiply(this.root.matrixWorld);
    t.copy(target).applyMatrix4(inv).sub(a.position);
    p.copy(pole).transformDirection(inv);
    const d = MathUtils.clamp(t.length(), Math.abs(la - lb) + 0.02, (la + lb) * 0.998);
    t.normalize();
    p.addScaledVector(t, -p.dot(t)).normalize();
    const cos = (la * la + d * d - lb * lb) / (2 * la * d);
    e.copy(t).multiplyScalar(cos * la).addScaledVector(p, Math.sqrt(1 - cos * cos) * la);
    h.crossVectors(p, t);
    const hx = h.x, hy = h.y, hz = h.z;
    basis(a.quaternion, p.copy(e).negate(), h);
    e.sub(t.multiplyScalar(d));
    basis(q, e, h.set(hx, hy, hz));
    b.quaternion.copy(a.quaternion).invert().multiply(q);
    // Leave the parent's rotation of the last bone in q for the hand or foot.
    parent.getWorldQuaternion(q2);
    q.premultiply(q2);
    this.root.getWorldQuaternion(q2).invert();
    q.premultiply(q2);
    void end;
  }

  /** Wrist position, finger direction and the way the palm faces. */
  hand(side: Side, at: Vector3, dir: Vector3, palm: Vector3, dt: number, lambda = 18, pole?: Vector3) {
    const s = this.hands[side];
    dampVec(s.at, at, lambda, dt);
    dampVec(s.dir, dir, lambda, dt);
    dampVec(s.palm, palm, lambda, dt);
    const out = side === 'L' ? 1 : -1;
    const hand = this.joints['Hand' + side];
    this.limb(this.chest, this.joints['Arm' + side], this.joints['Fore' + side], hand, UPPER, FORE, s.at, pole ?? POLE[side]);
    basis(q2, e.copy(s.dir).negate(), h.copy(s.palm).multiplyScalar(-out));
    hand.quaternion.copy(q.invert()).multiply(q2);
  }

  /** Curl in radians, first finger to little finger. */
  fingers(side: Side, curl: number | number[]) {
    for (let i = 0; i < 4; i++) {
      const c = typeof curl === 'number' ? curl : curl[i];
      this.joints[`F${i + 1}${side}`].rotation.z = side === 'L' ? -c : c;
    }
  }

  /** Ankle position and where the toes point. */
  foot(side: Side, at: Vector3, yaw = 0, pitch = 0) {
    const foot = this.joints['Foot' + side];
    this.limb(this.hips, this.joints['Thigh' + side], this.joints['Shin' + side], foot, THIGH, SHIN, at, FORWARD);
    q2.setFromAxisAngle(UP, yaw).multiply(TMP.setFromAxisAngle(SIDE, pitch));
    foot.quaternion.copy(q.invert()).multiply(q2);
  }

  /** The hair is one piece on a spring, pushed about by the head. */
  swing(dt: number) {
    this.head.getWorldPosition(this.here);
    const step = Math.min(dt, 1 / 30);
    if (this.last.lengthSq() > 0 && dt > 0) {
      e.copy(this.here).sub(this.last).divideScalar(dt).clampLength(0, 3);
      this.lagSpeed.addScaledVector(e, step * 9);
    }
    this.last.copy(this.here);
    this.lagSpeed.addScaledVector(this.lag, -130 * step).multiplyScalar(Math.exp(-9 * step));
    this.lag.addScaledVector(this.lagSpeed, step).clampLength(0, 0.16);
    this.root.getWorldQuaternion(q).invert();
    e.copy(this.lag).applyQuaternion(q);
    this.hair.rotation.set(-e.z * 1.2, 0, e.x * 1.2);
    this.hair.scale.y = 1 - e.y * 0.5;
  }
}

const UP = v3(0, 1, 0);
const SIDE = v3(1, 0, 0);
const FORWARD = v3(0, 0.15, 1);
const TMP = new Quaternion();
const POLE = { L: v3(0.6, -0.5, -0.6), R: v3(-0.6, -0.5, -0.6) };
