'use client';

import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Fog,
  Group,
  MathUtils,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  ShaderMaterial,
  TubeGeometry,
  Vector3,
} from 'three';
import Stage from '@/components/three/Stage';
import type { SceneProps } from '@/components/three/SceneFrame';
import { AT, buildRoad, buildWorld } from './world';

const AIR = 0x07070c;

const roadVertex = /* glsl */ `
varying float vAlong;
varying float vFar;
void main() {
  vAlong = uv.x;
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  vFar = -at.z;
  gl_Position = projectionMatrix * at;
}`;
const roadFragment = /* glsl */ `
uniform float uDone;
varying float vAlong;
varying float vFar;
void main() {
  float past = 1.0 - smoothstep(uDone - 0.001, uDone, vAlong);
  // Brightest just behind the plane.
  float tail = past * smoothstep(uDone - 0.07, uDone, vAlong);
  float fade = 1.0 - smoothstep(16.0, 40.0, vFar);
  gl_FragColor = vec4(mix(vec3(0.24, 0.26, 0.42), vec3(0.35, 0.42, 1.0) + tail * 0.6, past), (0.32 + past * 0.68) * fade);
  #include <colorspace_fragment>
}`;

const haloVertex = /* glsl */ `
attribute float size;
attribute vec3 tint;
uniform float uScale;
varying vec3 vTint;
varying float vFade;
void main() {
  vTint = tint;
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  vFade = 1.0 - smoothstep(22.0, 46.0, -at.z);
  gl_Position = projectionMatrix * at;
  gl_PointSize = min(900.0, size * uScale / -at.z);
}`;
const haloFragment = /* glsl */ `
varying vec3 vTint;
varying float vFade;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = max(0.0, 1.0 - d);
  gl_FragColor = vec4(vTint, a * a * vFade);
}`;

function paperPlane() {
  const g = new BufferGeometry();
  // Nose along +x: two wings and the fold between them.
  const n = [0.42, 0, 0];
  const p = [
    ...n, -0.3, 0.06, 0.26, -0.24, 0.05, 0.035,
    ...n, -0.24, 0.05, -0.035, -0.3, 0.06, -0.26,
    ...n, -0.24, 0.05, 0.035, -0.22, -0.12, 0,
    ...n, -0.22, -0.12, 0, -0.24, 0.05, -0.035,
  ];
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.computeVertexNormals();
  return g;
}

function World({ track }: { track: RefObject<HTMLElement | null> }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const plane = useRef<Group>(null);

  const kit = useMemo(() => {
    const world = buildWorld();
    const road = buildRoad();
    // Which part of the road each stop is on, by distance travelled.
    road.arcLengthDivisions = 600;
    const marks = AT.map((x) => {
      let [a, b] = [0, 1];
      for (let i = 0; i < 24; i++) {
        const m = (a + b) / 2;
        if (road.getPointAt(m).x < x) a = m;
        else b = m;
      }
      return a;
    });
    const n = world.halos.length;
    const halos = new BufferGeometry();
    halos.setAttribute('position', new BufferAttribute(new Float32Array(world.halos.flatMap((h) => h.at)), 3));
    halos.setAttribute('size', new BufferAttribute(new Float32Array(world.halos.map((h) => h.size)), 1));
    const tint = new Float32Array(n * 3);
    world.halos.forEach((h, i) => new Color(h.color).multiplyScalar(h.power).toArray(tint, i * 3));
    halos.setAttribute('tint', new BufferAttribute(tint, 3));
    return {
      ...world,
      road,
      marks,
      halos,
      tube: new TubeGeometry(road, 700, 0.028, 6),
      paper: paperPlane(),
      solidMat: new MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.05 }),
      lightMat: new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false }),
      mirrorMat: new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, toneMapped: false, transparent: true, opacity: 0.2, depthTest: false, depthWrite: false }),
      groundMat: new MeshStandardMaterial({ color: 0x050509, roughness: 0.75 }),
      paperMat: new MeshStandardMaterial({ color: 0xffffff, emissive: 0x9aa4ff, emissiveIntensity: 0.55, side: DoubleSide, flatShading: true }),
      roadMat: new ShaderMaterial({ vertexShader: roadVertex, fragmentShader: roadFragment, transparent: true, depthWrite: false, uniforms: { uDone: { value: 0 } } }),
      haloMat: new ShaderMaterial({ vertexShader: haloVertex, fragmentShader: haloFragment, transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uScale: { value: 1 } } }),
    };
  }, []);

  useEffect(() => {
    scene.fog = new Fog(AIR, 13, 40);
    return () => {
      scene.fog = null;
      for (const v of Object.values(kit)) if (v && typeof v === 'object' && 'dispose' in v) (v as { dispose: () => void }).dispose();
    };
  }, [scene, kit]);

  useEffect(() => {
    const wide = size.width >= 1024;
    camera.fov = wide ? 38 : 50;
    // A shifted lens: words on the left of a wide screen, under a narrow one.
    camera.setViewOffset(size.width, size.height, wide ? -size.width * 0.17 : 0, wide ? size.height * 0.02 : size.height * 0.17, size.width, size.height);
    camera.updateProjectionMatrix();
    kit.haloMat.uniforms.uScale.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)));
  }, [camera, size, gl, kit]);

  const now = useRef({ s: -1, x: 0, y: 0 });
  const tmp = useMemo(() => ({ p: new Vector3(), d: new Vector3(), eye: new Vector3(), look: new Vector3() }), []);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      now.current.x = (e.clientX / innerWidth) * 2 - 1;
      now.current.y = (e.clientY / innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);

  useFrame(({ clock }, raw) => {
    const el = track.current;
    if (!el || !plane.current) return;
    const dt = Math.min(raw, 0.05);
    const n = now.current;
    const r = el.getBoundingClientRect();
    const far = MathUtils.clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1) * (AT.length - 1);
    n.s = n.s < 0 ? far : MathUtils.damp(n.s, far, 7, dt);

    // It rests at each stop and hurries between them.
    const i = Math.min(AT.length - 2, Math.floor(n.s));
    const f = MathUtils.smootherstep(n.s - i, 0.16, 0.84);
    const u = MathUtils.lerp(kit.marks[i], kit.marks[i + 1], f);
    const t = clock.elapsedTime;

    kit.road.getPointAt(u, tmp.p);
    kit.road.getTangentAt(u, tmp.d);
    kit.roadMat.uniforms.uDone.value = u;
    plane.current.position.copy(tmp.p);
    plane.current.position.y += 0.12 + Math.sin(t * 1.6) * 0.035;
    plane.current.rotation.set(Math.sin(t * 1.1) * 0.09 - tmp.d.z * 0.8, -Math.atan2(tmp.d.z, tmp.d.x), Math.asin(MathUtils.clamp(tmp.d.y, -1, 1)));

    const up = Math.max(0, tmp.p.y - 0.62);
    const wide = size.width >= 1024;
    tmp.eye.set(tmp.p.x - 0.8 - up * 0.5 + n.x * 0.35, 2.35 + up * 1.05 - n.y * 0.18, (wide ? 9.6 : 11.5) + up * 0.55);
    tmp.look.set(tmp.p.x + 0.9 + up * 0.4, 2.15 + up * 0.72, -2.4);
    camera.position.copy(tmp.eye);
    camera.lookAt(tmp.look);
  });

  return (
    <>
      <hemisphereLight args={[0x7f88c8, 0x14141c, 1.5]} />
      <directionalLight position={[-6, 9, 7]} intensity={1.5} color={0xcdd4ff} />
      <directionalLight position={[8, 5, -8]} intensity={1.6} color={0x828fff} />
      <mesh geometry={kit.solid} material={kit.solidMat} frustumCulled={false} />
      <mesh geometry={kit.lights} material={kit.lightMat} frustumCulled={false} />
      <mesh rotation-x={-Math.PI / 2} position={[80, 0, -4]} material={kit.groundMat} renderOrder={1}>
        <planeGeometry args={[320, 90]} />
      </mesh>
      {/* Wet streets: the lights again, upside down and faint. */}
      <mesh geometry={kit.lights} material={kit.mirrorMat} scale-y={-0.7} renderOrder={2} frustumCulled={false} />
      <mesh geometry={kit.tube} material={kit.roadMat} renderOrder={3} frustumCulled={false} />
      <points geometry={kit.halos} material={kit.haloMat} renderOrder={4} frustumCulled={false} />
      <group ref={plane}>
        <mesh geometry={kit.paper} material={kit.paperMat} scale={1.15} />
      </group>
    </>
  );
}

export default function JourneyCanvas({ onReady, onLost, track }: SceneProps & { track: RefObject<HTMLElement | null> }) {
  return (
    <Stage onReady={onReady} onLost={onLost} camera={{ fov: 38, near: 0.5, far: 70 }} exposure={1.15}>
      <World track={track} />
    </Stage>
  );
}
