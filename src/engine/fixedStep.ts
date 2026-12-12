/**
 * Fixed time-step driver.
 *
 * The simulation always advances in identical ticks of TICK_MS of simulated
 * time, regardless of frame rate or speed multiplier. That keeps results
 * identical at x1, x10 or x100 (only how many ticks run per wall-clock
 * interval changes) and lets the UI draw at its own pace.
 */

/** Simulated milliseconds per tick (20 ticks per simulated second). */
export const TICK_MS = 50;

export interface Steppable {
  /** Advance exactly one tick. */
  step(): void;
  readonly done: boolean;
}

export class FixedStepRunner {
  private accumulatorMs = 0;
  /** Ticks executed so far (used to save a run and replay it later). */
  steps = 0;

  constructor(
    private readonly sim: Steppable,
    /** Safety cap so a slow device never freezes trying to catch up. */
    private readonly maxStepsPerAdvance = 20_000,
  ) {}

  /**
   * Convert elapsed wall-clock time into simulated ticks.
   * @returns number of ticks actually executed.
   */
  advance(wallDtMs: number, speed: number): number {
    if (this.sim.done) return 0;
    this.accumulatorMs += Math.max(0, wallDtMs) * speed;
    let steps = 0;
    while (this.accumulatorMs >= TICK_MS && steps < this.maxStepsPerAdvance && !this.sim.done) {
      this.sim.step();
      this.accumulatorMs -= TICK_MS;
      steps++;
      this.steps++;
    }
    // If we hit the cap, drop the backlog instead of spiralling.
    if (steps >= this.maxStepsPerAdvance) this.accumulatorMs = 0;
    return steps;
  }

  /** Run ticks until the simulation finishes (used for "run to end" and tests). */
  runToEnd(maxTicks = 50_000_000): number {
    let steps = 0;
    while (!this.sim.done && steps < maxTicks) {
      this.sim.step();
      steps++;
    }
    this.steps += steps;
    return steps;
  }

  /** Execute exactly one tick (unless the simulation already finished). */
  stepOnce(): void {
    if (this.sim.done) return;
    this.sim.step();
    this.steps++;
  }
}

export function secondsToTicks(seconds: number): number {
  // At least one tick so that every scheduled event is observable.
  return Math.max(1, Math.round((seconds * 1000) / TICK_MS));
}
