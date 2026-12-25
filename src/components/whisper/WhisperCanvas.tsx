'use client';

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  CanvasTexture,
  Color,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  Object3D,
  SRGBColorSpace,
} from 'three';
import Stage, { fromBlender, Studio, useModel, type Softbox } from '@/components/three/Stage';
import type { SceneProps } from '@/components/three/SceneFrame';
import type { Activity } from './SubtitleDemo';

const LIGHTS: Softbox[] = [
  { at: [-2.6, 1.6, 5.2], look: [0, 0, 0.2], size: [4.6, 1.6], power: 260, color: [0.93, 0.95, 1] },
  { at: [4.6, 3.4, 2.2], look: [0, 0.3, 0.3], size: [0.7, 3.6], power: 260, color: [0.56, 0.62, 1] },
  { at: [1.4, -5, 2.6], look: [0, 0, 0.2], size: [3.4, 1], power: 80, color: [0.9, 0.92, 1] },
];

const BARS = 64;
const FROM = -5.4;
const INTO = -0.35;
/* What comes out the other side. They describe the tool, not a visitor's file. */
const CUES = [
  ['00:01', 'Drop in a video.'],
  ['00:03', 'The laptop listens.'],
  ['00:06', 'Every line gets its time.'],
  ['00:09', 'Out comes an SRT.'],
];
const BLOCKS = CUES.length;

/* One subtitle, drawn once at twice the size it is seen at. */
function cue([time, text]: string[]) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 208;
  const g = canvas.getContext('2d')!;
  const family = getComputedStyle(document.body).fontFamily;
  g.fillStyle = 'rgba(30,32,46,0.94)';
  g.strokeStyle = 'rgba(150,160,255,0.5)';
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(4, 4, 632, 200, 52);
  g.fill();
  g.stroke();
  g.fillStyle = '#929dff';
  g.font = `600 36px ${family}`;
  g.fillText(time, 48, 78);
  g.fillStyle = '#f5f5f7';
  g.font = `600 48px ${family}`;
  g.fillText(text, 48, 148, 548);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/* How hard each phase works the machine: the fans and the wave follow this. */
const EFFORT = { idle: 0.42, uploading: 0.45, working: 1, done: 0.2, error: 0.05 } as const;

function Machine({ activity }: { activity: RefObject<Activity> }) {
  const { scene } = useModel('/3d/laptop.glb');
  const bars = useRef<InstancedMesh>(null);
  const blocks = useRef<Group>(null);
  const now = useRef({ effort: 0.42, wave: 0, feed: 0, sent: 1 });
  const dummy = useMemo(() => new Object3D(), []);
  const dim = useMemo(() => new Color(0x2a2c3d), []);
  const lit = useMemo(() => new Color(0x8f9bff), []);
  const mix = useMemo(() => new Color(), []);

  const machine = useMemo(() => {
    const model = scene.clone(true);
    // Opened up: only the half with the work in it.
    model.getObjectByName('Lid')!.visible = false;
    model.getObjectByName('Deck')!.visible = false;
    return { model, fans: ['FanL', 'FanR'].map((n) => model.getObjectByName(n)!) };
  }, [scene]);

  const cues = useMemo(() => CUES.map(cue), []);
  useEffect(() => () => cues.forEach((map) => map.dispose()), [cues]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const n = now.current;
    const { phase, progress } = activity.current;
    n.effort = MathUtils.damp(n.effort, EFFORT[phase], 2.2, dt);
    n.wave += dt * (0.5 + n.effort * 2.4);
    n.feed += dt * (0.05 + n.effort * 0.22);
    // While a file is going up, the wave is lit exactly as far as it has got.
    n.sent = MathUtils.damp(n.sent, phase === 'uploading' ? progress : 1, 7, dt);

    machine.fans.forEach((fan, i) => {
      fan.rotation.y += (i ? -1 : 1) * dt * (0.8 + n.effort * 17);
    });

    const mesh = bars.current!;
    for (let i = 0; i < BARS; i++) {
      const f = i / (BARS - 1);
      const p = f * 9 - n.wave * 2.6;
      const voice = Math.abs(Math.sin(p) * 0.55 + Math.sin(p * 2.7 + 1) * 0.3 + Math.sin(p * 6.1) * 0.15);
      const ends = Math.min(1, f * 6) * Math.min(1, (1 - f) * 5);
      const h = 0.05 + voice * (0.35 + n.effort * 0.75) * ends;
      dummy.position.set(MathUtils.lerp(FROM, INTO, f), 0.72 - f * f * 0.32, -0.1);
      dummy.scale.set(0.045, h, 0.045);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, mix.lerpColors(dim, lit, MathUtils.smoothstep(n.sent - f, -0.02, 0.03) * (0.35 + 0.65 * f)));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;

    blocks.current!.children.forEach((block, i) => {
      const t = (n.feed + i / BLOCKS) % 1;
      const out = MathUtils.smoothstep(t, 0, 0.18);
      block.position.set(MathUtils.lerp(0.4, 6.6, t), 0.45 + out * 0.42 + Math.sin(t * 5) * 0.05, 0.1 + t * 0.5);
      block.scale.setScalar(0.35 + 0.65 * out);
      block.rotation.set(-0.5, -0.12, 0);
      const seen = Math.min(MathUtils.smoothstep(t, 0.02, 0.16), 1 - MathUtils.smoothstep(t, 0.74, 0.95));
      ((block as Mesh).material as MeshBasicMaterial).opacity = seen;
    });
  });

  return (
    <>
      <primitive object={machine.model} />
      <instancedMesh ref={bars} args={[undefined, undefined, BARS]} frustumCulled={false}>
        <capsuleGeometry args={[0.5, 1, 4, 10]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <group ref={blocks}>
        {cues.map((map, i) => (
          <mesh key={i} renderOrder={1}>
            <planeGeometry args={[1.75, 0.57]} />
            <meshBasicMaterial transparent map={map} depthWrite={false} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <pointLight position={[0, 0.9, 0]} color={0x828fff} intensity={3} distance={4} />
    </>
  );
}

function Aim() {
  const camera = useThree((s) => s.camera);
  useEffect(() => camera.lookAt(...fromBlender([0.1, 0.1, 0.3])), [camera]);
  return null;
}

export default function WhisperCanvas({
  activity,
  ...props
}: SceneProps & { activity: RefObject<Activity> }) {
  return (
    <Stage {...props} tone={NeutralToneMapping} exposure={1.15} camera={{ position: fromBlender([0.5, -6.9, 5.6]), fov: 25 }}>
      <Studio lights={LIGHTS} ambient={0.05} />
      <Aim />
      <Machine activity={activity} />
    </Stage>
  );
}
