/**
 * Seeded pseudo-random number generator (sfc32, seeded with splitmix32).
 *
 * The simulation engine must never call Math.random(): every stochastic
 * decision goes through an Rng instance so that a run is fully reproducible
 * from its seed. The internal state is four 32-bit integers and can be
 * captured/restored, which lets the engine be paused, serialized and resumed
 * (e.g. when moving between the main thread and a Web Worker).
 */
export type RngState = readonly [number, number, number, number];

function splitmix32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x9e3779b9) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    return (z ^ (z >>> 16)) >>> 0;
  };
}

export class Rng {
  private a: number;
  private b: number;
  private c: number;
  private d: number;

  constructor(seed: number) {
    if (!Number.isFinite(seed)) throw new Error(`Invalid seed: ${seed}`);
    const init = splitmix32(Math.trunc(seed));
    this.a = init();
    this.b = init();
    this.c = init();
    this.d = init();
    // Discard the first outputs to decorrelate nearby seeds.
    for (let i = 0; i < 12; i++) this.nextUint32();
  }

  static fromState(state: RngState): Rng {
    const rng = new Rng(0);
    [rng.a, rng.b, rng.c, rng.d] = state.map((x) => x >>> 0) as [number, number, number, number];
    return rng;
  }

  getState(): RngState {
    return [this.a, this.b, this.c, this.d];
  }

  /** Uniform 32-bit unsigned integer. */
  nextUint32(): number {
    const t = (((this.a + this.b) >>> 0) + this.d) >>> 0;
    this.d = (this.d + 1) >>> 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) >>> 0;
    this.c = ((this.c << 21) | (this.c >>> 11)) >>> 0;
    this.c = (this.c + t) >>> 0;
    return t;
  }

  /** Uniform float in [0, 1). */
  next(): number {
    return this.nextUint32() / 4294967296;
  }

  /** Uniform float in [min, max). */
  uniform(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** Uniform integer in [min, max] (inclusive). */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** True with probability p. */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Exponentially distributed value with the given mean (mean > 0). */
  exponential(mean: number): number {
    // 1 - next() is in (0, 1], so the log is always finite.
    return -mean * Math.log(1 - this.next());
  }

  /**
   * One interval of a variable-interval schedule built with the
   * Fleshler-Hoffman (1962) progression of `n` intervals, the standard way
   * VI schedules are programmed in the lab: the probability of reinforcement
   * stays roughly constant over time like an exponential, but the intervals
   * are bounded (the longest is mean × (1 + ln n), 3.5× the mean with n = 12),
   * so a trained animal never meets the endless gaps of a raw exponential.
   * The mean of the n intervals is exactly `mean`.
   */
  fleshlerHoffman(mean: number, n = 12): number {
    const k = this.int(1, n);
    const xlogx = (x: number) => (x > 0 ? x * Math.log(x) : 0);
    return mean * (1 + Math.log(n) + xlogx(n - k) - xlogx(n - k + 1));
  }

  /** In-place Fisher-Yates shuffle; returns the same array. */
  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      const tmp = items[i] as T;
      items[i] = items[j] as T;
      items[j] = tmp;
    }
    return items;
  }
}
