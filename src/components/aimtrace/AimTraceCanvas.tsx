'use client';

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  DoubleSide,
  Group,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import Stage, { Studio, type Softbox } from '@/components/three/Stage';
import type { SceneProps } from '@/components/three/SceneFrame';
import { attempts, COUNT, LENGTH, MARK, MOMENT, RATE, RING } from './recording';

const LIGHTS: Softbox[] = [
  { at: [-3, -5, 5], look: [0, 0, 0], size: [4, 2], power: 330, color: [0.96, 0.97, 1] },
  { at: [5, 1.5, 2.5], look: [0.6, 0, 0], size: [0.8, 3.4], power: 150, color: [0.56, 0.62, 1] },
  { at: [-5.5, 1, 1.5], look: [-2, 0, 0], size: [0.9, 3], power: 260, color: [0.62, 0.68, 1] },
];

/** Paper units per millimetre. The sheet is 170 of them across. */
const MM = 0.0142;
const PAPER = new Vector3(1.28, 0.06, 0);
const SENSOR = new Vector3(-2.15, -0.42, 1.55);

export type Clock = { t: number; playing: boolean; flat: boolean };
type Props = { pick: number; clock: RefObject<Clock>; onTick: (t: number) => void };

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
    g.strokeStyle = ring >= 7 ? 'rgba(233,229,218,.7)' : 'rgba(23,23,29,.6)';
    g.lineWidth = 2;
    g.stroke();
    if (ring < 10) {
      g.fillStyle = ring >= 7 ? '#e9e5da' : '#17171d';
      g.font = '600 22px system-ui, sans-serif';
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

const base = new Vector3();
const point = new Vector3();
const ahead = new Vector3();
const side = new Vector3();
const eye = new Vector3();
const mat = new Matrix4();

function Scene({ pick, clock, onTick }: Props) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const sensor = useRef<Group>(null);
  const head = useRef<Mesh>(null);
  const hole = useRef<Mesh>(null);
  const ripple = useRef<Mesh>(null);
  const packets = useRef<InstancedMesh>(null);
  const flat = useRef(0);
  const told = useRef(-1);

  const made = useMemo(() => {
    const line = (alpha: number) => {
      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(new Float32Array(COUNT * 6), 3));
      geo.setAttribute('color', new BufferAttribute(new Float32Array(COUNT * 8), 4));
      const index: number[] = [];
      for (let i = 0; i < COUNT - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      geo.setIndex(index);
      const mesh = new Mesh(
        geo,
        new MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: alpha,
          side: DoubleSide,
          depthWrite: false,
          toneMapped: false,
        })
      );
      mesh.frustumCulled = false;
      return mesh;
    };
    // From the sensor, over, and into the paper: time runs along this.
    const road = new CatmullRomCurve3([
      PAPER.clone().setZ(0.05),
      new Vector3(1.0, 0.2, 0.9),
      new Vector3(0.05, 0.3, 1.75),
      new Vector3(-1.2, -0.05, 1.85),
      SENSOR.clone().add(new Vector3(0.3, 0.06, 0)),
    ]);
    const at = Array.from({ length: 201 }, (_, i) => road.getPointAt(i / 200));
    return {
      map: sheet(),
      core: line(1),
      haze: line(0.16),
      at,
      paper: new RoundedBoxGeometry(170 * MM, 170 * MM, 0.018, 2, 0.006),
      body: new RoundedBoxGeometry(0.86, 0.26, 0.56, 6, 0.09),
      lid: new RoundedBoxGeometry(0.7, 0.03, 0.4, 4, 0.014),
    };
  }, []);

  useEffect(
    () => () => {
      made.map.dispose();
      for (const m of [made.core, made.haze]) {
        m.geometry.dispose();
        (m.material as MeshBasicMaterial).dispose();
      }
      for (const g of [made.paper, made.body, made.lid]) g.dispose();
    },
    [made]
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const c = clock.current;
    if (c.playing) {
      c.t += dt * 0.62;
      if (c.t >= LENGTH) {
        c.t = LENGTH;
        c.playing = false;
        c.flat = true;
      }
    }
    if (Math.abs(told.current - c.t) > 0.008) {
      told.current = c.t;
      onTick(c.t);
    }
    flat.current = MathUtils.damp(flat.current, c.flat ? 1 : 0, 4.2, dt);
    const f = flat.current * flat.current * (3 - 2 * flat.current);

    // Everything fits, whatever the shape of the box.
    const aspect = size.width / size.height;
    const back = Math.max(1, 1.92 / aspect);
    camera.position.set(-2.7 * back + Math.sin(state.clock.elapsedTime * 0.23) * 0.16, 1.05 * back, 7.5 * back);
    camera.lookAt(-0.36, -0.03, 0.45);
    camera.updateMatrixWorld();
    eye.copy(camera.position);

    const { path } = attempts[pick];
    const now = c.t * RATE;
    const last = Math.min(COUNT - 1, Math.floor(now));
    const place = (i: number, out: Vector3) => {
      const k = Math.min(1, Math.max(0, (now - i) / (LENGTH * RATE)));
      const n = k * 200;
      const j = Math.min(199, Math.floor(n));
      base.lerpVectors(made.at[j], made.at[j + 1], n - j).lerp(made.at[0], f);
      const reach = MM * MathUtils.lerp(1 - k * 0.72, 1, f);
      return out.set(base.x + path[i * 2] * reach, base.y + path[i * 2 + 1] * reach, base.z + (f * i) / 40000);
    };
    for (const [mesh, wide] of [[made.core, 0.0105], [made.haze, 0.05]] as const) {
      const pos = mesh.geometry.getAttribute('position') as BufferAttribute;
      const col = mesh.geometry.getAttribute('color') as BufferAttribute;
      place(0, point);
      for (let i = 0; i <= last; i++) {
        place(Math.min(last, i + 1), ahead);
        if (i < last) {
          side.subVectors(ahead, point).cross(base.subVectors(eye, point)).normalize();
        }
        const end = i > MARK - 20 && i <= MARK;
        const w = wide * (end ? 1.35 : i > MARK ? 0.6 : 0.85);
        pos.setXYZ(i * 2, point.x + side.x * w, point.y + side.y * w, point.z + side.z * w);
        pos.setXYZ(i * 2 + 1, point.x - side.x * w, point.y - side.y * w, point.z - side.z * w);
        // Lavender while holding, white for the moment that decides it.
        const a = i > MARK ? 0.16 : MathUtils.lerp(0.25 + 0.75 * Math.min(1, i / 160), 1, end ? 1 : 0);
        const rgb = end ? [1, 1, 1] : [0.224, 0.274, 1];
        for (const v of [i * 2, i * 2 + 1]) col.setXYZW(v, rgb[0], rgb[1], rgb[2], a);
        point.copy(ahead);
      }
      pos.needsUpdate = col.needsUpdate = true;
      mesh.geometry.setDrawRange(0, last * 6);
    }

    place(last, point);
    head.current!.position.copy(point);
    head.current!.visible = c.t < MOMENT;

    // The mark, and one ring running out from it.
    const { mark } = attempts[pick];
    const since = c.t - MOMENT;
    hole.current!.visible = since >= 0;
    hole.current!.position.set(PAPER.x + mark.x * MM, PAPER.y + mark.y * MM, 0.02);
    ripple.current!.visible = since >= 0 && since < 0.36;
    ripple.current!.position.copy(hole.current!.position).setZ(0.022);
    ripple.current!.scale.setScalar(1 + since * 14);
    (ripple.current!.material as MeshBasicMaterial).opacity = Math.max(0, 1 - since / 0.36);

    // The sensor feels what the trace shows: speed in, tilt out.
    const i = Math.max(1, last);
    const vx = (path[i * 2] - path[i * 2 - 2]) * 0.09;
    const vy = (path[i * 2 + 1] - path[i * 2 - 1]) * 0.09;
    const s = sensor.current!;
    const live = c.playing ? 1 : 0;
    s.rotation.z = MathUtils.damp(s.rotation.z, 0.04 - vx * live, 14, dt);
    s.rotation.x = MathUtils.damp(s.rotation.x, 0.3 + vy * live, 14, dt);
    s.rotation.y = MathUtils.damp(s.rotation.y, 0.5 + vx * live * 0.7, 14, dt);
    s.position.set(SENSOR.x, SENSOR.y + Math.sin(state.clock.elapsedTime * 1.3) * 0.02, SENSOR.z);

    // Bluetooth, as it is: small packets with gaps between them.
    const list = packets.current!;
    for (let n = 0; n < 22; n++) {
      const k = 1 - ((n / 22 + c.t * 0.42) % 1);
      const j = Math.min(199, Math.floor(k * 200));
      const p = made.at[j];
      const w = c.playing ? Math.sin(k * Math.PI) * (1 - f) : 0;
      mat.makeScale(w || 1e-4, w || 1e-4, w || 1e-4).setPosition(p.x, p.y - 0.36 - Math.sin(k * Math.PI) * 0.12, p.z);
      list.setMatrixAt(n, mat);
    }
    list.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <group position={PAPER}>
        <mesh geometry={made.paper}>
          <meshStandardMaterial color="#b9b4a8" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0, 0.0095]}>
          <planeGeometry args={[169 * MM, 169 * MM]} />
          <meshStandardMaterial map={made.map} roughness={0.92} />
        </mesh>
        {/* A clip each side and the rail it hangs from. */}
        {[-0.7, 0.7].map((x) => (
          <mesh key={x} position={[x, 85 * MM + 0.02, 0]}>
            <boxGeometry args={[0.16, 0.13, 0.07]} />
            <meshStandardMaterial color="#17181f" metalness={0.8} roughness={0.35} />
          </mesh>
        ))}
        <mesh position={[0, 85 * MM + 0.1, -0.02]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.022, 0.022, 3, 16]} />
          <meshStandardMaterial color="#2a2c38" metalness={0.95} roughness={0.3} />
        </mesh>
      </group>

      <mesh ref={hole} visible={false}>
        <circleGeometry args={[0.046, 28]} />
        <meshBasicMaterial color="#050506" />
        <mesh position={[0, 0, 0.001]}>
          <ringGeometry args={[0.046, 0.06, 40]} />
          <meshBasicMaterial color="#aab3ff" toneMapped={false} />
        </mesh>
      </mesh>
      <mesh ref={ripple} visible={false}>
        <ringGeometry args={[0.042, 0.052, 40]} />
        <meshBasicMaterial color="#ffffff" transparent depthWrite={false} toneMapped={false} />
      </mesh>

      <group ref={sensor} scale={1.3}>
        <mesh geometry={made.body}>
          <meshStandardMaterial color="#2b2d3a" metalness={0.75} roughness={0.34} />
        </mesh>
        <mesh geometry={made.lid} position={[0, 0.128, 0]}>
          <meshStandardMaterial color="#4a4d60" metalness={0.9} roughness={0.28} />
        </mesh>
        <mesh position={[0.24, 0.146, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.022, 20]} />
          <meshBasicMaterial color="#aab3ff" toneMapped={false} />
        </mesh>
        {/* Its three axes. This is all an IMU knows. */}
        {([
          [[0.62, 0, 0], [0, 0, -Math.PI / 2]],
          [[0, 0.36, 0], [0, 0, 0]],
          [[0, 0, 0.5], [Math.PI / 2, 0, 0]],
        ] as [number[], number[]][]).map(([p, r], n) => (
          <group key={n} position={p as [number, number, number]} rotation={r as [number, number, number]}>
            <mesh>
              <cylinderGeometry args={[0.006, 0.006, 0.3, 8]} />
              <meshBasicMaterial color="#828fff" toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.17, 0]}>
              <coneGeometry args={[0.022, 0.06, 14]} />
              <meshBasicMaterial color="#828fff" toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>

      <instancedMesh ref={packets} args={[undefined, undefined, 22]} frustumCulled={false}>
        <boxGeometry args={[0.06, 0.028, 0.028]} />
        <meshBasicMaterial color="#828fff" toneMapped={false} transparent opacity={0.8} />
      </instancedMesh>
      <primitive object={made.haze} />
      <primitive object={made.core} />
      <mesh ref={head}>
        <sphereGeometry args={[0.034, 20, 14]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
    </>
  );
}

export default function AimTraceCanvas({ onReady, onLost, ...props }: SceneProps & Props) {
  return (
    <Stage onReady={onReady} onLost={onLost} tone={NeutralToneMapping} exposure={1.1} camera={{ fov: 24, position: [0, 0.7, 8] }}>
      <Studio lights={LIGHTS} ambient={0.06} />
      <Scene {...props} />
    </Stage>
  );
}
