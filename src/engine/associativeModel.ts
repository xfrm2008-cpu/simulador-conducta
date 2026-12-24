/**
 * Associative models used by the Pavlovian session, behind one interface so
 * that a protocol can choose how extinction works:
 *
 * - 'rw' (default): plain Rescorla-Wagner. Extinction erases: V goes back
 *   down and nothing of the original learning is left.
 * - 'retrieval': Bouton's account of extinction as new, context-dependent
 *   learning (Bouton, 2016, ch. 5, pp. 166-172, fig. 5.6). Conditioning
 *   builds an excitatory association E that works in any context. Extinction
 *   does not touch E: it builds a second, inhibitory association I that is
 *   tied to the context where it was learned, including the temporal context.
 *   Responding = E − (retrieved I) + V(context). So:
 *     · renewal (ABA, AAB, ABC): outside the extinction box, I is retrieved
 *       only partly (contextSimilarity);
 *     · spontaneous recovery: with time since extinction, I is retrieved less
 *       (exp(−days / forgettingDays));
 *     · reinstatement: US-alone presentations condition the box, and that
 *       context strength adds to the response to the CS tested in it;
 *     · rapid reacquisition: renewed pairings both strengthen E and weaken
 *       I, so responding returns faster than in the first acquisition.
 *
 * Both models share the trial-level RW error term (λ − ΣV) so that blocking,
 * overexpectation, etc. behave the same during acquisition. Parameters and
 * sources: docs/parametros.md.
 */
import { CONTEXT_CUE } from './protocol';
import { RescorlaWagner, type CueId } from './rescorlaWagner';

/** Id of a box (physical context). Phases default to box "A". */
export type BoxId = string;
export const DEFAULT_BOX: BoxId = 'A';

export interface RetrievalParams {
  /** How much extinction learned in one box is retrieved in another (0..1). */
  contextSimilarity: number;
  /** Time constant (days) of the loss of retrieval of extinction with time. */
  forgettingDays: number;
}

export const DEFAULT_RETRIEVAL_PARAMS: RetrievalParams = {
  contextSimilarity: 0.5,
  forgettingDays: 14,
};

export interface ModelSetup {
  /** Salience α of each stimulus. */
  alpha: Record<CueId, number>;
  betaReinforced: number;
  betaNonreinforced: number;
  /** Salience of the boxes when the context acts as a cue; null = context is not a cue. */
  contextAlpha: number | null;
}

export interface AssociativeModel {
  /** Predicted US (ΣV) for these stimuli in this box, context strength included. */
  predict(cues: readonly CueId[], box: BoxId): number;
  /**
   * Learn from one trial; returns the prediction made before learning.
   * `rateScale` multiplies the learning rate (trial spacing; plain RW only).
   */
  trial(cues: readonly CueId[], lambda: number, box: BoxId, rateScale?: number): number;
  /** Let time pass between sessions (spontaneous recovery, forgetting). */
  rest(days: number): void;
  /** Net strength of every stimulus in this box, plus CONTEXT_CUE = V of the box. */
  snapshot(box: BoxId): Record<CueId, number>;
  /** Excitatory (original) learning per stimulus, when the model keeps it apart. */
  excitation(): Record<CueId, number> | undefined;
  /** Attention models: current α of each stimulus. */
  attention?(): Record<CueId, number>;
  /** Multiply the strength of these stimuli by `factor` (reconsolidation blocked; plain RW only). */
  scale?(cues: readonly CueId[], factor: number): void;
}

const contextCueOf = (box: BoxId) => (box === DEFAULT_BOX ? CONTEXT_CUE : `${CONTEXT_CUE}:${box}`);

/** Plain Rescorla-Wagner, with one context cue per box. */
export class RWModel implements AssociativeModel {
  private readonly rw: RescorlaWagner;

  constructor(private readonly setup: ModelSetup) {
    this.rw = new RescorlaWagner({
      alpha: setup.alpha,
      defaultAlpha: setup.contextAlpha ?? 0,
      betaReinforced: setup.betaReinforced,
      betaNonreinforced: setup.betaNonreinforced,
    });
    for (const id of Object.keys(setup.alpha)) this.rw.setStrength(id, 0);
    if (setup.contextAlpha !== null) this.rw.setStrength(CONTEXT_CUE, 0);
  }

  private withContext(cues: readonly CueId[], box: BoxId): CueId[] {
    return this.setup.contextAlpha === null ? [...cues] : [...cues, contextCueOf(box)];
  }

  predict(cues: readonly CueId[], box: BoxId): number {
    return this.rw.predict(this.withContext(cues, box));
  }

  trial(cues: readonly CueId[], lambda: number, box: BoxId, rateScale = 1): number {
    return this.rw.trial({ cues: this.withContext(cues, box), lambda, rateScale }).prediction;
  }

  rest(): void {
    // RW has no notion of time between sessions.
  }

  scale(cues: readonly CueId[], factor: number): void {
    for (const c of new Set(cues)) this.rw.setStrength(c, this.rw.strength(c) * factor);
  }

  snapshot(box: BoxId): Record<CueId, number> {
    const out: Record<CueId, number> = {};
    for (const id of Object.keys(this.setup.alpha)) out[id] = this.rw.strength(id);
    if (this.setup.contextAlpha !== null) out[CONTEXT_CUE] = this.rw.strength(contextCueOf(box));
    return out;
  }

  excitation(): undefined {
    return undefined;
  }
}

interface Inhibition {
  value: number;
  /** Day on which this extinction memory was last updated. */
  day: number;
}

/** Extinction as context-dependent inhibitory learning (Bouton). */
export class RetrievalModel implements AssociativeModel {
  private readonly e = new Map<CueId, number>();
  /** Inhibition per stimulus and box where it was learned. */
  private readonly inh = new Map<CueId, Map<BoxId, Inhibition>>();
  private readonly ctx = new Map<BoxId, number>();
  private day = 0;

  constructor(
    private readonly setup: ModelSetup,
    private readonly params: RetrievalParams,
  ) {
    for (const id of Object.keys(setup.alpha)) {
      this.e.set(id, 0);
      this.inh.set(id, new Map());
    }
  }

  /** How strongly the inhibition learned in `learnedIn` is retrieved now, in `box`. */
  private gate(memory: Inhibition, learnedIn: BoxId, box: BoxId): number {
    const place = learnedIn === box ? 1 : this.params.contextSimilarity;
    const time = Math.exp(-(this.day - memory.day) / this.params.forgettingDays);
    return place * time;
  }

  private retrievedInhibition(cue: CueId, box: BoxId): number {
    let sum = 0;
    for (const [b, m] of this.inh.get(cue) ?? []) sum += m.value * this.gate(m, b, box);
    return sum;
  }

  private net(cue: CueId, box: BoxId): number {
    return (this.e.get(cue) ?? 0) - this.retrievedInhibition(cue, box);
  }

  predict(cues: readonly CueId[], box: BoxId): number {
    let sum = this.setup.contextAlpha === null ? 0 : (this.ctx.get(box) ?? 0);
    for (const c of new Set(cues)) sum += this.net(c, box);
    return sum;
  }

  trial(cues: readonly CueId[], lambda: number, box: BoxId): number {
    const present = [...new Set(cues)];
    const prediction = this.predict(present, box);
    const error = lambda - prediction;
    const beta = lambda > 0 ? this.setup.betaReinforced : this.setup.betaNonreinforced;
    for (const c of present) {
      const step = (this.setup.alpha[c] ?? 0) * beta * error;
      const memories = this.inh.get(c) as Map<BoxId, Inhibition>;
      if (lambda > 0 && error > 0) {
        // Surprising US: strengthen the excitatory association and weaken
        // whatever extinction memory is being retrieved here.
        this.e.set(c, (this.e.get(c) ?? 0) + step);
        for (const [b, m] of memories) m.value = Math.max(0, m.value - step * this.gate(m, b, box));
      } else if (error < 0) {
        // (A nonreinforced inhibitor, error > 0 without a US, changes nothing:
        // inhibitors do not extinguish when presented alone, p. 128.)
        // Omitted (or smaller) US: learn inhibition tied to this box and day.
        // The old memory is brought up to date first, so it is re-dated as
        // a whole (it was just retrieved in this temporal context).
        const m = memories.get(box);
        const current = m ? m.value * this.gate(m, box, box) : 0;
        memories.set(box, { value: current - step, day: this.day });
      }
    }
    if (this.setup.contextAlpha !== null) {
      // Boxes learn as RW cues but do not become inhibitors (Bouton, 2016, p. 168).
      const v = this.ctx.get(box) ?? 0;
      this.ctx.set(box, Math.max(0, v + this.setup.contextAlpha * beta * error));
    }
    return prediction;
  }

  rest(days: number): void {
    this.day += days;
  }

  snapshot(box: BoxId): Record<CueId, number> {
    const out: Record<CueId, number> = {};
    for (const id of this.e.keys()) out[id] = this.net(id, box);
    if (this.setup.contextAlpha !== null) out[CONTEXT_CUE] = this.ctx.get(box) ?? 0;
    return out;
  }

  excitation(): Record<CueId, number> {
    return Object.fromEntries(this.e);
  }
}

// ---------------------------------------------------------------------------
// Attention models (Bouton, 2016, ch. 4, pp. 128-134)
// ---------------------------------------------------------------------------

export interface AttentionParams {
  model: 'pearce-hall' | 'mackintosh';
  /**
   * Pearce-Hall: γ, weight of the last trial's surprise in the new α.
   * Mackintosh: θ, step of the change in α toward 1 or toward the floor.
   */
  rate: number;
}

export const DEFAULT_ATTENTION_RATE: Record<AttentionParams['model'], number> = {
  'pearce-hall': 0.2,
  mackintosh: 0.2,
};

/** Lowest attention a cue can reach in Mackintosh's model (it never stops being noticed). */
const MACKINTOSH_MIN_ALPHA = 0.05;

/**
 * Rescorla-Wagner learning whose α changes with experience.
 *
 * - Pearce-Hall (1980), in the hybrid form of Pearce, Kaye and Hall (1982):
 *   ΔV = S · α · β · (λ − ΣV), where S is the fixed salience (intensity) of
 *   the cue and α its associability, which starts at 1 for a novel cue and
 *   after each trial becomes α ← γ·|λ − ΣV| + (1 − γ)·α. Attention goes to
 *   cues whose consequences are still uncertain: it falls when the outcome is
 *   well predicted (latent inhibition, Hall-Pearce negative transfer).
 * - Mackintosh (1975): ΔV_A = α_A · β · (λ − ΣV), and α_A grows (toward 1) when A predicts the
 *   outcome better than the other cues present, |λ − V_A| < |λ − V_others|,
 *   and shrinks (toward a floor) otherwise, ties included. Attention goes to
 *   the best predictors: a redundant cue is ignored (Mackintosh and Turner,
 *   1971), and so is a cue that predicts nothing (latent inhibition).
 *   Mackintosh's original rule used each cue's own error (λ − V_A); with it a
 *   redundant cue still learns a lot on its first trials. Here the common
 *   error of RW is kept, as later hybrid models do, so that only attention
 *   differs between the models being compared (see docs/parametros.md).
 */
export class AttentionModel implements AssociativeModel {
  private readonly v = new Map<CueId, number>();
  private readonly alpha = new Map<CueId, number>();
  private readonly ctx = new Map<BoxId, number>();

  constructor(
    private readonly setup: ModelSetup,
    private readonly params: AttentionParams,
  ) {
    for (const [id, a] of Object.entries(setup.alpha)) {
      this.v.set(id, 0);
      this.alpha.set(id, params.model === 'pearce-hall' ? 1 : a);
    }
  }

  private others(present: readonly CueId[], cue: CueId, box: BoxId): number {
    let sum = this.setup.contextAlpha === null ? 0 : (this.ctx.get(box) ?? 0);
    for (const c of present) if (c !== cue) sum += this.v.get(c) ?? 0;
    return sum;
  }

  predict(cues: readonly CueId[], box: BoxId): number {
    let sum = this.setup.contextAlpha === null ? 0 : (this.ctx.get(box) ?? 0);
    for (const c of new Set(cues)) sum += this.v.get(c) ?? 0;
    return sum;
  }

  trial(cues: readonly CueId[], lambda: number, box: BoxId): number {
    const present = [...new Set(cues)];
    const prediction = this.predict(present, box);
    const error = lambda - prediction;
    const beta = lambda > 0 ? this.setup.betaReinforced : this.setup.betaNonreinforced;
    const { model, rate } = this.params;
    // All changes use the values from before the trial.
    const newV = new Map<CueId, number>();
    const newAlpha = new Map<CueId, number>();
    for (const c of present) {
      const v = this.v.get(c) ?? 0;
      const a = this.alpha.get(c) ?? 0;
      if (model === 'pearce-hall') {
        newV.set(c, v + (this.setup.alpha[c] ?? 0) * a * beta * error);
        newAlpha.set(c, rate * Math.abs(error) + (1 - rate) * a);
      } else {
        newV.set(c, v + a * beta * error);
        const better = Math.abs(lambda - v) < Math.abs(lambda - this.others(present, c, box));
        newAlpha.set(c, better ? a + rate * (1 - a) : a - rate * (a - MACKINTOSH_MIN_ALPHA));
      }
    }
    for (const [c, v] of newV) this.v.set(c, v);
    for (const [c, a] of newAlpha) this.alpha.set(c, a);
    if (this.setup.contextAlpha !== null) {
      const v = this.ctx.get(box) ?? 0;
      this.ctx.set(box, v + this.setup.contextAlpha * beta * error);
    }
    return prediction;
  }

  rest(): void {
    // Attention models have no notion of time between sessions.
  }

  snapshot(box: BoxId): Record<CueId, number> {
    const out: Record<CueId, number> = Object.fromEntries(this.v);
    if (this.setup.contextAlpha !== null) out[CONTEXT_CUE] = this.ctx.get(box) ?? 0;
    return out;
  }

  excitation(): undefined {
    return undefined;
  }

  attention(): Record<CueId, number> {
    return Object.fromEntries(this.alpha);
  }
}
