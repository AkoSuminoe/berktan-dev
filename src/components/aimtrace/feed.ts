/*
 * What the sensor has sent lately. The line in the air, the phone and its
 * strip all read from here, each a little later than the last, so one jolt of
 * the hand can be followed from the pistol onto the screen.
 */
const RATE = 120;
const KEEP = 3 * RATE;
/** Seconds from the sensor to the phone, stretched so it can be seen. */
export const TRAVEL = 0.6;

/** x, y on the paper, how far the hand tips and is pushed back, how much it moves, and the shot. */
export const X = 0;
export const Y = 1;
export const PITCH = 2;
export const BACK = 3;
export const MOVE = 4;
export const HIT = 5;
const WIDE = 6;

export class Feed {
  time = 0;
  private kept = new Float32Array(KEEP * WIDE);
  private last = new Float32Array(WIDE);
  private count = 0;

  /** One drawn frame. Filled in between, so the frame rate does not show. */
  push(delta: number, now: ArrayLike<number>) {
    if (!this.count) {
      for (let i = 0; i < KEEP; i++) this.kept.set(now, i * WIDE);
      this.count = KEEP;
      this.time = KEEP / RATE;
      this.last.set(now);
    }
    const from = this.time;
    this.time += delta;
    for (; this.count <= this.time * RATE; this.count++) {
      const k = delta ? Math.min(1, Math.max(0, (this.count / RATE - from) / delta)) : 1;
      const row = (this.count % KEEP) * WIDE;
      for (let c = 0; c < WIDE; c++) this.kept[row + c] = this.last[c] + (now[c] - this.last[c]) * k;
    }
    this.last.set(now);
  }

  /** What was measured `ago` seconds before now. */
  at(ago: number, what: number) {
    const i = Math.min(this.count - 1, Math.max(this.count - KEEP, (this.time - ago) * RATE));
    const a = Math.floor(i);
    const b = Math.min(this.count - 1, a + 1);
    const p = this.kept[(a % KEEP) * WIDE + what];
    return p + (this.kept[(b % KEEP) * WIDE + what] - p) * (i - a);
  }

  /** The line itself, -1 to 1: nearly flat for a still hand, tall for a shot. */
  wave(ago: number) {
    return Math.sin((this.time - ago) * 78) * this.at(ago, MOVE);
  }
}
