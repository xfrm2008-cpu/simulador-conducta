/**
 * Behaviour of the simulated rat inside the box: lever pressing maintained by
 * a variable-interval (VI) food schedule, eating at the food cup, freezing
 * when afraid, and the startle to the shock.
 *
 * This is what turns associative strength into observable behaviour for the
 * conditioned suppression (CER) procedure (Bouton, 2016, pp. 86-87; Estes &
 * Skinner, 1941): the rat presses at a steady rate, and a CS that predicts
 * shock makes it freeze, which suppresses pressing.
 *
 * Model (see docs/parametros.md):
 * - Fear f = clamp(fearGain · ΣV of the cues physically present, 0, 1). ΣV
 *   comes from Rescorla-Wagner and includes the context when it is a cue.
 * - Freezing is drawn in bouts of FREEZE_BOUT_S: at the start of each bout,
 *   and whenever the cues present change, the rat freezes with probability f.
 * - While not freezing, eating or being shocked, the rat presses as a Poisson
 *   process at `pressRatePerMin`. Expected rate during a CS is therefore
 *   rate · (1 − f), and the expected suppression ratio is (1 − f) / (2 − f):
 *   0.5 with no fear, 0 with complete fear.
 * - The VI schedule arms after an exponential interval; the first press after
 *   arming delivers a pellet, and the rat then eats for `eatDurationS`.
 *
 * All randomness comes from the Rng passed in, so behaviour is reproducible.
 */
import { secondsToTicks, TICK_MS } from './fixedStep';
import type { OperantBaselineDef } from './protocol';
import type { Rng } from './rng';
import { Pacer, Thresholds } from './steady';

export type RatActivity =
  | 'explore'
  | 'press'
  | 'eat'
  | 'freeze'
  | 'shock'
  // Approximations to the lever press, used by shaping.
  | 'approach'
  | 'sniff'
  | 'rear'
  | 'touch'
  // Periodic free food (superstition): water bottle, running wheel, feeder.
  | 'drink'
  | 'wheel'
  | 'feeder'
  // Habituation: unconditioned responses to a noise or a light.
  | 'startle'
  | 'orient'
  // Behavior systems: general search, crossing the box.
  | 'pace';

/** Length of a freezing / not-freezing bout (s). */
export const FREEZE_BOUT_S = 1;
/** How long a single lever press is shown (s). Does not block further presses. */
export const PRESS_DISPLAY_S = 0.3;

/** Default behaviour when a protocol has no operant baseline: the rat never presses. */
export const NO_BASELINE: OperantBaselineDef = {
  pressRatePerMin: 0,
  viMeanS: 60,
  eatDurationS: 3,
  fearGain: 1,
};

/**
 * Suppression ratio = CS / (pre-CS + CS) (Bouton, 2016, p. 87).
 * 0.5 = no suppression, 0 = complete suppression. Null when the rat made no
 * presses in either period, because the ratio is then undefined.
 */
export function suppressionRatio(preCsPresses: number, csPresses: number): number | null {
  const total = preCsPresses + csPresses;
  return total === 0 ? null : csPresses / total;
}

/** Fear level from summed associative strength, clamped to [0, 1]. */
export function fearFromStrength(sumV: number, fearGain: number): number {
  return Math.min(1, Math.max(0, fearGain * sumV));
}

export interface BehaviorInput {
  /** Fear produced by the cues present on this tick (0..1). */
  fear: number;
  /** True while the shock is on. */
  shock: boolean;
}

export interface BehaviorSnapshot {
  activity: RatActivity;
  /** Cumulative lever presses. */
  presses: number;
  /** Cumulative food pellets delivered. */
  pellets: number;
  /** Current fear level (0..1). */
  fear: number;
}

export class RatBehavior {
  /** Presses expected per tick while it is free to press. */
  private readonly pressRate: number;
  private readonly pacer: Pacer;
  private readonly thresholds: Thresholds;
  private readonly freezeBoutTicks = secondsToTicks(FREEZE_BOUT_S);
  private readonly pressDisplayTicks = secondsToTicks(PRESS_DISPLAY_S);
  private readonly eatTicks: number;

  /** Tick of every lever press, in order (for pre-CS / CS counts and, later, cumulative records). */
  readonly pressTicks: number[] = [];
  pellets = 0;

  private fear = 0;
  private freezing = false;
  private boutTicksLeft = 0;
  private eatUntil = -1;
  private pressShownUntil = -1;
  private viArmTick: number;
  private shockOn = false;
  private freezeTicks = 0;

  constructor(
    private readonly params: OperantBaselineDef,
    private readonly rng: Rng,
  ) {
    this.pacer = new Pacer(rng);
    this.thresholds = new Thresholds(rng);
    this.pressRate = (params.pressRatePerMin / 60) * (TICK_MS / 1000);
    this.eatTicks = secondsToTicks(params.eatDurationS);
    this.viArmTick = this.drawViInterval(0);
  }

  /** Total ticks spent freezing so far (to measure % freezing during a CS). */
  get freezingTicks(): number {
    return this.freezeTicks;
  }

  /** Re-draw the freezing state immediately, e.g. at CS onset or offset. */
  cuesChanged(fear: number): void {
    this.fear = fear;
    this.boutTicksLeft = 0;
  }

  /** Advance one tick. `tick` is the session tick being simulated. */
  step(tick: number, input: BehaviorInput): void {
    this.fear = input.fear;
    this.shockOn = input.shock;

    if (this.boutTicksLeft <= 0) {
      this.freezing = this.thresholds.passes(this.fear);
      this.boutTicksLeft = this.freezeBoutTicks;
    }
    this.boutTicksLeft--;

    if (input.shock) {
      // The shock interrupts eating; the pellet is lost.
      this.eatUntil = -1;
      return;
    }
    if (tick < this.eatUntil) return;
    if (this.freezing) {
      this.freezeTicks++;
      return;
    }
    if (this.pacer.advance(this.pressRate)) {
      this.pressTicks.push(tick);
      this.pressShownUntil = tick + this.pressDisplayTicks;
      if (tick >= this.viArmTick) {
        this.pellets++;
        this.eatUntil = tick + this.eatTicks;
        this.viArmTick = this.drawViInterval(tick + this.eatTicks);
      }
    }
  }

  /** Presses with tick in (fromTick, toTick]. */
  countPresses(fromTick: number, toTick: number): number {
    const ticks = this.pressTicks;
    let n = 0;
    for (let i = ticks.length - 1; i >= 0; i--) {
      const t = ticks[i] as number;
      if (t <= fromTick) break;
      if (t <= toTick) n++;
    }
    return n;
  }

  activity(tick: number): RatActivity {
    if (this.shockOn) return 'shock';
    if (tick < this.eatUntil) return 'eat';
    if (this.freezing) return 'freeze';
    if (tick < this.pressShownUntil) return 'press';
    return 'explore';
  }

  snapshot(tick: number): BehaviorSnapshot {
    return { activity: this.activity(tick), presses: this.pressTicks.length, pellets: this.pellets, fear: this.fear };
  }

  private drawViInterval(fromTick: number): number {
    return fromTick + secondsToTicks(this.rng.exponential(this.params.viMeanS));
  }
}
