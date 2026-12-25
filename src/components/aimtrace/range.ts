import { attempts, MOMENT, RATE, read } from './recording';
import { TRAVEL } from './feed';

/*
 * The practice range as numbers: where the aim is, when it fires, what the
 * sensor has recorded. No drawing in here. Distances are millimetres on the
 * paper, times are seconds.
 *
 * It plays the sample attempts by itself until someone points at the scene.
 * From then on the hand follows them, with the small shake a real hand has.
 */
export type Shot = { x: number; y: number; hold: number; last: number; ring: number };

/** Samples kept: the attempt, plus what the hand does right after. */
const KEEP = 420;
/** The bullet's flight, slowed down so it can be followed. */
export const FLIGHT = 0.045;
const SLOW = 0.075;
/** Seconds between two shots at least. Also keeps the flashes far apart. */
const REST = 1.7;

export class Range {
  /** x, y, x, y ... since this attempt began. */
  path = new Float32Array(KEEP * 2);
  count = 0;
  aim = { x: -50, y: 40 };
  /** The aim between two samples. Draw this one, or slow motion stutters. */
  smooth = { x: -50, y: 40 };
  /** Seconds since the shot, in slowed time and in the visitor's. */
  since = 99;
  real = 99;
  /** How far the trigger is, 0 to 1. */
  squeeze = 0;
  mine = false;
  paused = false;
  shots: Shot[] = [];
  /** The attempt the last shot ended, as the phone will show it. */
  taken: { path: Float32Array; end: number; shot: Shot } | null = null;
  pace = 1;

  private t = 0;
  private turn = 0;
  private before = { x: -50, y: 40 };
  /** Where the hand would be without the sample attempt pulling at it. */
  private hand = { x: -50, y: 40 };
  private goal = { x: -50, y: 40 };
  private v = { x: 0, y: 0 };
  private owed = 0;
  private clock = 0;
  private wanted = -1;
  private idle = 0;
  /** Between a shot and the next attempt. */
  fresh = false;
  private told = true;
  /** Shots from the button: the hand looks for its own next aim. */
  private alone = false;

  constructor(private onShot: (shot: Shot, all: Shot[]) => void) {}

  /** Someone points at the paper. */
  point(x: number, y: number) {
    this.idle = 0;
    this.alone = false;
    if (!this.mine) this.release();
    this.mine = true;
    this.goal = { x, y };
  }

  /** The hand goes on from where it is, as fast as it was going. */
  private release() {
    this.hand = { ...this.aim };
    this.v = { x: (this.aim.x - this.before.x) * RATE, y: (this.aim.y - this.before.y) * RATE };
    this.goal = { ...this.aim };
  }

  leave() {
    this.idle = Math.max(this.idle, 2.5);
  }

  fire() {
    if (this.wanted < 0 && this.real > REST) this.wanted = 0;
    this.paused = false;
    this.idle = 0;
  }

  /** The button: whoever is aiming, it goes off now. */
  fireHere() {
    if (!this.mine) this.point(this.aim.x, this.aim.y);
    this.alone = true;
    this.fire();
  }

  private begin() {
    this.t = 0;
    this.count = 0;
    this.fresh = false;
    // A clean sheet after five.
    if (this.shots.length >= 5) this.shots = [];
    if (!this.alone) return;
    const [turn, far] = [Math.random() * Math.PI * 2, Math.random() * 34];
    this.goal = { x: Math.cos(turn) * far, y: Math.sin(turn) * far };
  }

  private bang() {
    const end = Math.max(1, this.count - 1);
    const { mark, hold, last, ring } = read(this.path, end);
    const shot = { ...mark, hold, last, ring };
    this.taken = { path: this.path.slice(0, (end + 1) * 2), end, shot };
    if (!this.mine) this.release();
    this.shots = [...this.shots, shot];
    this.since = 0;
    this.real = 0;
    this.wanted = -1;
    this.fresh = true;
    this.told = false;
  }

  private sample() {
    if (this.count >= KEEP) {
      this.path.copyWithin(0, 2);
      this.count--;
    }
    this.path[this.count * 2] = this.aim.x;
    this.path[this.count * 2 + 1] = this.aim.y;
    this.count++;
  }

  /** Moves everything on by one drawn frame. Returns the slowed step. */
  step(delta: number) {
    if (this.paused) return 0;
    this.real += delta;
    // Slow while it flies, then back up to speed.
    const up = Math.min(1, Math.max(0, (this.real - FLIGHT / SLOW) / 0.4));
    this.pace = this.real > 2 ? 1 : SLOW + (1 - SLOW) * up * up * (3 - 2 * up);
    const dt = delta * this.pace;
    this.since += dt;
    if (!this.told && this.taken && this.real > TRAVEL) {
      this.told = true;
      this.onShot(this.taken.shot, this.shots);
    }
    this.clock += dt;
    if (this.mine) {
      this.idle += delta;
      if (this.idle > 7 && this.real > 2) {
        this.mine = false;
        this.begin();
      }
    }

    // After a shot the hand keeps moving, then a new attempt begins.
    if (this.fresh && this.real > (this.mine ? 1.5 : 2.7)) this.begin();

    this.owed += dt * RATE;
    while (this.owed >= 1) {
      this.owed--;
      const h = 1 / RATE;
      this.t += h;
      this.before = { ...this.aim };
      this.follow(h);
      if (this.mine || this.fresh) this.aim = { ...this.hand };
      else this.replay();
      if (!this.fresh || this.since < 0.35) this.sample();
    }

    this.smooth.x = this.before.x + (this.aim.x - this.before.x) * this.owed;
    this.smooth.y = this.before.y + (this.aim.y - this.before.y) * this.owed;

    if (this.mine) {
      if (this.wanted >= 0) {
        this.wanted += delta;
        const off = Math.hypot(this.goal.x - this.aim.x, this.goal.y - this.aim.y);
        this.squeeze = Math.min(1, this.squeeze + delta / 0.08);
        if (this.squeeze >= 1 && (off < 12 || this.wanted > 0.5)) this.bang();
      } else this.squeeze = Math.max(0, this.squeeze - dt / 0.12);
    } else if (this.fresh) this.squeeze = Math.max(0, this.squeeze - dt / 0.12);
    else {
      this.squeeze = Math.min(1, Math.max(0, (this.t - MOMENT + 0.45) / 0.45));
      if (this.t >= MOMENT) this.bang();
      if (this.fresh) this.turn = (this.turn + 1) % attempts.length;
    }
    return dt;
  }

  /** The hand goes where it is pointed, softly, and never holds quite still. */
  private follow(h: number) {
    const c = this.clock;
    const sway = (p: number) => Math.sin(c * 1.7 + p) * 3.6 + Math.sin(c * 3.9 + p * 2.3) * 2.2 + Math.sin(c * 8.3 + p * 3.1) * 0.9;
    // Pulling the trigger pulls the hand a little, down more than sideways.
    const pull = { x: this.squeeze * 3, y: this.squeeze * -7 };
    for (const k of ['x', 'y'] as const) {
      const to = this.goal[k] + sway(k === 'x' ? 0 : 1.7) + pull[k];
      this.v[k] += ((to - this.hand[k]) * 130 - this.v[k] * 21) * h;
      this.hand[k] += this.v[k] * h;
    }
  }

  private replay() {
    const { path } = attempts[this.turn];
    const i = Math.round(this.t * RATE);
    const into = Math.min(1, this.t / 1.1);
    const k = into * into * (3 - 2 * into);
    this.aim.x = this.hand.x + (path[i * 2] - this.hand.x) * k;
    this.aim.y = this.hand.y + (path[i * 2 + 1] - this.hand.y) * k;
  }
}
