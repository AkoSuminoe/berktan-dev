'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useLoader, useThree, type CanvasProps } from '@react-three/fiber';
import {
  AgXToneMapping,
  Color,
  PMREMGenerator,
  RectAreaLight,
  Scene,
  Texture,
  type Mesh,
  type Object3D,
  type ToneMapping,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/*
 * What a loader caches outlives the canvas that drew it, and every renderer
 * leaves a listener on each geometry, material and texture it has uploaded.
 * Unless they are released, each old canvas and the page around it stays in
 * memory. Disposing frees only the GPU's copy: the next canvas uploads again.
 */
export function useRelease(root: Object3D | Texture) {
  useEffect(
    () => () => {
      const free = new Set<{ dispose: () => void }>();
      if (root instanceof Texture) free.add(root);
      else
        root.traverse((node) => {
          const { geometry, material } = node as Mesh;
          if (geometry) free.add(geometry);
          for (const m of [material ?? []].flat()) {
            free.add(m);
            for (const value of Object.values(m)) if (value instanceof Texture) free.add(value);
          }
        });
      free.forEach((item) => item.dispose());
    },
    [root]
  );
}

/** Load a meshopt-compressed GLB. Suspends; cached for the visit. */
export function useModel(url: string) {
  const model = useLoader(GLTFLoader, url, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
  });
  useRelease(model.scene);
  return model;
}

/** Blender (z up) to three (y up). */
export const fromBlender = ([x, y, z]: number[]) =>
  [x, z, -y] as [number, number, number];

export type Softbox = {
  at: number[];
  look?: number[];
  size: [number, number];
  /** Blender watts, so numbers can be copied over from the render script. */
  power: number;
  color?: [number, number, number];
};

let tables = false;

/*
 * The studio. Blender's area lights rebuilt as real ones, in the same places
 * at the same brightness: a light a hand away from the metal leaves a gradient
 * across it, and an environment map, which is infinitely far off, cannot.
 * A faint map stays for the angles no softbox covers.
 */
export function Studio({
  lights,
  ambient = 0.03,
}: {
  lights: Softbox[];
  ambient?: number;
}) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    if (!tables) {
      RectAreaLightUniformsLib.init();
      tables = true;
    }
    const room = new Scene();
    room.background = new Color(ambient, ambient, ambient * 1.5);
    const pmrem = new PMREMGenerator(gl);
    const target = pmrem.fromScene(room);
    scene.environment = target.texture;

    const made = lights.map(({ at, look = [0, 0, 0], size, power, color = [1, 1, 1] }) => {
      const light = new RectAreaLight(
        new Color(...color),
        power / (Math.PI * size[0] * size[1]),
        ...size
      );
      light.position.set(...fromBlender(at));
      light.lookAt(...fromBlender(look));
      scene.add(light);
      return light;
    });
    invalidate();

    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
      for (const light of made) scene.remove(light);
    };
  }, [gl, scene, invalidate, lights, ambient]);

  return null;
}

/** Tells the page the model is up, one frame after it was first drawn. */
function Ready({ onReady }: { onReady?: () => void }) {
  useEffect(() => {
    if (!onReady) return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(onReady);
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [onReady]);
  return null;
}

/*
 * Keeps slow machines smooth. Every forty frames it looks at the median, and
 * if that is behind 48 a second it draws fewer pixels, down to 0.7 of one per
 * screen pixel. It never climbs back: a picture that keeps changing sharpness
 * is worse than a soft one.
 */
function Governor() {
  const setDpr = useThree((s) => s.setDpr);
  const gl = useThree((s) => s.gl);
  const times = useRef<number[]>([]);
  const settle = useRef(20);
  useFrame((_, delta) => {
    // The first frames compile shaders, and a gap is a tab coming back.
    if (settle.current > 0) return void settle.current--;
    if (delta > 0.25) return;
    const list = times.current;
    list.push(delta);
    if (list.length < 40) return;
    const median = list.sort((a, b) => a - b)[20];
    list.length = 0;
    const now = gl.getPixelRatio();
    if (median > 1 / 48 && now > 0.7) {
      setDpr(Math.max(0.7, now * 0.78));
      settle.current = 10;
    }
  });
  return null;
}

/*
 * One canvas, tuned once. It stops drawing off screen and in hidden tabs, and
 * if the GPU drops the context it reports back so the still can return.
 */
export default function Stage({
  children,
  onReady,
  onLost,
  live = true,
  exposure = 1,
  tone = AgXToneMapping,
  ...props
}: CanvasProps & {
  onReady?: () => void;
  onLost?: () => void;
  /** False draws on demand only. */
  live?: boolean;
  exposure?: number;
  tone?: ToneMapping;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(true);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) =>
      setSeen(entry.isIntersecting)
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={box} className="absolute inset-0">
      <Canvas
        dpr={[1, 1.75]}
        frameloop={!seen ? 'never' : live ? 'always' : 'demand'}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.toneMapping = tone;
          gl.toneMappingExposure = exposure;
          gl.domElement.addEventListener('webglcontextlost', () => onLost?.());
        }}
        {...props}
      >
        <Suspense fallback={null}>
          {children}
          <Ready onReady={onReady} />
          {live && <Governor />}
        </Suspense>
      </Canvas>
    </div>
  );
}
