'use client';

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PointLight,
  Quaternion,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import Stage, { Studio, useModel, type Softbox } from '@/components/three/Stage';
import type { SceneProps } from '@/components/three/SceneFrame';
import { FLIGHT, type Range } from './range';
import { draw, SCREEN, type Tilt } from './screen';
import { RING } from './recording';

/*
 * A shot, and what the sensor under the barrel makes of it. The hand aims, the
 * pistol fires, time slows down while the bullet is on its way, and meanwhile
 * the movement goes over the air to the phone, which draws it.
 * One unit is a decimetre. The barrel points along x, at the paper.
 */
const LIGHTS: Softbox[] = [
  { at: [-2.4, -3.4, 4.6], look: [0, 0, -0.2], size: [4, 1.6], power: 420, color: [0.95, 0.97, 1] },
  { at: [1.6, 3.4, 1.6], look: [0, 0, -0.2], size: [3.4, 1.2], power: 300, color: [0.5, 0.56, 1] },
  { at: [-5.2, -2.6, -0.6], look: [-0.4, 0, -0.5], size: [1.4, 2.6], power: 120, color: [1, 0.86, 0.74] },
  { at: [2.6, -2.6, 2.6], look: [5.6, 0, 0.3], size: [2, 1.4], power: 125, color: [1, 0.97, 0.92] },
];

/** Paper units per millimetre. The sheet is 170 of them across. */
const MM = 0.0158;
const PAPER = new Vector3(5.6, 0.42, 0);
const MUZZLE = new Vector3(1.1, 0.15, 0);
const SENSOR = new Vector3(0.7, -0.33, 0.1);
/** The hand turns around the forearm, not around the pistol. */
const PIVOT = new Vector3(-2.3, -0.95, 0);
const TRAIL = 70;
const PACKETS = 30;

type Props = { range: Range };

/** The sheet: plain rings, numbered like any practice target. */
function sheet() {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const px = size / 170;
  g.fillStyle = '#e9e5da';
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(90,80,60,${Math.random() * 0.05})`;
    g.fillRect(Math.random() * size, Math.random() * size, 2, 1 + Math.random() * 3);
  }
  const mid = size / 2;
  for (let ring = 1; ring <= 10; ring++) {
    const r = (11 - ring) * RING * px;
    g.beginPath();
    g.arc(mid, mid, r, 0, 7);
    if (ring === 7) {
      g.fillStyle = '#17171d';
      g.fill();
    }
    g.strokeStyle = ring >= 7 ? 'rgba(233,229,218,.7)' : 'rgba(23,23,29,.75)';
    g.lineWidth = 3;
    g.stroke();
    if (ring < 10) {
      g.fillStyle = ring >= 7 ? '#e9e5da' : '#17171d';
      g.font = '600 24px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const at = r - (RING * px) / 2;
      for (const [x, y] of [[at, 0], [-at, 0], [0, at], [0, -at]]) g.fillText(String(ring), mid + x, mid + y);
    }
  }
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function picture(size: number, paint: (g: CanvasRenderingContext2D, mid: number) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d')!, size / 2);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  return map;
}
const soft = () =>
  picture(128, (g, m) => {
    const fill = g.createRadialGradient(m, m, 0, m, m, m);
    fill.addColorStop(0, 'rgba(255,255,255,1)');
    fill.addColorStop(0.35, 'rgba(255,255,255,.42)');
    fill.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = fill;
    g.fillRect(0, 0, m * 2, m * 2);
  });
const burst = () =>
  picture(256, (g, m) => {
    g.translate(m, m);
    for (let i = 0; i < 9; i++) {
      const long = m * (i % 2 ? 0.55 : 0.96);
      g.rotate((Math.PI * 2) / 9);
      const fill = g.createLinearGradient(0, 0, long, 0);
      fill.addColorStop(0, 'rgba(255,250,235,1)');
      fill.addColorStop(0.4, 'rgba(255,190,110,.8)');
      fill.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(0, -m * 0.13);
      g.quadraticCurveTo(long * 0.4, -m * 0.06, long, 0);
      g.quadraticCurveTo(long * 0.4, m * 0.06, 0, m * 0.13);
      g.fill();
    }
  });

const v = { a: new Vector3(), b: new Vector3(), c: new Vector3(), muzzle: new Vector3(), sensor: new Vector3(), phone: new Vector3(), hit: new Vector3() };
const turn = new Euler(0, 0, 0, 'YZX');
const quat = new Quaternion();
const mat = new Matrix4();
const ease = (x: number) => {
  const t = MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

function Scene({ range }: Props) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const { scene } = useModel('/3d/aim.glb');
  const paper = useRef<Group>(null);
  const dot = useRef<Sprite>(null);
  const holes = useRef<InstancedMesh>(null);
  const rims = useRef<InstancedMesh>(null);
  const ripple = useRef<Mesh>(null);
  const packets = useRef<InstancedMesh>(null);
  const waves = useRef<Group>(null);
  const flash = useRef<Sprite>(null);
  const glare = useRef<Sprite>(null);
  const light = useRef<PointLight>(null);
  const smoke = useRef<Group>(null);
  const bullet = useRef<Group>(null);
  const shell = useRef<Mesh>(null);
  const halo = useRef<Sprite>(null);
  const kick = useRef({ up: 0, upV: 0, back: 0, backV: 0, sway: 0, swayV: 0 });
  const now = useRef({ last: 99, sent: 0, screen: 0, holes: 0, spin: 1, shake: 0, shakeV: 0, hum: 0, px: 0, py: 0 });

  const made = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = SCREEN.w;
    canvas.height = SCREEN.h;
    const screen = new CanvasTexture(canvas);
    screen.colorSpace = SRGBColorSpace;
    screen.flipY = false;
    screen.anisotropy = 8;
    const trail = new BufferGeometry();
    trail.setAttribute('position', new BufferAttribute(new Float32Array(TRAIL * 6), 3));
    trail.setAttribute('color', new BufferAttribute(new Float32Array(TRAIL * 8), 4));
    const index: number[] = [];
    for (let i = 0; i < TRAIL - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    trail.setIndex(index);
    // The lane: two edges and a mark every decimetre, gone at both ends.
    const lane = new BufferGeometry();
    const p: number[] = [];
    const c: number[] = [];
    const bar = (x0: number, x1: number, z0: number, z1: number, a: number) => {
      const quad = [[x0, z0], [x1, z0], [x1, z1], [x0, z0], [x1, z1], [x0, z1]];
      for (const [x, z] of quad) {
        p.push(x, 0, z);
        c.push(0.42, 0.47, 1, a * ease((x + 3) / 4) * ease((9.5 - x) / 3));
      }
    };
    for (let x = -2; x < 9; x += 0.5) {
      for (const z of [-1.9, 1.9]) bar(x, x + 0.5, z - 0.012, z + 0.012, 0.6);
      bar(x, x + 0.014, -1.9, 1.9, 0.2);
    }
    lane.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    lane.setAttribute('color', new BufferAttribute(new Float32Array(c), 4));
    return {
      canvas,
      screen,
      pen: canvas.getContext('2d')!,
      font: getComputedStyle(document.body).fontFamily,
      map: sheet(),
      soft: soft(),
      burst: burst(),
      trail,
      lane,
      paper: new RoundedBoxGeometry(0.018, 170 * MM, 170 * MM, 2, 0.006),
      shell: new CylinderGeometry(0.045, 0.045, 0.19, 18),
    };
  }, []);

  const parts = useMemo(() => {
    const get = (name: string) => scene.getObjectByName(name)!;
    const screen = get('Screen') as Mesh;
    const gun = get('Gun');
    const phone = get('Phone');
    screen.material = new MeshBasicMaterial({ map: made.screen, toneMapped: false });
    return { gun, phone, screen, slide: get('Slide'), trigger: get('Trigger'), index: get('Index') };
  }, [scene, made]);

  useEffect(
    () => () => {
      for (const t of [made.screen, made.map, made.soft, made.burst]) t.dispose();
      for (const g of [made.trail, made.lane, made.paper, made.shell]) g.dispose();
      (parts.screen.material as MeshBasicMaterial).dispose();
    },
    [made, parts]
  );

  // A mouse aims by pointing and fires by pressing. A finger does both with a
  // tap, so the page still scrolls under it.
  useEffect(() => {
    const el = gl.domElement;
    const aim = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      v.a.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2, 0.5).unproject(camera).sub(camera.position);
      const k = (PAPER.x - camera.position.x) / v.a.x;
      if (!(k > 0)) return;
      const at = v.a.multiplyScalar(k).add(camera.position);
      range.point(MathUtils.clamp((at.z - PAPER.z) / MM, -92, 92), MathUtils.clamp((at.y - PAPER.y) / MM, -92, 92));
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') aim(e);
    };
    const leave = () => range.leave();
    const press = (e: MouseEvent) => {
      aim(e);
      range.fire();
    };
    el.style.cursor = 'crosshair';
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('click', press);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('click', press);
    };
  }, [gl, camera, range]);

  useFrame((state, delta) => {
    const frame = Math.min(delta, 1 / 20);
    const n = now.current;
    const k = kick.current;
    const dt = range.step(frame);
    const t = state.clock.elapsedTime;
    const { since, real } = range;
    const fired = real < n.last;
    n.last = real;
    if (fired) {
      k.upV += 5.2;
      k.backV += 5.5;
      k.swayV += range.shots.length % 2 ? 0.9 : -0.6;
      n.hum = 1;
    }
    // Recoil: up and back, then home without wobbling about.
    k.upV += (-150 * k.up - 17 * k.upV) * dt;
    k.up += k.upV * dt;
    k.backV += (-420 * k.back - 34 * k.backV) * dt;
    k.back += k.backV * dt;
    k.swayV += (-150 * k.sway - 17 * k.swayV) * dt;
    k.sway += k.swayV * dt;

    // --- Camera, by the shape of the box
    const narrow = 1 - ease((size.width / size.height - 1) / 0.8);
    const lean = real < 2 ? ease(real / 0.5) * (1 - ease((real - 0.7) / 1.1)) : 0;
    camera.fov = MathUtils.lerp(31, 45, narrow);
    camera.position.set(
      MathUtils.lerp(-4.5, -5.0, narrow) + lean * 0.28,
      MathUtils.lerp(1.55, 1.75, narrow) + Math.sin(t * 0.31) * 0.04,
      MathUtils.lerp(3.35, 2.5, narrow) + Math.sin(t * 0.23) * 0.08 - lean * 0.2
    );
    v.a.set(MathUtils.lerp(3.2, 2.6, narrow), MathUtils.lerp(-0.12, -0.95, narrow), MathUtils.lerp(0.28, 0.35, narrow));
    camera.lookAt(v.a);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // --- The hand points the barrel at the aim
    const { gun, phone } = parts;
    v.hit.set(PAPER.x, PAPER.y + range.aim.y * MM, PAPER.z + range.aim.x * MM);
    let yaw = -v.hit.z / PAPER.x;
    let pitch = (v.hit.y - 0.15) / PAPER.x;
    for (let pass = 0; pass < 2; pass++) {
      turn.set(0, yaw, pitch);
      quat.setFromEuler(turn);
      v.a.copy(PIVOT).applyQuaternion(quat);
      v.b.copy(PIVOT).sub(v.a);
      v.muzzle.copy(MUZZLE).applyQuaternion(quat).add(v.b);
      v.c.set(1, 0, 0).applyQuaternion(quat);
      v.c.multiplyScalar((PAPER.x - v.muzzle.x) / v.c.x).add(v.muzzle);
      if (!pass) {
        yaw -= (v.hit.z - v.c.z) / 8;
        pitch += (v.hit.y - v.c.y) / 8;
      }
    }
    const tilt: Tilt = { pitch: pitch + k.up, yaw: yaw + k.sway, back: k.back };
    turn.set(k.sway * 0.6, tilt.yaw, tilt.pitch);
    gun.quaternion.setFromEuler(turn);
    v.a.copy(PIVOT).applyQuaternion(gun.quaternion);
    gun.position.copy(PIVOT).sub(v.a);
    gun.position.x -= k.back;
    gun.position.y += Math.sin(t * 1.5) * 0.008;
    const run = since < 0.02 ? ease(since / 0.02) : 1 - ease((since - 0.032) / 0.05);
    parts.slide.position.x = -0.42 * Math.max(0, run);
    parts.index.rotation.y = range.squeeze * 0.3;
    parts.trigger.rotation.z = -range.squeeze * 0.34;
    gun.updateMatrixWorld();
    v.muzzle.copy(MUZZLE).applyMatrix4(gun.matrixWorld);
    v.sensor.copy(SENSOR).applyMatrix4(gun.matrixWorld);

    // --- Flash, smoke, the case, the bullet
    const lit = since < 0.012 ? 1 - since / 0.012 : 0;
    flash.current!.visible = glare.current!.visible = lit > 0;
    flash.current!.position.copy(v.muzzle).addScaledVector(v.c.set(1, 0, 0), 0.12);
    flash.current!.scale.setScalar(0.7 + (1 - lit) * 0.7);
    flash.current!.material.rotation = range.shots.length * 1.3;
    flash.current!.material.opacity = Math.min(1, lit * 1.6);
    glare.current!.position.copy(flash.current!.position);
    glare.current!.material.opacity = lit * 0.75;
    light.current!.position.copy(v.muzzle);
    light.current!.intensity = lit * 26;
    smoke.current!.children.forEach((child, i) => {
      const puff = child as Sprite;
      const age = since * 1.15 - i * 0.012;
      puff.visible = age > 0 && age < 1.5;
      if (fired) puff.userData.at = v.muzzle.clone();
      const at = puff.userData.at as Vector3 | undefined;
      if (!puff.visible || !at) return;
      const out = 1 - Math.exp(-age * (9 - i));
      puff.position.set(at.x + out * (0.3 + i * 0.16), at.y + age * 0.35 + Math.sin(i * 2.4) * 0.1 * out, at.z + Math.cos(i * 1.9) * 0.14 * out);
      puff.scale.setScalar(0.22 + out * 0.5 + age * 0.55);
      puff.material.opacity = 0.3 * (1 - ease(age / 1.5)) * Math.min(1, age * 60);
    });
    const s = shell.current!;
    const age = since - 0.018;
    s.visible = age > 0 && age < 0.6;
    if (s.visible) {
      s.position.set(0.12 + 1.5 * age, 0.3 + 11 * age - 38 * age * age, 0.14 + 7.5 * age);
      s.rotation.set(age * 30, age * 17, Math.PI / 2 + age * 24);
    }
    const fly = since / FLIGHT;
    const b = bullet.current!;
    b.visible = fly < 1;
    const shot = range.shots[range.shots.length - 1];
    if (shot) v.hit.set(PAPER.x, PAPER.y + shot.y * MM, PAPER.z + shot.x * MM);
    if (fired) b.userData.from = v.muzzle.clone();
    if (b.visible && b.userData.from) {
      b.position.lerpVectors(b.userData.from, v.hit, fly);
      b.lookAt(v.hit);
      b.children[1].scale.y = Math.min(1, fly * 4);
    }

    // --- The paper: a new sheet after five, a hole when the bullet is there
    const landed = range.shots.length - (fly < 1 ? 1 : 0);
    if (landed < n.holes) n.spin = 0;
    if (landed > n.holes && fly < 3) n.shakeV += 2.6;
    n.holes = landed;
    n.spin = Math.min(1, n.spin + frame / 0.7);
    n.shakeV += (-260 * n.shake - 7 * n.shakeV) * dt;
    n.shake += n.shakeV * dt;
    paper.current!.rotation.set(0, ease(n.spin) * Math.PI * 2, -n.shake * 0.5);
    for (const [mesh, x, grow] of [[holes.current!, -0.0112, 1], [rims.current!, -0.0116, 1]] as const) {
      mesh.count = landed;
      range.shots.slice(0, landed).forEach((q, i) => {
        const newest = i === range.shots.length - 1 ? 1.25 : grow;
        mat.makeRotationY(-Math.PI / 2).scale(v.a.setScalar(newest)).setPosition(x - i * 0.0002, q.y * MM, q.x * MM);
        mesh.setMatrixAt(i, mat);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    const ring = (real - FLIGHT / 0.075) / 0.7;
    ripple.current!.visible = ring > 0 && ring < 1;
    if (ripple.current!.visible && shot) {
      ripple.current!.position.set(-0.03, shot.y * MM, shot.x * MM);
      ripple.current!.scale.setScalar(1 + (1 - (1 - ring) ** 3) * 7);
      (ripple.current!.material as MeshBasicMaterial).opacity = (1 - ring) * 0.9;
    }

    // --- Where the barrel points, and where it just was
    const pos = made.trail.getAttribute('position') as BufferAttribute;
    const col = made.trail.getAttribute('color') as BufferAttribute;
    const has = Math.min(TRAIL, range.count);
    const quiet = real < 1.4 ? ease((real - 1) / 0.4) : 1;
    for (let i = 0; i < has; i++) {
      const j = range.count - has + i;
      const [x, y] = [range.path[j * 2], range.path[j * 2 + 1]];
      const q = Math.min(range.count - 1, j + 1);
      const o = Math.max(0, q - 1);
      let dx = range.path[q * 2] - range.path[o * 2];
      let dy = range.path[q * 2 + 1] - range.path[o * 2 + 1];
      const l = Math.hypot(dx, dy) || 1;
      dx /= l;
      dy /= l;
      const w = 0.4 + 0.9 * (i / has);
      pos.setXYZ(i * 2, -0.016, (y + dx * w) * MM, (x - dy * w) * MM);
      pos.setXYZ(i * 2 + 1, -0.016, (y - dx * w) * MM, (x + dy * w) * MM);
      const a = (i / has) ** 1.6 * 0.95 * quiet;
      col.setXYZW(i * 2, 0.3, 0.36, 1, a);
      col.setXYZW(i * 2 + 1, 0.3, 0.36, 1, a);
    }
    pos.needsUpdate = col.needsUpdate = true;
    made.trail.setDrawRange(0, Math.max(0, has - 1) * 6);
    dot.current!.position.set(-0.03, range.aim.y * MM, range.aim.x * MM);
    dot.current!.material.opacity = quiet;

    // --- The phone, held up to the viewer at a fixed place in the picture
    const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const aspect = size.width / size.height;
    const far = MathUtils.lerp(3.55, 3.05, narrow);
    n.px = MathUtils.damp(n.px, state.pointer.x, 4, frame);
    n.py = MathUtils.damp(n.py, state.pointer.y, 4, frame);
    v.a.set(
      MathUtils.lerp(0.7, 0.46, narrow) * tan * aspect * far,
      (MathUtils.lerp(-0.02, -0.31, narrow) + Math.sin(t * 0.9) * 0.008) * tan * far,
      -far
    );
    v.phone.copy(v.a).applyMatrix4(camera.matrixWorld);
    phone.position.copy(v.phone);
    turn.set(0.05 - n.py * 0.05, -0.3 + n.px * 0.08 + Math.sin(t * 0.6) * 0.02, -0.03 + Math.sin(real * 70) * 0.012 * n.hum * (real > 0.5 ? 1 : 0));
    phone.quaternion.copy(camera.quaternion).multiply(quat.setFromEuler(turn));
    phone.scale.setScalar(MathUtils.lerp(1.0, 0.98, narrow));
    if (real > 0.5) n.hum = Math.max(0, n.hum - frame * 3);

    // --- Over the air: small packets with gaps, and a rush with the shot
    const rush = real < 1.6 ? 1 - ease((real - 0.5) / 1.1) : 0;
    n.sent += (range.paused ? 0 : frame) * (0.55 + rush * 0.9);
    v.b.copy(v.phone).addScaledVector(v.c.set(-0.3, 0.42, 0.06).applyQuaternion(phone.quaternion), 1);
    v.c.addVectors(v.sensor, v.b).multiplyScalar(0.5);
    v.c.y += MathUtils.lerp(0.75, 0.35, narrow);
    for (let i = 0; i < PACKETS; i++) {
      const u = (n.sent + i / PACKETS) % 1;
      const gap = i % 5 === 4 ? 0 : 1;
      const w = Math.sin(Math.min(1, u * 5) * (Math.PI / 2)) * (1 - ease((u - 0.9) / 0.1)) * gap * (0.7 + rush * 0.3);
      const [p0, p1, p2] = [(1 - u) ** 2, 2 * u * (1 - u), u * u];
      mat.makeScale(w || 1e-4, w || 1e-4, w || 1e-4);
      // Smaller as they come closer, or the last ones would be the biggest.
      mat.scale(v.a.setScalar(1 - u * 0.55));
      mat.setPosition(
        v.sensor.x * p0 + v.c.x * p1 + v.b.x * p2,
        v.sensor.y * p0 + v.c.y * p1 + v.b.y * p2 + Math.sin(u * 14 - t * 3) * 0.025 * (1 - u),
        v.sensor.z * p0 + v.c.z * p1 + v.b.z * p2
      );
      packets.current!.setMatrixAt(i, mat);
    }
    packets.current!.instanceMatrix.needsUpdate = true;
    waves.current!.position.copy(v.sensor);
    waves.current!.quaternion.copy(camera.quaternion);
    waves.current!.children.forEach((child, i) => {
      const u = real < 1.4 ? real * 1.5 - i * 0.22 : -1;
      child.visible = u > 0 && u < 1;
      child.scale.setScalar(0.25 + u * 1.5);
      ((child as Mesh).material as MeshBasicMaterial).opacity = (1 - u) * 0.6;
    });
    halo.current!.position.copy(v.phone).addScaledVector(v.a.set(0, 0, -1).applyQuaternion(camera.quaternion), 0.25);
    const beat = real > 0.5 && real < 1.6 ? 1 - ease((real - 0.5) / 1.1) : 0;
    halo.current!.scale.set(1.9 + beat * 0.5, 2.9 + beat * 0.5, 1);
    halo.current!.material.opacity = 0.16 + beat * 0.42;

    // --- Its screen, thirty times a second
    n.screen += frame;
    if (n.screen > 0.03) {
      n.screen = 0;
      const arrived = real > 0.55 && real < (range.mine ? 1.9 : 3.3);
      draw(made.pen, range, tilt, arrived, made.font, t);
      made.screen.needsUpdate = true;
    }
  });

  return (
    <>
      <primitive object={scene} />
      <mesh geometry={made.lane} position={[0, -1.5, 0]}>
        <meshBasicMaterial vertexColors transparent depthWrite={false} side={DoubleSide} toneMapped={false} opacity={0.5} />
      </mesh>
      <mesh position={[PAPER.x + 0.02, PAPER.y + 85 * MM + 0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.024, 0.024, 3.8, 16]} />
        <meshStandardMaterial color="#3a3d4d" metalness={0.95} roughness={0.3} />
      </mesh>
      <group ref={paper} position={PAPER}>
        <mesh geometry={made.paper}>
          <meshStandardMaterial color="#b9b4a8" roughness={0.9} />
        </mesh>
        <mesh position={[-0.0097, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[169 * MM, 169 * MM]} />
          <meshStandardMaterial map={made.map} roughness={0.92} />
        </mesh>
        {[-0.8, 0.8].map((z) => (
          <mesh key={z} position={[0, 85 * MM + 0.03, z]}>
            <boxGeometry args={[0.07, 0.14, 0.16]} />
            <meshStandardMaterial color="#22242e" metalness={0.8} roughness={0.35} />
          </mesh>
        ))}
        <instancedMesh ref={holes} args={[undefined, undefined, 5]} frustumCulled={false}>
          <circleGeometry args={[0.06, 24]} />
          <meshBasicMaterial color="#050506" />
        </instancedMesh>
        <instancedMesh ref={rims} args={[undefined, undefined, 5]} frustumCulled={false}>
          <ringGeometry args={[0.056, 0.076, 32]} />
          <meshBasicMaterial color="#b9c0ff" toneMapped={false} />
        </instancedMesh>
        <mesh ref={ripple} visible={false} rotation={[0, -Math.PI / 2, 0]}>
          <ringGeometry args={[0.06, 0.072, 48]} />
          <meshBasicMaterial color="#ffffff" transparent depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh geometry={made.trail} frustumCulled={false} renderOrder={2}>
          <meshBasicMaterial vertexColors transparent depthWrite={false} side={DoubleSide} toneMapped={false} />
        </mesh>
        <sprite ref={dot} scale={0.3} renderOrder={3}>
          <spriteMaterial map={made.soft} color="#aab3ff" transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
        </sprite>
      </group>

      <mesh ref={shell} geometry={made.shell} visible={false}>
        <meshStandardMaterial color="#d8a24a" metalness={1} roughness={0.22} />
      </mesh>
      <group ref={bullet} visible={false}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.045, 0.1, 6, 16]} />
          <meshStandardMaterial color="#e0a060" metalness={1} roughness={0.2} emissive="#7a3a10" />
        </mesh>
        <group rotation={[-Math.PI / 2, 0, 0]}>
          <mesh position={[0, 0.85, 0]}>
            <cylinderGeometry args={[0.002, 0.026, 1.6, 10, 1, true]} />
            <meshBasicMaterial color="#ffd9a8" transparent opacity={0.4} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
          </mesh>
        </group>
      </group>

      <pointLight ref={light} intensity={0} color="#ffb066" distance={7} decay={1.6} />
      <sprite ref={flash} visible={false}>
        <spriteMaterial map={made.burst} transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
      </sprite>
      <sprite ref={glare} visible={false} scale={3}>
        <spriteMaterial map={made.soft} color="#ff9d4d" transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
      </sprite>
      <group ref={smoke}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <sprite key={i} visible={false}>
            <spriteMaterial map={made.soft} color="#8f95b4" transparent depthWrite={false} />
          </sprite>
        ))}
      </group>

      <instancedMesh ref={packets} args={[undefined, undefined, PACKETS]} frustumCulled={false}>
        <sphereGeometry args={[0.034, 12, 8]} />
        <meshBasicMaterial color="#a3acff" toneMapped={false} />
      </instancedMesh>
      <group ref={waves}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} visible={false}>
            <ringGeometry args={[0.47, 0.5, 64]} />
            <meshBasicMaterial color="#8f9aff" transparent depthWrite={false} toneMapped={false} side={DoubleSide} />
          </mesh>
        ))}
      </group>
      <sprite ref={halo}>
        <spriteMaterial map={made.soft} color="#5c68ff" transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
      </sprite>
    </>
  );
}

export default function AimTraceCanvas({ onReady, onLost, ...props }: SceneProps & Props) {
  return (
    <Stage onReady={onReady} onLost={onLost} tone={NeutralToneMapping} exposure={1.1} camera={{ fov: 31, near: 0.3, far: 40, position: [-4.5, 1.5, 3.4] }}>
      <Studio lights={LIGHTS} ambient={0.07} />
      <Scene {...props} />
    </Stage>
  );
}
