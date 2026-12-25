'use client';

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { DoubleSide, Group, PlaneGeometry, SRGBColorSpace, ShaderMaterial, TextureLoader, Vector2, Vector4 } from 'three';
import Stage, { useRelease } from '@/components/three/Stage';
import type { SceneProps } from '@/components/three/SceneFrame';
import sheet from '@/lib/cv-sheet.webp';
import type { Desk } from './desk';

const H = Math.SQRT2;

/*
 * One sheet of A4. The bend is worked out in the vertex shader, so it costs
 * nothing on the main thread: the page sags along its length, a corner lifts,
 * and fast scrolling sends a wave through it.
 */
const vertex = /* glsl */ `
uniform float uTime, uGust, uDrop;
uniform vec2 uLean;
varying vec2 vUv;
varying vec3 vNormal2;
varying vec3 vAt;

vec3 bend(vec2 p) {
  float x = p.x, y = p.y;
  float z = 0.11 * sin((y + 0.35) * 2.4) - 0.05 * x * x;
  // The corner nearest the reader never lies flat.
  float c = max(0.0, x * 0.8 - y * 0.75 - 0.42);
  z += c * c * (2.6 + 0.18 * sin(uTime * 0.9));
  float d = max(0.0, -x * 0.7 + y * 0.8 - 0.62);
  z += d * d * 1.3;
  z += 0.012 * sin(uTime * 0.8 + y * 3.0 + x * 1.4);
  z += uGust * 0.09 * sin(y * 5.0 - uTime * 7.0);
  // Falls in rolled, and unrolls as it lands.
  z += uDrop * (0.55 * y * y + 0.2 * x);
  z += uLean.x * x * abs(x) * 0.1;
  return vec3(x, y, z);
}

void main() {
  vUv = uv;
  vec2 p = position.xy;
  vec3 a = bend(p);
  vec3 u = bend(p + vec2(0.01, 0.0)) - a;
  vec3 v = bend(p + vec2(0.0, 0.01)) - a;
  vNormal2 = normalize(normalMatrix * cross(u, v));
  vec4 at = modelViewMatrix * vec4(a, 1.0);
  vAt = at.xyz;
  gl_Position = projectionMatrix * at;
}`;

const fragment = /* glsl */ `
uniform sampler2D uPage;
uniform vec4 uMark;
varying vec2 vUv;
varying vec3 vNormal2;
varying vec3 vAt;

void main() {
  vec3 n = normalize(vNormal2) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 ink = gl_FrontFacing ? texture2D(uPage, vUv).rgb : vec3(0.86);
  if (gl_FrontFacing) {
    // A highlighter over the entry being read, with a bar in the margin.
    float down = 1.0 - vUv.y;
    float band = smoothstep(uMark.x - 0.006, uMark.x, down) * (1.0 - smoothstep(uMark.y, uMark.y + 0.006, down));
    float side = smoothstep(0.03, 0.045, vUv.x) * (1.0 - smoothstep(0.955, 0.97, vUv.x));
    ink = mix(ink, ink * vec3(0.52, 0.56, 1.0), band * side * uMark.z);
    float bar = step(0.03, vUv.x) * step(vUv.x, 0.04);
    ink = mix(ink, vec3(0.2, 0.25, 1.0), band * bar * uMark.z);
  }
  vec3 lamp = normalize(vec3(-0.55, 0.75, 0.75));
  vec3 rim = normalize(vec3(0.9, -0.2, 0.25));
  float key = max(0.0, dot(n, lamp));
  float edge = pow(max(0.0, dot(n, rim)), 3.0);
  vec3 light = vec3(0.05, 0.05, 0.075) + key * key * vec3(0.98, 0.95, 0.92) + edge * vec3(0.16, 0.19, 0.5);
  vec3 view = normalize(-vAt);
  float sheen = pow(max(0.0, dot(n, normalize(lamp + view))), 24.0) * 0.07;
  gl_FragColor = vec4(ink * light + sheen, 1.0);
  #include <colorspace_fragment>
}`;

function Sheet({ desk }: { desk: RefObject<Desk> }) {
  const group = useRef<Group>(null);
  const page = useLoader(TextureLoader, sheet.src);
  useRelease(page);
  const gl = useThree((s) => s.gl);
  const pointer = useRef(new Vector2());
  const last = useRef({ y: 0, gust: 0, drop: 1, open: 0, first: true });

  const [geometry, material] = useMemo(() => {
    page.colorSpace = SRGBColorSpace;
    page.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    page.needsUpdate = true;
    return [
      new PlaneGeometry(1, H, 40, 56),
      new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        side: DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uGust: { value: 0 },
          uDrop: { value: 1 },
          uLean: { value: new Vector2() },
          uPage: { value: page },
          uMark: { value: new Vector4(0, 0, 0, 0) },
        },
      }),
    ] as const;
  }, [page, gl]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material]
  );

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer.current.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);

  useFrame((_, raw) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(raw, 0.05);
    const s = last.current;
    const u = material.uniforms;
    const ease = (rate: number) => 1 - Math.exp(-rate * dt);
    u.uTime.value += dt;

    // Read, not listened to: once a frame is all the paper needs.
    const y = window.scrollY;
    if (s.first) s.first = false;
    else s.gust += (Math.min(1, Math.abs(y - s.y) / dt / 3200) - s.gust) * ease(s.gust > 0.02 ? 5 : 12);
    s.y = y;
    u.uGust.value = s.gust;

    s.drop += (0 - s.drop) * ease(3.4);
    u.uDrop.value = s.drop;

    const { mark, open } = desk.current!;
    const m = u.uMark.value as Vector4;
    if (mark) {
      // From nothing it appears in place; from another entry it slides.
      const k = m.z < 0.05 ? 1 : ease(14);
      m.x += (mark[0] - m.x) * k;
      m.y += (mark[1] - m.y) * k;
    }
    m.z += ((mark ? 1 : 0) - m.z) * ease(10);

    s.open += ((open ? 1 : 0) - s.open) * ease(8);
    const p = pointer.current;
    const lean = u.uLean.value as Vector2;
    lean.x += (p.x - lean.x) * ease(5);
    lean.y += (p.y - lean.y) * ease(5);
    const mid = mark ? (mark[0] + mark[1]) / 2 - 0.5 : 0;
    g.rotation.set(-0.16 + lean.y * 0.1 + mid * 0.18 * s.open + s.drop * 0.9, -0.34 + lean.x * 0.16 - s.open * 0.2, 0.045 + s.drop * 0.25);
    g.position.set(s.open * 0.1, s.drop * 0.8 + Math.sin(u.uTime.value * 0.7) * 0.008, -s.open * 0.28);
  });

  return (
    <group ref={group}>
      <mesh geometry={geometry} material={material} frustumCulled={false} />
    </group>
  );
}

export default function PaperCanvas({ onReady, onLost, desk }: SceneProps & { desk: RefObject<Desk> }) {
  return (
    <Stage onReady={onReady} onLost={onLost} camera={{ position: [0, 0, 4], fov: 26 }}>
      <Sheet desk={desk} />
    </Stage>
  );
}
