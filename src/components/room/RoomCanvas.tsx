'use client';

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import {
  AmbientLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PointLight,
  Raycaster,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  DirectionalLight,
  type Object3D,
  type Texture,
} from 'three';
import Stage, { useRelease, fromBlender, useModel } from '@/components/three/Stage';
import { Bench } from './bench';
import { Blue } from './blue';
import { Court } from './court';
import { Guitar } from './guitar';
import { onLevel, type Corner, type Press } from './parts';
import { Pool } from './pool';
import { Shelf } from './shelf';
import { Tennis } from './tennis';
import { overview, stations, type Shot, type StationId } from './stations';

const MODEL = '/3d/room.glb';
const LIGHT = '/3d/room-light.webp';
/** scripts/blender/lightmap.py divides by this to fit eight bits. */
const LIGHT_SCALE = 6;

export type RoomHandle = { act: (id: string, value?: number | string) => void };

type Props = {
  station: StationId | null;
  onPick: (id: StationId) => void;
  onSay: (text: string) => void;
  tags: RefObject<Map<StationId, HTMLElement>>;
  handle: RefObject<RoomHandle | null>;
};

/*
 * The room itself is one mesh that carries its own light, painted on in
 * Blender, so it costs almost nothing to draw. Real lights only touch what
 * moves: the two figures and the things they play with.
 */
function dress(scene: Object3D, light: Texture) {
  light.flipY = false;
  light.channel = 1;
  light.colorSpace = SRGBColorSpace;
  light.anisotropy = 4;
  const made = new Map<string, MeshBasicMaterial>();
  scene.getObjectByName('Static')!.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const from = mesh.material as MeshStandardMaterial;
    let mat = made.get(from.uuid);
    if (!mat) {
      const glows = from.emissive.getHex() !== 0;
      mat = new MeshBasicMaterial({ side: from.side });
      if (glows) mat.color.copy(from.emissive).multiplyScalar(from.emissiveIntensity * 0.4);
      else {
        mat.color.copy(from.color);
        mat.map = from.map;
        if (mat.map) mat.map.anisotropy = 8;
        mat.lightMap = light;
        mat.lightMapIntensity = LIGHT_SCALE * Math.PI;
      }
      made.set(from.uuid, mat);
    }
    mesh.material = mat;
  });
}

function lights(scene: Object3D) {
  const all: [number[], number, number][] = [
    [[-3.0, -0.6, 2.5], 0xffc48f, 15],
    [[-1.2, 1.9, 2.3], 0xffd2a6, 5],
    [[-4.4, -1.0, 1.35], 0xffcf9c, 0.7],
    [[-1.45, -1.3, 2.3], 0xffc48f, 6],
    [[6.6, 1.6, 3.4], 0xe2eaff, 34],
    [[4.2, -3.6, 3.2], 0xc6d2ff, 34],
  ];
  for (const [at, colour, power] of all) {
    const lamp = new PointLight(colour, power, 9, 2);
    lamp.position.set(...fromBlender(at));
    scene.add(lamp);
  }
  scene.add(new AmbientLight(0xbfc4e0, 0.45));
  const front = new DirectionalLight(0xdfe4ff, 0.5);
  front.position.set(0.5, 5, 9);
  scene.add(front);
}

const ndc = new Vector2();
const spot = new Vector3();

function Scene({ station, onPick, onSay, tags, handle }: Props) {
  const gltf = useModel(MODEL);
  const light = useLoader(TextureLoader, LIGHT);
  useRelease(light);
  const { gl, camera, size } = useThree();
  const say = useRef(onSay);
  say.current = onSay;
  const pick = useRef(onPick);
  pick.current = onPick;
  const now = useRef(station);
  const ray = useMemo(() => new Raycaster(), []);

  const { scene, corners } = useMemo(() => {
    const scene = gltf.scene.clone(true);
    dress(scene, light);
    lights(scene);
    scene.updateMatrixWorld(true);
    const kit = { scene, say: (text: string) => say.current(text) };
    const blue = new Blue(scene);
    const court = new Court(kit, blue);
    const corners: Record<StationId, Corner> = {
      guitar: new Guitar(kit),
      basketball: court,
      'table-tennis': new Tennis(kit, blue, court),
      billiards: new Pool(kit),
      soldering: new Bench(kit),
      anime: new Shelf(kit),
    };
    return { scene, corners };
  }, [gltf, light]);

  useEffect(() => {
    const was = now.current;
    now.current = station;
    if (was && was !== station) corners[was].leave?.();
    say.current('');
    if (station) corners[station].enter?.();
  }, [station, corners]);

  useEffect(() => {
    handle.current = {
      act: (id, value) => {
        if (now.current) corners[now.current].act?.(id, value);
      },
    };
    return () => {
      handle.current = null;
    };
  }, [corners, handle]);

  // One set of listeners; whichever corner is open gets the pointer.
  const mouse = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const el = gl.domElement;
    let from: { x: number; y: number } | null = null;
    const send = (kind: Press) => (ev: PointerEvent) => {
      if (!ev.isPrimary) return;
      const box = el.getBoundingClientRect();
      ndc.set(((ev.clientX - box.left) / box.width) * 2 - 1, 1 - ((ev.clientY - box.top) / box.height) * 2);
      if (ev.pointerType === 'mouse') mouse.current = { x: ndc.x, y: ndc.y };
      ray.setFromCamera(ndc, camera);
      const id = now.current;
      if (id) {
        if (kind === 'down') el.setPointerCapture(ev.pointerId);
        corners[id].press?.(kind, ray, ndc.x, ndc.y);
        return;
      }
      if (kind === 'down') from = { x: ev.clientX, y: ev.clientY };
      if (kind === 'up' && from && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < 8) {
        // Anywhere on the floor counts as the nearest corner.
        if (onLevel(ray, 0.6, spot)) {
          const near = stations
            .map((s) => ({ id: s.id, d: Math.hypot(s.tag[0] - spot.x, -s.tag[1] - spot.z) }))
            .sort((a, b) => a.d - b.d)[0];
          if (near.d < 2.2) pick.current(near.id);
        }
      }
    };
    const on = {
      pointerdown: send('down'),
      pointermove: send('move'),
      pointerup: send('up'),
      pointercancel: send('leave'),
      pointerleave: send('leave'),
    };
    for (const [name, fn] of Object.entries(on)) el.addEventListener(name, fn as EventListener);
    return () => {
      for (const [name, fn] of Object.entries(on)) el.removeEventListener(name, fn as EventListener);
    };
  }, [gl, camera, ray, corners]);

  // The camera is a spring to wherever it was last told to be.
  const rig = useRef({ pose: poseOf(overview), speed: new Array(7).fill(0), lean: { x: 0, y: 0 } });
  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const time = state.clock.elapsedTime;
    const id = now.current;
    const goal = poseOf(id ? stations.find((s) => s.id === id)! : overview);
    const { pose, speed, lean } = rig.current;
    const w = 4.6;
    for (let i = 0; i < 7; i++) {
      // Critically damped: arrives without a wobble, and can be redirected.
      const j = speed[i] + w * (pose[i] - goal[i]);
      const e = Math.exp(-w * dt);
      const x = (pose[i] - goal[i] + j * dt) * e;
      speed[i] = (speed[i] - w * j * dt) * e;
      pose[i] = goal[i] + x;
    }
    const k = 1 - Math.exp(-4 * dt);
    lean.x += (mouse.current.x - lean.x) * k;
    lean.y += (mouse.current.y - lean.y) * k;
    const cam = camera as PerspectiveCamera;
    const far = Math.hypot(pose[0] - pose[3], pose[1] - pose[4], pose[2] - pose[5]) * (id ? 0.012 : 0.035);
    cam.position.set(pose[0] + lean.x * far, pose[1] + lean.y * far * 0.5, pose[2]);
    cam.lookAt(pose[3], pose[4], pose[5]);
    const aspect = size.width / size.height;
    cam.fov = (2 * Math.atan(Math.tan((pose[6] * Math.PI) / 360) / aspect) * 180) / Math.PI;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    for (const s of stations) corners[s.id].update(dt, time, s.id === id);

    if (!id) {
      for (const s of stations) {
        const el = tags.current?.get(s.id);
        if (!el) continue;
        spot.set(...fromBlender(s.tag)).project(cam);
        el.style.transform = `translate(${((spot.x + 1) / 2) * size.width}px, ${((1 - spot.y) / 2) * size.height}px) translate(-50%, -100%)`;
      }
    }
  });

  return <primitive object={scene} />;
}

const poseOf = (shot: Shot) => [...fromBlender(shot.at), ...fromBlender(shot.to), shot.fov];

export default function RoomCanvas({
  onReady,
  onLost,
  ...props
}: Props & { onReady: () => void; onLost: () => void }) {
  return (
    <Stage
      onReady={onReady}
      onLost={onLost}
      exposure={1}
      tone={NeutralToneMapping}
      camera={{ position: fromBlender(overview.at), fov: 26, near: 0.05, far: 60 }}
    >
      <Scene {...props} />
    </Stage>
  );
}

