'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  Object3D,
  PerspectiveCamera,
  PointLight,
  ShaderMaterial,
  Vector3,
} from 'three';
import Stage, { fromBlender, Studio, useModel, type Softbox } from '@/components/three/Stage';
import { pcParts } from '@/lib/pc-parts';

/* The lights of scripts/blender/pc.py. */
const LIGHTS: Softbox[] = [
  { at: [-2.5, -7, 7], look: [0, 0, 2.2], size: [4, 2], power: 800, color: [0.93, 0.95, 1] },
  { at: [6, 1.5, 5], look: [0, 0, 2.4], size: [1, 4], power: 420, color: [0.56, 0.62, 1] },
  { at: [3, -8, 1.5], look: [0, 0, 2], size: [3, 2], power: 260, color: [1, 1, 1] },
];

const v = (p: number[]) => new Vector3(...fromBlender(p));
const SHUT = { at: v([3.6, -10.9, 3.6]), to: v([0.05, 0, 2.25]) };
const OPEN = { at: v([4.4, -16.2, 4.4]), to: v([0.05, -0.8, 2.55]) };
/* Order the lights come up in, and how long after the button. */
const WAKE: [RegExp, number][] = [
  [/^Case/, 0.05],
  [/^Board/, 0.25],
  [/^Ram/, 0.5],
  [/^Cooler/, 0.8],
  [/^Gpu/, 1.1],
  [/^Fans/, 1.35],
];
const GLASS = { Glass: [0, -7, 0], Front: [5, 0, 0] } as Record<string, number[]>;

export type Mood = 'lavender' | 'ice' | 'sunset' | 'spectrum';
const MOODS: Record<Exclude<Mood, 'spectrum'>, number[]> = {
  lavender: [0x6f7dff, 0x6f7dff],
  ice: [0x5fd0ff, 0xcfe9ff],
  sunset: [0xff5f3c, 0xff9a4a],
};

/*
 * Air, as a drawing. Every speck runs along its own curve: in under the case,
 * up through the floor fans, past the card, out through the radiator or the
 * back. The curve is worked out in the shader, so a thousand cost one call.
 */
const airVertex = /* glsl */ `
attribute vec3 a; attribute vec3 b; attribute vec3 c; attribute vec3 d;
attribute vec2 own;
uniform float uTime, uShow, uScale;
varying float vHeat;
varying float vShow;
void main() {
  float t = fract(own.x + uTime * (0.8 + own.y * 0.5));
  float s = 1.0 - t;
  vec3 p = s*s*s*a + 3.0*s*s*t*b + 3.0*s*t*t*c + t*t*t*d;
  p += 0.035 * sin(vec3(1.0, 1.7, 2.3) * (t * 9.0 + own.x * 40.0));
  vHeat = smoothstep(0.38, 0.72, t);
  vShow = uShow * smoothstep(0.0, 0.14, t) * (1.0 - smoothstep(0.78, 1.0, t));
  vec4 at = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * at;
  gl_PointSize = uScale * (0.045 + 0.035 * own.y) / -at.z;
}`;
const airFragment = /* glsl */ `
varying float vHeat;
varying float vShow;
void main() {
  float k = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0);
  gl_FragColor = vec4(mix(vec3(0.3, 0.62, 1.0), vec3(1.0, 0.36, 0.12), vHeat), k * vShow);
}`;

function makeAir() {
  const COUNT = 1100;
  const at = { a: [] as number[], b: [] as number[], c: [] as number[], d: [] as number[], own: [] as number[] };
  const put = (list: number[], x: number, y: number, z: number) => list.push(...fromBlender([x, y, z]));
  const r = (from: number, to: number) => from + Math.random() * (to - from);
  for (let i = 0; i < COUNT; i++) {
    const fan = Math.random() < 0.5 ? -0.75 : 0.75;
    const y = r(-0.7, 0.5);
    put(at.a, fan * r(2.2, 4.8), r(-3.4, 0.6), r(-0.05, 0.35));
    put(at.b, fan + r(-0.5, 0.5), y, r(-1.2, 0.2));
    if (Math.random() < 0.76) {
      put(at.c, fan * 0.7 + r(-0.5, 0.5), y - 0.2, r(2.6, 3.8));
      put(at.d, r(-1.9, 1.9), r(-0.7, 0.7), r(6, 7.6));
    } else {
      put(at.c, r(-0.6, 0), y, r(3, 4));
      put(at.d, r(-5, -3.6), y, r(3.2, 4.6));
    }
    at.own.push(Math.random(), Math.random());
  }
  const g = new BufferGeometry();
  for (const k of ['a', 'b', 'c', 'd'] as const) g.setAttribute(k, new BufferAttribute(new Float32Array(at[k]), 3));
  g.setAttribute('own', new BufferAttribute(new Float32Array(at.own), 2));
  // Points need a position to be counted; the shader never reads it.
  g.setAttribute('position', g.getAttribute('a'));
  return g;
}

/* The lights on the wall behind and on the desk underneath. */
const washVertex = 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const washFragment = /* glsl */ `
uniform vec3 uA, uB;
uniform float uLit;
varying vec2 vUv;
void main() {
  float d = max(0.0, 1.0 - length(vUv));
  gl_FragColor = vec4(mix(uA, uB, smoothstep(-0.5, 0.5, vUv.x)), d * d * uLit);
  #include <colorspace_fragment>
}`;

type Props = {
  mood: Mood;
  air: boolean;
  on: boolean;
  open: boolean;
  picked: string | null;
  onPick: (id: string) => void;
};

function Pc({ on, open, picked, onPick, mood, air }: Props) {
  const { scene } = useModel('/3d/pc.glb');
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const root = useRef<Object3D>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const now = useRef({ x: 0, y: 0, since: 0, spin: 0, eye: SHUT.at.clone(), look: SHUT.to.clone() });
  const wasOn = useRef(false);
  const gl = useThree((s) => s.gl);
  const tint = useRef([new Color(MOODS.lavender[0]), new Color(MOODS.lavender[1])]);
  const mix = useRef(new Color());

  const effects = useMemo(
    () => ({
      air: makeAir(),
      airMat: new ShaderMaterial({ vertexShader: airVertex, fragmentShader: airFragment, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: { value: 0 }, uShow: { value: 0 }, uScale: { value: 1 } } }),
      wash: new ShaderMaterial({ vertexShader: washVertex, fragmentShader: washFragment, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, uniforms: { uA: { value: new Color() }, uB: { value: new Color() }, uLit: { value: 0 } } }),
    }),
    []
  );
  useEffect(() => () => Object.values(effects).forEach((e) => e.dispose()), [effects]);

  const kit = useMemo(() => {
    const model = scene.clone(true);
    const parts = pcParts
      .filter((p) => p.node)
      .map((p) => {
        const node = model.getObjectByName(p.node!)!;
        node.userData.part = p.id;
        return { id: p.id, node, rest: node.position.clone(), by: v(p.out!), turn: MathUtils.degToRad(p.turn ?? 0), t: 0 };
      });
    model.getObjectByName('Board')!.userData.part = 'board';
    model.getObjectByName('Case')!.userData.part = 'case';
    const leds: { material: MeshStandardMaterial; after: number; side: number }[] = [];
    const fans: Object3D[] = [];
    const glass = Object.entries(GLASS).map(([name, by]) => {
      const node = model.getObjectByName(name)!;
      const material = new MeshPhysicalMaterial({
        color: new Color(0.6, 0.65, 0.8),
        transparent: true,
        opacity: 0.07,
        roughness: 0.08,
        depthWrite: false,
      });
      node.traverse((c) => {
        if ((c as Mesh).isMesh) {
          (c as Mesh).material = material;
          c.raycast = () => {};
        }
      });
      return { node, material, rest: node.position.clone(), by: v(by), t: 0 };
    });
    model.traverse((child) => {
      if (/^Fan_\d+$/.test(child.name)) fans.push(child);
      const mesh = child as Mesh;
      if (!mesh.isMesh) return;
      const material = mesh.material as MeshStandardMaterial;
      if (material.name === 'Led') {
        const own = material.clone();
        own.emissive.set(0x6f7dff);
        own.emissiveIntensity = 0;
        own.color.set(0x1a1b22);
        mesh.material = own;
        let up: Object3D | null = child;
        while (up && !up.userData.part) up = up.parent;
        const name = up?.name ?? child.name;
        leds.push({ material: own, after: WAKE.find(([re]) => re.test(name))?.[1] ?? 0.3, side: (leds.length % 5) / 4 });
      } else if (mesh.castShadow === false && material.name !== 'Glass') {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    return { model, parts, leds, fans, glass };
  }, [scene]);

  const glow = useRef<(PointLight | null)[]>([]);

  useEffect(() => {
    invalidate();
  }, [on, open, picked, size, mood, air, invalidate]);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
      invalidate();
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, [invalidate]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const n = now.current;
    let busy = 0;
    const ease = (from: number, to: number, k: number) => {
      const next = MathUtils.damp(from, to, k, dt);
      busy += Math.abs(to - next);
      return next;
    };

    if (on !== wasOn.current) {
      wasOn.current = on;
      n.since = 0;
    }
    n.since += dt;

    n.x = ease(n.x, pointer.current.x, 5);
    n.y = ease(n.y, pointer.current.y, 5);
    root.current!.rotation.set(n.y * 0.05, n.x * 0.16, 0);

    kit.parts.forEach((p, i) => {
      // Taken apart, they leave one after another; picked, only the one.
      const goal = open || picked === p.id ? 1 : 0;
      p.t = ease(p.t, goal, open ? 5.5 - i * 0.4 : 7);
      p.node.position.copy(p.rest).addScaledVector(p.by, p.t);
      if (p.turn) p.node.rotation.x = p.turn * MathUtils.smoothstep(p.t, 0.35, 1);
    });
    const off = open || (picked !== null && picked !== 'case');
    for (const g of kit.glass) {
      g.t = ease(g.t, off ? 1 : 0, 6);
      g.node.position.copy(g.rest).addScaledVector(g.by, g.t);
      g.material.opacity = 0.07 * (1 - g.t);
      g.node.visible = g.t < 0.97;
    }

    // The colours walk to the next mood; the spectrum never stops walking.
    const [ta, tb] = tint.current;
    if (mood === 'spectrum') {
      const h = (performance.now() / 9000) % 1;
      const k = 1 - Math.exp(-5 * dt);
      ta.lerp(mix.current.setHSL(h, 0.9, 0.6), k);
      tb.lerp(mix.current.setHSL((h + 0.28) % 1, 0.9, 0.6), k);
      if (on) busy = 1;
    } else {
      [ta, tb].forEach((c, i) => {
        mix.current.set(MOODS[mood][i]);
        busy += Math.abs(c.r - mix.current.r) + Math.abs(c.g - mix.current.g) + Math.abs(c.b - mix.current.b);
        c.lerp(mix.current, 1 - Math.exp(-5 * dt));
      });
    }

    let lit = 0;
    for (const led of kit.leds) {
      led.material.emissive.lerpColors(ta, tb, led.side);
      const up = on && n.since > led.after;
      if (on && !up) busy = 1;
      // One flicker as it catches, like the real thing.
      const flick = up && n.since < led.after + 0.12 ? 0.25 : 1;
      led.material.emissiveIntensity = ease(led.material.emissiveIntensity, up ? 5.5 * flick : 0, up ? 14 : 8);
      lit += led.material.emissiveIntensity / 5.5 / kit.leds.length;
    }
    glow.current.forEach((light, i) => {
      if (!light) return;
      light.intensity = lit * [16, 10, 9][i];
      light.color.lerpColors(ta, tb, i / 2);
    });
    effects.wash.uniforms.uA.value.copy(ta);
    effects.wash.uniforms.uB.value.copy(tb);
    effects.wash.uniforms.uLit.value = lit * 0.34;

    n.spin = ease(n.spin, on ? 11 : 0, on ? 1.3 : 0.7);
    kit.fans.forEach((fan, i) => fan.rotateY(-dt * n.spin * (i % 2 ? 1 : 0.93)));
    if (n.spin > 0.05) busy = 1;
    const u = effects.airMat.uniforms;
    u.uShow.value = ease(u.uShow.value, air && !open ? Math.min(1, n.spin / 8) : 0, 5);
    u.uTime.value += (dt * n.spin) / 11 * 0.42;

    const goal = open ? OPEN : SHUT;
    const part = pcParts.find((p) => p.id === picked);
    const at = goal.at.clone();
    const to = goal.to.clone();
    if (part && !open) {
      to.lerp(v(part.near), 0.4);
      at.lerp(to, part.id === 'gpu' ? 0 : 0.12);
    }
    n.eye.set(ease(n.eye.x, at.x, 4), ease(n.eye.y, at.y, 4), ease(n.eye.z, at.z, 4));
    n.look.set(ease(n.look.x, to.x, 4), ease(n.look.y, to.y, 4), ease(n.look.z, to.z, 4));
    camera.position.copy(n.eye);
    camera.lookAt(n.look);
    // Framed for 3:2; anything narrower backs the lens off instead of cropping.
    const aspect = size.width / size.height;
    const half = Math.tan(MathUtils.degToRad(14)) * Math.max(1, 1.2 / aspect);
    camera.fov = MathUtils.radToDeg(Math.atan(half)) * 2;
    camera.updateProjectionMatrix();
    u.uScale.value = (size.height * gl.getPixelRatio()) / (2 * half);

    if (busy > 0.002) invalidate();
  });

  const partOf = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    let o: Object3D | null = e.object;
    while (o && !o.userData.part) o = o.parent;
    return o?.userData.part as string | undefined;
  };

  return (
    <group ref={root}>
      <primitive
        object={kit.model}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          const id = partOf(e);
          if (id && e.delta < 6) onPick(id);
        }}
      />
      <mesh position={fromBlender([0, 3.2, 2.6])} material={effects.wash} renderOrder={-2}>
        <planeGeometry args={[15, 11]} />
      </mesh>
      <mesh position={fromBlender([0, -0.4, -0.06])} rotation-x={-Math.PI / 2} material={effects.wash} renderOrder={-1}>
        <planeGeometry args={[11, 7]} />
      </mesh>
      <points geometry={effects.air} material={effects.airMat} frustumCulled={false} renderOrder={5} />
      {[
        [-0.6, -0.95, 2.6],
        [0.9, -0.9, 1.0],
        [0.8, -0.8, 3.2],
      ].map((p, i) => (
        <pointLight
          key={i}
          ref={(l) => {
            glow.current[i] = l;
          }}
          position={fromBlender(p)}
          color={0x7583ff}
          intensity={0}
          distance={6}
          decay={2}
        />
      ))}
    </group>
  );
}

export default function PcCanvas({
  onReady,
  onLost,
  ...props
}: Props & { onReady: () => void; onLost: () => void }) {
  return (
    <Stage
      live={false}
      onReady={onReady}
      onLost={onLost}
      tone={NeutralToneMapping}
      exposure={1.15}
      shadows="percentage"
      camera={{ fov: 28, near: 1, far: 60 }}
    >
      <Studio lights={LIGHTS} ambient={0.05} />
      <directionalLight
        castShadow
        position={fromBlender([-3, -7.5, 8.5])}
        intensity={1.1}
        color={0xe6ebff}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={6}
        shadow-camera-bottom={-5}
        shadow-camera-far={30}
        shadow-bias={-0.0006}
        shadow-normalBias={0.02}
      />
      <Pc {...props} />
    </Stage>
  );
}
