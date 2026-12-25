/*
 * What Berktan does away from the keyboard, in his own list (2026-12-25).
 * Facts only: the guitar, the favourites and the six hobbies came from him.
 * Do not add skill levels, years, teams or gear he has not mentioned.
 */
export type Hobby = {
  id: string;
  name: string;
  line: string;
  /** Specifics set in mono under the line. */
  details?: string[];
};

export const hobbies: Hobby[] = [
  {
    id: 'guitar',
    name: 'Guitar',
    line: 'Electric for shredding, acoustic for everything else.',
    details: ['Schecter Omen Extreme-6', 'Black Cherry'],
  },
  {
    id: 'basketball',
    name: 'Basketball',
    line: 'An outdoor court, a ball, and one more shot before going home.',
  },
  {
    id: 'table-tennis',
    name: 'Table tennis',
    line: 'Small table, no time to think.',
  },
  {
    id: 'billiards',
    name: 'Billiards',
    line: 'Geometry with consequences.',
  },
  {
    id: 'soldering',
    name: 'Soldering',
    line: 'Where a circuit stops being a diagram.',
  },
  {
    id: 'anime',
    name: 'Anime',
    line: 'The shelf, and who I watch it for.',
    details: [
      'Black Lagoon (Revy)',
      'Owari no Seraph',
      'The Quintessential Quintuplets (Nino)',
      'Toradora! (Ami Kawashima)',
      'DARLING in the FRANXX (Zero Two)',
      'Akame ga Kill! (Akame)',
    ],
  },
];
