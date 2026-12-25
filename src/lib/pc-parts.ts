/*
 * The desktop on /lab. `node` is the name of the part in public/3d/pc.glb and
 * `out` is how far it travels when pulled, in decimetres and in Blender's axes
 * (x right, y away from you, z up), the same numbers scripts/blender/pc.py
 * uses for its exploded render.
 */
export type PcPart = {
  id: string;
  name: string;
  /** What the thing is, for anyone who does not collect model numbers. */
  kind: string;
  note: string;
  node?: string;
  out?: [number, number, number];
  /** Degrees it turns over on the way out. */
  turn?: number;
  /** Where the camera looks while it is picked. */
  near: [number, number, number];
};

export const pcParts: PcPart[] = [
  {
    id: 'cpu',
    name: 'Ryzen 9 9950X3D',
    kind: 'Processor',
    note: 'Sixteen cores. Half of them sit on a slab of extra cache.',
    node: 'Cpu',
    out: [0, -1.6, 0.1],
    near: [-0.86, -0.9, 2.9],
  },
  {
    id: 'gpu',
    name: 'RTX 5080 SUPRIM',
    kind: 'Graphics card',
    note: 'Three fans, 16 GB of memory, and by far the biggest part in here.',
    node: 'Gpu',
    out: [0.3, -2.6, -0.15],
    turn: -78,
    near: [0, -1, 1.7],
  },
  {
    id: 'board',
    name: 'X870E Carbon',
    kind: 'Motherboard',
    note: 'Everything else plugs into this.',
    near: [-0.7, 0, 2.2],
  },
  {
    id: 'ram',
    name: 'Vengeance DDR5',
    kind: 'Memory',
    note: 'Fast, close to the processor, and blank again the moment the power goes.',
    node: 'Ram',
    out: [0.45, -1.8, 0.1],
    near: [0.3, -1, 2.9],
  },
  {
    id: 'ssd',
    name: '990 PRO',
    kind: 'Drive',
    note: 'The size of a stick of gum, and it reads about 7 GB a second.',
    node: 'Ssd',
    out: [-0.35, -1.9, 0.12],
    near: [-1.1, -1.2, 2.1],
  },
  {
    id: 'cooler',
    name: 'Nautilus 360',
    kind: 'Cooler',
    note: 'Water carries heat off the processor and up to the radiator.',
    node: 'Cooler',
    out: [0, -0.7, 1.55],
    near: [0, -0.6, 4],
  },
  {
    id: 'fans',
    name: 'AF140',
    kind: 'Fans',
    note: 'Two wide ones on the floor, because big fans can afford to turn slowly.',
    node: 'Fans',
    out: [-0.2, -2.6, -0.1],
    near: [-0.3, -1.6, 0.5],
  },
  {
    id: 'case',
    name: 'H6 Flow',
    kind: 'Case',
    note: 'Two rooms: this one for show, and one behind it for the cables.',
    near: [0, 0, 2.2],
  },
];
