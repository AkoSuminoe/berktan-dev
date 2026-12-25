/*
 * The six corners of the room on /off-the-clock. Camera poses are in Blender
 * coordinates (metres, z up) so they can be read against
 * scripts/blender/room.py. No three.js in this file: the page shell uses it.
 */
export type StationId =
  | 'guitar'
  | 'basketball'
  | 'table-tennis'
  | 'billiards'
  | 'soldering'
  | 'anime';

export type Shot = { at: number[]; to: number[]; fov: number };

export type Control =
  | { id: string; kind: 'choice'; label: string; value: string; options: { id: string; label: string }[] }
  | { id: string; kind: 'range'; label: string; value: number; min: number; max: number; unit: string }
  | { id: 'spin'; kind: 'spin' };

export type Station = Shot & {
  id: StationId;
  /** Where the name floats in the overview. */
  tag: number[];
  hint: string;
  touchHint?: string;
  actions: { id: string; label: string }[];
  controls?: Control[];
};

/** Horizontal field of view in degrees, as Blender counts it. */
export const overview: Shot = { at: [2.5, -13.2, 7.4], to: [0.95, 0, 1.0], fov: 48 };

export const stations: Station[] = [
  {
    id: 'guitar',
    at: [-2.72, -0.95, 1.45],
    to: [-3.36, 1.5, 1.03],
    fov: 40,
    tag: [-3.5, 1.5, 1.95],
    hint: 'Run the pointer across the strings. Leave them alone and I play.',
    touchHint: 'Drag across the strings. Leave them alone and I play.',
    actions: [{ id: 'chord', label: 'Strum a chord' }],
  },
  {
    id: 'basketball',
    at: [3.55, -4.1, 1.7],
    to: [5.15, 0.6, 1.5],
    fov: 52,
    tag: [5.4, 2, 3.15],
    hint: 'Press, pull down for power, left or right to aim, let go. Do not hold it too long.',
    actions: [{ id: 'shoot', label: 'Let me take one' }],
    controls: [
      {
        id: 'spot',
        kind: 'choice',
        label: 'From',
        value: 'line',
        options: [
          { id: 'line', label: 'Free throw' },
          { id: 'left', label: 'Left' },
          { id: 'right', label: 'Right' },
          { id: 'deep', label: 'Deep' },
        ],
      },
      { id: 'arc', kind: 'range', label: 'Arc', value: 57, min: 48, max: 68, unit: '°' },
    ],
  },
  {
    id: 'table-tennis',
    at: [3.0, -4.15, 1.75],
    to: [3.0, -0.55, 0.9],
    fov: 44,
    tag: [3, -1.1, 1.3],
    hint: 'The paddle follows the pointer. Brush up for topspin, down for backspin, click on a high ball to smash.',
    touchHint: 'Drag the paddle. Brush up for topspin, down for backspin, flick up hard on a high ball to smash.',
    actions: [
      { id: 'new', label: 'New match' },
      { id: 'auto', label: 'Play it for me' },
    ],
    controls: [
      {
        id: 'level',
        kind: 'choice',
        label: 'I play',
        value: 'normal',
        options: [
          { id: 'easy', label: 'Easy' },
          { id: 'normal', label: 'Properly' },
          { id: 'hard', label: 'To win' },
        ],
      },
    ],
  },
  {
    id: 'billiards',
    at: [-1.45, -3.75, 2.35],
    to: [-1.45, -1.12, 0.68],
    fov: 46,
    tag: [-1.45, -1.3, 1.25],
    hint: 'Eight ball against me. Pull back from anywhere and let go, or set the speed and strike.',
    actions: [
      { id: 'strike', label: 'Strike' },
      { id: 'left', label: 'Aim left' },
      { id: 'right', label: 'Aim right' },
      { id: 'rack', label: 'Rack again' },
    ],
    controls: [
      { id: 'speed', kind: 'range', label: 'Speed', value: 55, min: 5, max: 100, unit: '%' },
      { id: 'spin', kind: 'spin' },
    ],
  },
  {
    id: 'soldering',
    at: [-3.5, -1.75, 1.42],
    to: [-4.42, -1.2, 0.8],
    fov: 40,
    tag: [-4.5, -1.1, 1.75],
    hint: 'Hold the iron on a pad and lift in the lavender part of the dial. Early is a cold joint, late is a bridge.',
    actions: [
      { id: 'solder', label: 'Do the next one for me' },
      { id: 'again', label: 'New board' },
    ],
  },
  {
    id: 'anime',
    at: [-0.62, 0.0, 1.42],
    to: [-0.68, 2.7, 1.14],
    fov: 44,
    tag: [-0.5, 2.6, 1.8],
    hint: 'Pick one off the shelf, or tap the television to change the channel.',
    actions: [
      { id: 'next', label: 'Change channel' },
      { id: '0', label: 'Black Lagoon' },
      { id: '1', label: 'Owari no Seraph' },
      { id: '2', label: 'The Quintessential Quintuplets' },
      { id: '3', label: 'Toradora!' },
      { id: '4', label: 'DARLING in the FRANXX' },
      { id: '5', label: 'Akame ga Kill!' },
    ],
  },
];
