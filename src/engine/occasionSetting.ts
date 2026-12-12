/**
 * Occasion setting (Bouton, 2016, ch. 5, pp. 178-186, fig. 5.10-5.13).
 *
 * Model after Bouton and Nelson (1998) and Swartzentruber and Rescorla
 * (1994), fig. 5.13: every stimulus gains an excitatory association E with
 * the US on reinforced trials and an inhibitory one I on nonreinforced
 * trials, as in extinction. A feature F can also learn to modulate the
 * inhibition of a target T (M[F][T]): a negative occasion setter turns T's
 * inhibition up, a positive one turns it down.
 *
 *   response = Σ_targets (E_T − I_T · g_T) + w · Σ_features (E_F − I_F),
 *   g_T = clamp(1 + Σ_F M[F][T], 0, GATE_MAX)
 *
 * On a trial with error δ = λ − response, targets learn with weight 1,
 * features with weight w, and the modulation learns
 * ΔM[F][T] = MODULATION_RATE · (−δ) · I_T. Everything competes for the same
 * error, so a feature with a strong direct association (simultaneous
 * compound, w = 1) leaves little for the modulation, while a feature that
 * comes earlier and ends before the target (serial, w = SERIAL_FEATURE_WEIGHT)
 * is a weak direct predictor and becomes an occasion setter (Holland, 1989;
 * Rescorla, 1988). In a simultaneous compound every stimulus is both feature
 * and target of the others.
 *
 * Consequences: the response on serial compound trials comes through the
 * target (head jerk), not the feature (rearing; Ross & Holland, 1981);
 * extinguishing the feature or pairing it with the US leaves the modulation
 * intact (Rescorla, 1986; Holland, 1984); and a feature only modulates
 * targets that have inhibition of their own (transfer).
 *
 * Parameters and sources: docs/parametros.md.
 */
import type { AssociativeModel, BoxId, ModelSetup } from "./associativeModel";
import type { CueId } from "./rescorlaWagner";

/** Weight of a serial feature's direct association (it ends before the target and the US). */
export const SERIAL_FEATURE_WEIGHT = 0.2;
export const MODULATION_RATE = 0.4;
/** Upper bound of the gate on a target's inhibition. */
export const GATE_MAX = 3;
/** Upper bound of E and I (keeps the two from growing without limit). */
const ASSOC_MAX = 2;

export interface ResponseParts {
  total: number;
  /** Through the targets' own associations (e.g. head jerk to a tone). */
  viaTarget: number;
  /** Through the features' direct associations (e.g. rearing to a light). */
  viaFeature: number;
}

export class OccasionSettingModel implements AssociativeModel {
  private readonly e = new Map<CueId, number>();
  private readonly i = new Map<CueId, number>();
  private readonly m = new Map<string, number>();

  constructor(private readonly setup: ModelSetup) {
    for (const id of Object.keys(setup.alpha)) {
      this.e.set(id, 0);
      this.i.set(id, 0);
    }
  }

  modulation(feature: CueId, target: CueId): number {
    return this.m.get(`${feature}>${target}`) ?? 0;
  }

  private gate(features: readonly CueId[], target: CueId): number {
    let g = 1;
    for (const f of features) if (f !== target) g += this.modulation(f, target);
    return Math.min(GATE_MAX, Math.max(0, g));
  }

  private net(c: CueId): number {
    return (this.e.get(c) ?? 0) - (this.i.get(c) ?? 0);
  }

  /** Response when `features` come first (weight w) and `targets` follow. */
  parts(
    features: readonly CueId[],
    targets: readonly CueId[],
    w: number,
  ): ResponseParts {
    let viaTarget = 0;
    for (const t of targets)
      viaTarget +=
        (this.e.get(t) ?? 0) - (this.i.get(t) ?? 0) * this.gate(features, t);
    let viaFeature = 0;
    for (const f of features) viaFeature += w * this.net(f);
    return { total: viaTarget + viaFeature, viaTarget, viaFeature };
  }

  /**
   * Simultaneous compound: every stimulus is target of the others' modulation.
   * `targets` says which stimuli count as targets when the response is split.
   */
  partsSimultaneous(
    cues: readonly CueId[],
    targets?: ReadonlySet<CueId>,
  ): ResponseParts {
    const set = [...new Set(cues)];
    let viaTarget = 0;
    let viaFeature = 0;
    for (const c of set) {
      const part =
        (this.e.get(c) ?? 0) - (this.i.get(c) ?? 0) * this.gate(set, c);
      if (!targets || targets.has(c)) viaTarget += part;
      else viaFeature += part;
    }
    return { total: viaTarget + viaFeature, viaTarget, viaFeature };
  }

  predict(cues: readonly CueId[]): number {
    return this.partsSimultaneous(cues).total;
  }

  predictSerial(features: readonly CueId[], targets: readonly CueId[]): number {
    return this.parts(features, targets, SERIAL_FEATURE_WEIGHT).total;
  }

  private learn(c: CueId, weight: number, delta: number, beta: number): void {
    const a = (this.setup.alpha[c] ?? 0) * beta * weight;
    if (delta > 0)
      this.e.set(c, Math.min(ASSOC_MAX, (this.e.get(c) ?? 0) + a * delta));
    else this.i.set(c, Math.min(ASSOC_MAX, (this.i.get(c) ?? 0) - a * delta));
  }

  private modulate(f: CueId, t: CueId, delta: number): void {
    const k = `${f}>${t}`;
    const v =
      (this.m.get(k) ?? 0) - MODULATION_RATE * delta * (this.i.get(t) ?? 0);
    this.m.set(k, Math.min(GATE_MAX - 1, Math.max(-1, v)));
  }

  trial(cues: readonly CueId[], lambda: number): number {
    const set = [...new Set(cues)];
    const prediction = this.partsSimultaneous(set).total;
    const delta = lambda - prediction;
    const beta =
      lambda > 0 ? this.setup.betaReinforced : this.setup.betaNonreinforced;
    for (const t of set)
      for (const f of set) if (f !== t) this.modulate(f, t, delta);
    for (const c of set) this.learn(c, 1, delta, beta);
    return prediction;
  }

  /** Serial trial: features, then targets, then the outcome λ. Returns the prediction. */
  trialSerial(
    features: readonly CueId[],
    targets: readonly CueId[],
    lambda: number,
  ): number {
    const prediction = this.predictSerial(features, targets);
    const delta = lambda - prediction;
    const beta =
      lambda > 0 ? this.setup.betaReinforced : this.setup.betaNonreinforced;
    for (const t of targets)
      for (const f of features) this.modulate(f, t, delta);
    for (const t of targets) this.learn(t, 1, delta, beta);
    for (const f of features) this.learn(f, SERIAL_FEATURE_WEIGHT, delta, beta);
    return prediction;
  }

  rest(): void {}

  snapshot(_box: BoxId): Record<CueId, number> {
    const out: Record<CueId, number> = {};
    for (const id of Object.keys(this.setup.alpha)) out[id] = this.net(id);
    return out;
  }

  excitation(): Record<CueId, number> {
    return Object.fromEntries(this.e);
  }
}
