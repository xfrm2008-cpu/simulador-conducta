/**
 * Rescorla-Wagner (1972) model of Pavlovian conditioning.
 *
 *   ΔV_X = α_X · β · (λ − ΣV)
 *
 * - V_X  associative strength of cue X.
 * - α_X  salience of cue X (0..1). Affects learning rate, not the asymptote.
 * - β    learning-rate parameter of the US. Rescorla & Wagner allowed a
 *        different value for reinforced (β1) and non-reinforced (β2) trials;
 *        both are exposed here.
 * - λ    asymptote set by US magnitude; λ = 0 on trials without a US.
 * - ΣV   summed strength of all cues present on the trial (this summation is
 *        what produces blocking, conditioned inhibition and overexpectation).
 *
 * Source: Bouton (2016), Learning and Behavior, 2nd ed., ch. 4, pp. 114-127
 * (equation on pp. 115-117). See docs/parametros.md.
 *
 * This is a trial-level model: it knows nothing about time inside a trial.
 * Timing effects (trace vs. delay, ISI, ITI) belong to later temporal models.
 */

export type CueId = string;

export interface RescorlaWagnerParams {
  /** Salience α per cue. Cues not listed use `defaultAlpha`. */
  alpha: Readonly<Record<CueId, number>>;
  defaultAlpha: number;
  /** β on reinforced trials (US present). */
  betaReinforced: number;
  /** β on non-reinforced trials (US absent). */
  betaNonreinforced: number;
}

export const DEFAULT_RW_PARAMS: RescorlaWagnerParams = {
  alpha: {},
  defaultAlpha: 0.3,
  betaReinforced: 0.5,
  betaNonreinforced: 0.5,
};

export interface RWTrialInput {
  /** Cues present on the trial (duplicates are ignored). */
  cues: readonly CueId[];
  /** λ for this trial: US magnitude, or 0 when no US is delivered. */
  lambda: number;
  /** Multiplies the learning rate on this trial (trial spacing). Defaults to 1. */
  rateScale?: number;
}

export interface RWTrialResult {
  /** ΣV before the update: the model's prediction of the US. */
  prediction: number;
  /** λ − ΣV: the prediction error ("surprise"). */
  error: number;
  /** ΔV applied to each cue present. */
  deltas: Record<CueId, number>;
}

export class RescorlaWagner {
  readonly params: RescorlaWagnerParams;
  private readonly strengths = new Map<CueId, number>();

  constructor(params: Partial<RescorlaWagnerParams> = {}) {
    this.params = { ...DEFAULT_RW_PARAMS, ...params, alpha: { ...DEFAULT_RW_PARAMS.alpha, ...params.alpha } };
    validate(this.params);
  }

  alphaOf(cue: CueId): number {
    return this.params.alpha[cue] ?? this.params.defaultAlpha;
  }

  /** Current V of a cue (0 if never seen). */
  strength(cue: CueId): number {
    return this.strengths.get(cue) ?? 0;
  }

  /** Summed V of a set of cues: the predicted US for a compound. */
  predict(cues: readonly CueId[]): number {
    let sum = 0;
    for (const cue of new Set(cues)) sum += this.strength(cue);
    return sum;
  }

  /** Set V directly, e.g. to start a phase from a pre-trained state. */
  setStrength(cue: CueId, value: number): void {
    this.strengths.set(cue, value);
  }

  /** All cues with their current V, in insertion order. */
  snapshot(): Record<CueId, number> {
    return Object.fromEntries(this.strengths);
  }

  /** Apply one conditioning trial and return what happened. */
  trial({ cues, lambda, rateScale = 1 }: RWTrialInput): RWTrialResult {
    if (!Number.isFinite(lambda) || lambda < 0) throw new Error(`λ must be ≥ 0, got ${lambda}`);
    const present = [...new Set(cues)];
    const prediction = this.predict(present);
    const error = lambda - prediction;
    const beta = (lambda > 0 ? this.params.betaReinforced : this.params.betaNonreinforced) * rateScale;
    const deltas: Record<CueId, number> = {};
    // All deltas are computed from the same ΣV before any cue is updated.
    for (const cue of present) {
      const delta = this.alphaOf(cue) * beta * error;
      deltas[cue] = delta;
      this.strengths.set(cue, this.strength(cue) + delta);
    }
    return { prediction, error, deltas };
  }
}

function validate(p: RescorlaWagnerParams): void {
  const inUnit = (x: number) => Number.isFinite(x) && x >= 0 && x <= 1;
  if (!inUnit(p.defaultAlpha)) throw new Error(`defaultAlpha must be in [0, 1]`);
  if (!inUnit(p.betaReinforced) || !inUnit(p.betaNonreinforced)) throw new Error(`β must be in [0, 1]`);
  for (const [cue, a] of Object.entries(p.alpha)) {
    if (!inUnit(a)) throw new Error(`α for cue "${cue}" must be in [0, 1]`);
  }
}
