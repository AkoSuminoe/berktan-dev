'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { MotionValue } from 'framer-motion';
import { MathUtils, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera } from 'three';
import Stage, { fromBlender, Studio, useModel, type Softbox } from '@/components/three/Stage';
import shots from '@/lib/laptop-shots.json';

/* The lights of scripts/blender/laptop.py, number for number. */
const LIGHTS: Softbox[] = [
  { at: [-2.6, 1.6, 5.2], look: [0, 0, 0.2], size: [4.6, 1.6], power: 190, color: [0.93, 0.95, 1] },
  { at: [4.6, 3.4, 2.2], look: [0, 0.3, 0.5], size: [0.7, 3.6], power: 210, color: [0.56, 0.62, 1] },
  { at: [-4.8, 0.4, 1.5], look: [0, 0, 0.3], size: [0.5, 3.4], power: 75, color: [0.62, 0.68, 1] },
  { at: [1.4, -5, 2.6], look: [0, 0, 0.4], size: [3.4, 1], power: 34, color: [0.9, 0.92, 1] },
  { at: [-5.2, -4.6, 3.2], look: [0, 0.3, -0.4], size: [1.6, 1.2], power: 125, color: [0.86, 0.89, 1] },
];

const LAYERS = Object.entries(shots.explode);
const RATIO = 16 / 9;
const MAX_TILT = MathUtils.degToRad(6);

function Laptop({ explode }: { explode: MotionValue<number> }) {
  const { scene } = useModel('/3d/laptop.glb');
  const invalidate = useThree((s) => s.invalidate);
  const group = useRef<Object3D>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const eased = useRef({ x: 0, y: 0, t: explode.get() });

  const parts = useMemo(() => {
    const rest = LAYERS.map(([name, by]) => {
      const node = scene.getObjectByName(name)!;
      node.userData.rest ??= node.position.y;
      return { node, by };
    });
    // The model is cached between visits; dress it once.
    if (!scene.userData.lit) scene.traverse((child) => {
      const material = (child as Mesh).material as MeshStandardMaterial | undefined;
      if (material?.name.startsWith('Key_')) material.emissiveIntensity = 3.5;
      if (material?.name.startsWith('Halo_')) material.emissiveIntensity = 3.2;
      // Cycles bounces this light off the neighbouring keys. Here it cannot, so
      // the strip fills the gap between them instead.
      if (/^Halo_.$/.test(child.name)) child.scale.multiplyScalar(1.1);
    });
    scene.userData.lit = true;
    return {
      rest,
      fans: ['FanL', 'FanR'].map((name) => scene.getObjectByName(name)!),
    };
  }, [scene]);

  useEffect(() => {
    const move = (event: PointerEvent) => {
      pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (event.clientY / window.innerHeight) * 2 - 1;
      invalidate();
    };
    window.addEventListener('pointermove', move, { passive: true });
    const stop = explode.on('change', () => invalidate());
    return () => {
      window.removeEventListener('pointermove', move);
      stop();
    };
  }, [explode, invalidate]);

  useFrame(({ camera, size }, delta) => {
    const now = eased.current;
    const step = Math.min(delta, 0.05);
    const goal = explode.get();
    now.t = MathUtils.damp(now.t, goal, 9, step);
    now.x = MathUtils.damp(now.x, pointer.current.x, 5, step);
    now.y = MathUtils.damp(now.y, pointer.current.y, 5, step);

    parts.rest.forEach(({ node, by }) => {
      node.position.y = node.userData.rest + by * now.t;
    });
    parts.fans.forEach((fan, i) => {
      fan.rotation.y += (i ? -1 : 1) * now.t * step * 14;
    });
    group.current!.rotation.set(now.y * MAX_TILT * 0.5, now.x * MAX_TILT, 0);

    // Same framing as the still: a 16:9 picture covering the box, pinned to
    // the right while the copy is beside it and centred once it is alone.
    const cam = camera as PerspectiveCamera;
    const mix = (key: 'from' | 'to') =>
      shots.hero[key].map((v, i) => MathUtils.lerp(v, shots.open[key][i], now.t));
    cam.position.set(...fromBlender(mix('from')));
    cam.lookAt(...fromBlender(mix('to')));
    cam.fov = MathUtils.lerp(shots.hero.fov, shots.open.fov, now.t);
    cam.aspect = RATIO;
    const w = Math.max(size.width, size.height * RATIO);
    const h = w / RATIO;
    cam.setViewOffset(
      w,
      h,
      (w - size.width) * MathUtils.lerp(1, 0.5, now.t),
      (h - size.height) / 2,
      size.width,
      size.height
    );

    const moving =
      Math.abs(now.t - goal) +
        Math.abs(now.x - pointer.current.x) +
        Math.abs(now.y - pointer.current.y) >
      0.002;
    // Fans keep turning while the machine is open; otherwise draw only when
    // something changed.
    if (moving || now.t > 0.05) invalidate();
  });

  return (
    <group ref={group}>
      <primitive object={scene} />
    </group>
  );
}

export default function LaptopCanvas({
  explode,
  onReady,
  onLost,
}: {
  explode: MotionValue<number>;
  onReady: () => void;
  onLost: () => void;
}) {
  return (
    <Stage live={false} onReady={onReady} onLost={onLost} exposure={1.05}>
      <Studio lights={LIGHTS} />
      <Laptop explode={explode} />
    </Stage>
  );
}
