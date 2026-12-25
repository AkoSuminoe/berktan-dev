/** What the paper reads every frame. Written by CvDesk, never by React. */
export type Desk = {
  /** Top and bottom of the marked entry, as parts of the page; null for none. */
  mark: [number, number] | null;
  /** A preview is open in front of the paper. */
  open: boolean;
};
