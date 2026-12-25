import {
  CanvasTexture,
  Color,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Raycaster,
  SRGBColorSpace,
  Vector3,
} from 'three';

export type Press = 'down' | 'move' | 'up' | 'leave';

/** What every corner of the room is given and what it has to answer to. */
export type Kit = {
  scene: Object3D;
  /** Say something under the picture: a score, a title. */
  say: (text: string) => void;
};

export interface Corner {
  update(dt: number, time: number, active: boolean): void;
  enter?(): void;
  leave?(): void;
  press?(kind: Press, ray: Raycaster, x: number, y: number): void;
  act?(id: string, value?: number | string): void;
}

export const find = (scene: Object3D, name: string) => scene.getObjectByName(name)!;

export const meshOf = (node: Object3D) => {
  let found: Mesh | undefined;
  node.traverse((o) => {
    if (!found && (o as Mesh).isMesh) found = o as Mesh;
  });
  return found!;
};

/** Its own material, so lighting one thing does not light its twin. */
export function ownMaterial(node: Object3D) {
  const mesh = meshOf(node);
  const mat = (mesh.material as MeshStandardMaterial).clone();
  mesh.material = mat;
  return mat;
}

let soft: CanvasTexture | null = null;

/** The dark patch under anything that moves; the room's own light is baked. */
export function shadow(scene: Object3D, size: number) {
  if (!soft) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(0,0,0,1)');
    r.addColorStop(0.45, 'rgba(0,0,0,.55)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    soft = new CanvasTexture(c);
  }
  const mesh = new Mesh(
    new PlaneGeometry(size, size),
    new MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, opacity: 0.6 })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  scene.add(mesh);
  return mesh;
}

/** Drop the shadow under a point, fainter and wider the higher it is. */
export function cast(blob: Mesh, at: Vector3, ground = 0.012, strength = 0.6) {
  const up = Math.max(0, at.y - ground);
  blob.position.set(at.x, ground, at.z);
  blob.scale.setScalar(1 + up * 0.7);
  (blob.material as MeshBasicMaterial).opacity = strength / (1 + up * 2.2);
}

/** Where a ray meets a level plane, or null when it looks away from it. */
export function onLevel(ray: Raycaster, y: number, out: Vector3) {
  const { origin, direction } = ray.ray;
  if (Math.abs(direction.y) < 1e-4) return null;
  const k = (y - origin.y) / direction.y;
  return k > 0 ? out.copy(direction).multiplyScalar(k).add(origin) : null;
}

export function canvasTexture(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return { g: canvas.getContext('2d')!, texture };
}

export const GLOW = new Color(0x828fff);
