/**
 * How the simulated animal turns a probability or a rate into responses.
 *
 * With independent draws (a coin per trial, a Poisson stream of presses) the
 * only source of variability is sampling error, and a single animal scatters
 * far more than the curves of the textbook, which are group means: five
 * startle trials at p = 0.4 give anything from 0 to 80 %. A real animal is
 * not memoryless either: presses are paced by how long a press takes, and its
 * reactivity drifts over its whole range within a few trials instead of
 * staying extreme by chance.
 *
 * Pacer and Thresholds are shared by every experiment (the "same animal"
 * everywhere). Both keep the expected value exactly as given by the learning
 * models; they only make the scatter around it moderate. Parameters and
 * reasons: docs/parametros.md, "Variabilidad de la respuesta".
 */
import type { Rng } from './rng';

/**
 * Shape of the Erlang distribution of the "work" between two responses.
 * 1 = Poisson; with 4 the counts scatter half as much (SD ≈ √n / 2).
 */
export const PACE_SHAPE = 4;

/**
 * Trials over which the momentary threshold covers its whole range once (even).
 * Each half of the cycle also visits every quarter of the range.
 */
export const THRESHOLD_CYCLE = 8;

/** Paced stream of responses (presses, pecks, licks, food-cup entries). */
export class Pacer {
  /** Expected responses left until the next one. */
  private left: number;

  constructor(private readonly rng: Rng) {
    // The first response falls anywhere within an interval.
    this.left = this.rng.next() * this.draw();
  }

  /** Advance by `expected` responses (rate × time); true if one is made now. */
  advance(expected: number): boolean {
    if (!(expected > 0)) return false;
    this.left -= expected;
    if (this.left > 0) return false;
    this.left += this.draw();
    return true;
  }

  /** Erlang variate with mean 1. */
  private draw(): number {
    let product = 1;
    for (let i = 0; i < PACE_SHAPE; i++) product *= 1 - this.rng.next();
    return -Math.log(product) / PACE_SHAPE;
  }
}

/**
 * Momentary thresholds for all-or-none decisions (startle or not, freeze or
 * not, which key). Each one is uniform in [0, 1), so P(threshold < p) = p on
 * every trial, but each run of THRESHOLD_CYCLE trials of the same kind visits
 * every part of the range once, in random order.
 */
export class Thresholds {
  private readonly pending = new Map<string, number[]>();

  constructor(private readonly rng: Rng) {}

  /** Next threshold for this kind of trial. */
  next(kind = ''): number {
    let left = this.pending.get(kind);
    if (!left || left.length === 0) {
      // The first cycle is met halfway, so cycles do not line up with blocks.
      const skip = left ? 0 : this.rng.int(0, THRESHOLD_CYCLE - 1);
      left = this.cycle().slice(skip);
      this.pending.set(kind, left);
    }
    return ((left.pop() as number) + this.rng.next()) / THRESHOLD_CYCLE;
  }

  /** Order of the parts of the range: one of each adjacent pair per half. */
  private cycle(): number[] {
    const first: number[] = [];
    const second: number[] = [];
    for (let i = 0; i < THRESHOLD_CYCLE; i += 2) {
      const upper = this.rng.int(0, 1);
      first.push(i + upper);
      second.push(i + 1 - upper);
    }
    return [...this.rng.shuffle(first), ...this.rng.shuffle(second)];
  }

  /** True with probability p. */
  passes(p: number, kind = ''): boolean {
    return this.next(kind) < p;
  }
}

/** SD of the slow drift of the animal's reactivity (log units, about ±12 %). */
export const REACTIVITY_SD = 0.12;
/** Trials after which the drift has mostly been renewed. */
export const REACTIVITY_TRIALS = 10;

/**
 * Slow drift of the animal's general reactivity (alertness, restlessness), a
 * first-order autoregressive process around 1. It keeps long averages from
 * looking perfect: neighbouring blocks wander a little around the curve.
 */
export class Reactivity {
  private drift: number;

  constructor(private readonly rng: Rng) {
    this.drift = this.gaussian() * REACTIVITY_SD;
  }

  /** Multiplier (mean about 1) for the next trial. */
  next(): number {
    const keep = Math.exp(-1 / REACTIVITY_TRIALS);
    this.drift = keep * this.drift + Math.sqrt(1 - keep * keep) * REACTIVITY_SD * this.gaussian();
    return Math.exp(this.drift);
  }

  private gaussian(): number {
    return Math.sqrt(-2 * Math.log(1 - this.rng.next())) * Math.cos(2 * Math.PI * this.rng.next());
  }
}
