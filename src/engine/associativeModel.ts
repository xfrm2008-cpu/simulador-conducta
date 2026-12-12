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
  contextSimilarity: 0.2,
  forgettingDays: 8,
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
  /** Learn from one trial; returns the prediction made before learning. */
  trial(cues: readonly CueId[], lambda: number, box: BoxId): number;
  /** Let time pass between sessions (spontaneous recovery, forgetting). */
  rest(days: number): void;
  /** Net strength of every stimulus in this box, plus CONTEXT_CUE = V of the box. */
  snapshot(box: BoxId): Record<CueId, number>;
  /** Excitatory (original) learning per stimulus, when the model keeps it apart. */
  excitation(): Record<CueId, number> | undefined;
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

  trial(cues: readonly CueId[], lambda: number, box: BoxId): number {
    return this.rw.trial({ cues: this.withContext(cues, box), lambda }).prediction;
  }

  rest(): void {
    // RW has no notion of time between sessions.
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
