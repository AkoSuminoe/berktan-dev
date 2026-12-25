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
import { FLIGHT, type Range, type Shot } from './range';
import { draw, SCREEN } from './screen';
import { Feed, HIT, TRAVEL } from './feed';
import { RING } from './recording';

/*
 * A shot, and what the sensor under the barrel makes of it. The hand aims, the
 * pistol fires, time slows down while the bullet is on its way, and meanwhile
 * the movement runs to the phone as a line, which goes on across its screen.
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
/** Where the line meets the phone: its left edge, level with the strip. */
const EDGE = { x: 0.37, y: -0.47 };
const TRAIL = 70;
/** Points along the line in the air, and its cross-section in pixels. */
const LINE = 200;
const ACROSS = [-3.6, -0.9, 0.9, 3.6];

type Props = { range: Range };
type Notes = { sensor: RefObject<HTMLDivElement | null>; line: RefObject<HTMLDivElement | null> };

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

const v = { a: new Vector3(), b: new Vector3(), c: new Vector3(), muzzle: new Vector3(), sensor: new Vector3(), phone: new Vector3(), hit: new Vector3(), up: new Vector3(), along: new Vector3(), view: new Vector3(), side: new Vector3() };
const turn = new Euler(0, 0, 0, 'YZX');
const quat = new Quaternion();
const mat = new Matrix4();
const ease = (x: number) => {
  const t = MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

function Scene({ range, sensor, line }: Props & Notes) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const { scene } = useModel('/3d/aim.glb');
  const paper = useRef<Group>(null);
  const dot = useRef<Sprite>(null);
  const holes = useRef<InstancedMesh>(null);
  const rims = useRef<InstancedMesh>(null);
  const ripple = useRef<Mesh>(null);
  const flash = useRef<Sprite>(null);
  const glare = useRef<Sprite>(null);
  const light = useRef<PointLight>(null);
  const smoke = useRef<Group>(null);
  const bullet = useRef<Group>(null);
  const shell = useRef<Mesh>(null);
  const halo = useRef<Sprite>(null);
  const kick = useRef({ up: 0, upV: 0, back: 0, backV: 0, sway: 0, swayV: 0 });
  const now = useRef({ last: 99, screen: 0, landed: 0, sheet: [] as Shot[], spin: 1, shake: 0, shakeV: 0, px: 0, py: 0, lean: 0, quiet: 0, move: 0, jolt: 0, hit: 0, read: 0, pitch: 0, yaw: 0, shown: null as Shot | null });
  const feed = useMemo(() => new Feed(), []);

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
    // The line in the air: soft edges around a thin core.
    const air = new BufferGeometry();
    air.setAttribute('position', new BufferAttribute(new Float32Array(LINE * ACROSS.length * 3), 3));
    air.setAttribute('color', new BufferAttribute(new Float32Array(LINE * ACROSS.length * 4), 4));
    const faces: number[] = [];
    for (let i = 0; i < LINE - 1; i++)
      for (let j = 0; j < ACROSS.length - 1; j++) {
        const a = i * ACROSS.length + j;
        const b = a + ACROSS.length;
        faces.push(a, a + 1, b, a + 1, b + 1, b);
      }
    air.setIndex(faces);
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
      air,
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
      for (const g of [made.trail, made.air, made.lane, made.paper, made.shell]) g.dispose();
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
    }
    // Recoil: up and back, then home without wobbling about.
    // In small steps, so it is the same curve at any frame rate.
    for (let left = dt; left > 0; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      k.upV += (-150 * k.up - 17 * k.upV) * h;
      k.up += k.upV * h;
      k.backV += (-420 * k.back - 34 * k.backV) * h;
      k.back += k.backV * h;
      k.swayV += (-150 * k.sway - 17 * k.swayV) * h;
      k.sway += k.swayV * h;
    }

    // --- Camera, by the shape of the box
    const narrow = 1 - ease((size.width / size.height - 1) / 0.8);
    n.lean = MathUtils.damp(n.lean, real < 0.9 ? 1 : 0, real < 0.9 ? 4 : 2.4, frame);
    const lean = n.lean;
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
    v.hit.set(PAPER.x, PAPER.y + range.smooth.y * MM, PAPER.z + range.smooth.x * MM);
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
    const tilt = { pitch: pitch + k.up, yaw: yaw + k.sway };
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

    // --- What the sensor makes of it: how fast the hand turns, and the shot
    if (!range.paused && frame > 0) {
      const speed = Math.hypot(tilt.pitch - n.pitch, tilt.yaw - n.yaw) / frame;
      // Swells and dies away, so the jolt has no hard front.
      n.jolt = fired ? 1.9 : MathUtils.damp(n.jolt, 0, 9, frame);
      n.hit = Math.min(1, MathUtils.damp(n.hit, n.jolt, 16, frame));
      n.move = MathUtils.damp(n.move, 0.07 + 0.33 * (1 - Math.exp(-speed * 5)), 9, frame);
      const s = range.smooth;
      feed.push(frame, [s.x, s.y, tilt.pitch, k.back, Math.max(n.move, n.hit), n.hit]);
    }
    n.pitch = tilt.pitch;
    n.yaw = tilt.yaw;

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
    if (landed < n.landed) n.spin = 0;
    if (landed > n.landed && fly < 3) n.shakeV += 2.6;
    n.landed = landed;
    n.spin = Math.min(1, n.spin + frame / 0.85);
    // The old holes go when the sheet is edge on and nobody can see it.
    if (ease(n.spin) > 0.25) n.sheet = range.shots.slice(0, landed);
    n.shakeV += (-260 * n.shake - 7 * n.shakeV) * dt;
    n.shake += n.shakeV * dt;
    paper.current!.rotation.set(0, ease(n.spin) * Math.PI * 2, -n.shake * 0.5);
    for (const [mesh, x, grow] of [[holes.current!, -0.0112, 1], [rims.current!, -0.0116, 1]] as const) {
      mesh.count = n.sheet.length;
      n.sheet.forEach((q, i) => {
        const newest = i === n.sheet.length - 1 ? 1.25 : grow;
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
    n.quiet = MathUtils.damp(n.quiet, range.fresh ? 0 : 1, range.fresh ? 12 : 5, frame);
    const { quiet } = n;
    for (let i = 0; i < has; i++) {
      const j = range.count - has + i;
      const tip = i === has - 1 && !range.fresh;
      const [x, y] = tip ? [range.smooth.x, range.smooth.y] : [range.path[j * 2], range.path[j * 2 + 1]];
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
    dot.current!.position.set(-0.03, range.smooth.y * MM, range.smooth.x * MM);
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
    turn.set(0.05 - n.py * 0.05, -0.3 + n.px * 0.08 + Math.sin(t * 0.6) * 0.02, -0.03);
    phone.quaternion.copy(camera.quaternion).multiply(quat.setFromEuler(turn));
    const got = feed.at(TRAVEL, HIT);
    phone.scale.setScalar(MathUtils.lerp(1.0, 0.98, narrow) * (1 + got * 0.018));
    phone.updateMatrixWorld();

    // --- The movement on its way: one line, under the paper, into the phone
    // at the height of the strip that carries it on.
    v.b.set(-EDGE.x, EDGE.y, 0).applyMatrix4(phone.matrixWorld);
    v.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    v.c.addVectors(v.sensor, v.b).multiplyScalar(0.5).addScaledVector(v.up, MathUtils.lerp(-0.3, -0.12, narrow));
    const air = made.air.getAttribute('position') as BufferAttribute;
    const ink = made.air.getAttribute('color') as BufferAttribute;
    const pixel = (2 * tan) / size.height;
    const tall = MathUtils.lerp(21, 13, narrow);
    for (let i = 0; i < LINE; i++) {
      const u = i / (LINE - 1);
      const [p0, p1, p2] = [(1 - u) ** 2, 2 * u * (1 - u), u * u];
      v.a.set(0, 0, 0).addScaledVector(v.sensor, p0).addScaledVector(v.c, p1).addScaledVector(v.b, p2);
      v.along.set(0, 0, 0).addScaledVector(v.sensor, u - 1).addScaledVector(v.c, 1 - 2 * u).addScaledVector(v.b, u);
      v.view.copy(v.a).sub(camera.position);
      const one = v.view.length() * pixel;
      v.side.crossVectors(v.along, v.view).normalize();
      const ago = u * TRAVEL;
      const hot = feed.at(ago, HIT);
      const off = feed.wave(ago) * tall * ease(u / 0.12);
      const a = ease(u / 0.05) * (0.6 + 0.4 * hot);
      ACROSS.forEach((w, q) => {
        const at = (off + w * (1 + hot * 0.5)) * one;
        air.setXYZ(i * 4 + q, v.a.x + v.side.x * at, v.a.y + v.side.y * at, v.a.z + v.side.z * at);
        ink.setXYZW(i * 4 + q, 0.28 + hot * 0.6, 0.33 + hot * 0.6, 1, q === 0 || q === 3 ? 0 : a);
      });
    }
    air.needsUpdate = ink.needsUpdate = true;
    halo.current!.position.copy(v.phone).addScaledVector(v.a.set(0, 0, -1).applyQuaternion(camera.quaternion), 0.25);
    halo.current!.scale.set(1.9 + got * 0.4, 2.9 + got * 0.4, 1);
    halo.current!.material.opacity = 0.16 + got * 0.4;

    // --- The words that say what is what
    const pin = (el: HTMLElement | null, at: Vector3) => {
      if (!el) return;
      v.a.copy(at).project(camera);
      el.style.transform = `translate3d(${(((v.a.x + 1) / 2) * size.width).toFixed(1)}px,${(((1 - v.a.y) / 2) * size.height).toFixed(1)}px,0)`;
      el.style.opacity = '1';
    };
    // From the resting place, or the words would shake with the hand.
    pin(sensor.current, SENSOR);
    v.b.set(-EDGE.x, EDGE.y, 0).applyQuaternion(phone.quaternion).add(v.phone);
    v.c.addVectors(SENSOR, v.b).multiplyScalar(0.5).addScaledVector(v.up, -0.3);
    v.b.multiplyScalar(0.36).addScaledVector(v.c, 0.48).addScaledVector(SENSOR, 0.16);
    pin(line.current, v.b);

    // --- Its screen
    const came = real > TRAVEL && real < (range.mine ? 2.4 : 3.2);
    n.read = MathUtils.damp(n.read, came ? 1 : 0, came ? 14 : 7, frame);
    if (n.read < 0.004) n.read = 0;
    if (real > TRAVEL && range.taken) n.shown = range.taken.shot;
    n.screen += frame;
    if (n.screen > 0.0155) {
      n.screen = 0;
      draw(made.pen, range, feed, n.read, n.shown, made.font, t);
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

      <mesh geometry={made.air} frustumCulled={false} renderOrder={4}>
        <meshBasicMaterial vertexColors transparent depthWrite={false} side={DoubleSide} toneMapped={false} />
      </mesh>
      <sprite ref={halo}>
        <spriteMaterial map={made.soft} color="#5c68ff" transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
      </sprite>
    </>
  );
}

const NOTE = 'absolute left-0 top-0 whitespace-nowrap text-[13px] font-medium leading-tight text-ink opacity-0 transition-opacity duration-500 ease-out-strong';

export default function AimTraceCanvas({ onReady, onLost, ...props }: SceneProps & Props) {
  const sensor = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  return (
    <>
      <Stage onReady={onReady} onLost={onLost} tone={NeutralToneMapping} exposure={1.1} camera={{ fov: 31, near: 0.3, far: 40, position: [-4.5, 1.5, 3.4] }}>
        <Studio lights={LIGHTS} ambient={0.07} />
        <Scene {...props} sensor={sensor} line={line} />
      </Stage>
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="max-sm:hidden">
          <div ref={sensor} className={NOTE}>
            <span className="absolute left-0 top-4 h-4 w-px bg-white/40 lg:h-12" />
            <span className="absolute left-0 top-9 block max-lg:w-14 max-lg:whitespace-normal lg:top-[4.25rem]">Motion sensor</span>
          </div>
          <div ref={line} className={NOTE}>
            <span className="absolute left-0 top-7 block -translate-x-1/2">
              Sent over Bluetooth
            </span>
          </div>
        </div>
        {/* Upright there is no room beside the line, only under it. */}
        <p className="absolute bottom-[13%] left-5 w-[6.5rem] text-[13px] font-medium leading-snug text-ink sm:hidden">
          The sensor sends each movement over Bluetooth.
        </p>
      </div>
    </>
  );
}
