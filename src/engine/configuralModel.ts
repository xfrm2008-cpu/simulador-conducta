/**
 * Elemental and configural accounts of compound stimuli (Bouton, 2016,
 * ch. 4, pp. 150-153, fig. 4.17-4.18).
 *
 * - 'pearce' (Pearce, 1987, 1994): the whole pattern of stimuli on a trial is
 *   one configural unit, and only that unit learns. A stimulus set S responds
 *   through every unit J in proportion to their similarity,
 *   sim(S, J) = (n_common / n_S) · (n_common / n_J), e.g. A and AB share 50 %.
 * - 'unique-cue' (Rescorla, 1973; Whitlow & Wagner, 1972): Rescorla-Wagner
 *   in which a compound also contains an extra "unique" element of its own.
 * - 'replaced' (Wagner, 2003; Wagner & Brandon, 2001): Rescorla-Wagner over
 *   the elements of each CS node. When a CS is presented together with other
 *   stimuli, a fraction of its elements (the replacement) is replaced by
 *   elements that belong to that particular compound.
 *
 * The context is not a cue in these models. Parameters and sources:
 * docs/parametros.md.
 */
import type { AssociativeModel, BoxId, ModelSetup } from "./associativeModel";
import type { CueId } from "./rescorlaWagner";

export type ConfiguralModelKind = "pearce" | "unique-cue" | "replaced";

/** Default share of a CS's elements replaced when it is in a compound. */
export const DEFAULT_REPLACEMENT = 0.2;

const key = (cues: readonly CueId[]) => [...new Set(cues)].sort().join("+");

/** Pearce's configural model. */
export class PearceModel implements AssociativeModel {
  private readonly units = new Map<string, { cues: Set<CueId>; v: number }>();

  constructor(private readonly setup: ModelSetup) {}

  private static similarity(a: Set<CueId>, b: Set<CueId>): number {
    let common = 0;
    for (const c of a) if (b.has(c)) common++;
    return a.size === 0 || b.size === 0
      ? 0
      : (common / a.size) * (common / b.size);
  }

  predict(cues: readonly CueId[]): number {
    const s = new Set(cues);
    let sum = 0;
    for (const u of this.units.values())
      sum += PearceModel.similarity(s, u.cues) * u.v;
    return sum;
  }

  trial(cues: readonly CueId[], lambda: number): number {
    const prediction = this.predict(cues);
    if (cues.length === 0) return prediction;
    const k = key(cues);
    const unit = this.units.get(k) ?? { cues: new Set(cues), v: 0 };
    this.units.set(k, unit);
    const beta =
      lambda > 0 ? this.setup.betaReinforced : this.setup.betaNonreinforced;
    const alpha = meanAlpha(this.setup, cues);
    unit.v += alpha * beta * (lambda - prediction);
    return prediction;
  }

  rest(): void {}

  /** Response to each stimulus presented alone. */
  snapshot(_box: BoxId): Record<CueId, number> {
    const out: Record<CueId, number> = {};
    for (const id of Object.keys(this.setup.alpha))
      out[id] = this.predict([id]);
    return out;
  }

  excitation(): undefined {
    return undefined;
  }
}

/** Rescorla-Wagner over weighted elements: the unique-cue and replaced-elements models. */
export class ElementModel implements AssociativeModel {
  private readonly v = new Map<string, number>();

  constructor(
    private readonly setup: ModelSetup,
    private readonly kind: "unique-cue" | "replaced",
    private readonly replacement = DEFAULT_REPLACEMENT,
  ) {}

  /** Elements activated by a stimulus set, with their activation and salience. */
  elements(cues: readonly CueId[]): { id: string; x: number; alpha: number }[] {
    const set = [...new Set(cues)].sort();
    if (this.kind === "replaced")
      return set.flatMap((c) => this.nodeElements(c, set));
    if (set.length <= 1)
      return set.map((c) => ({ id: c, x: 1, alpha: this.setup.alpha[c] ?? 0 }));
    const k = set.join("+");
    return [
      ...set.map((c) => ({ id: c, x: 1, alpha: this.setup.alpha[c] ?? 0 })),
      { id: `*${k}`, x: 1, alpha: meanAlpha(this.setup, set) },
    ];
  }

  /**
   * Elements of one CS node active in the presence of `set`. Each other
   * stimulus of the experiment replaces a fraction r of the node's elements,
   * independently: an element sensitive to B has one version for "with B" and
   * another for "without B". So A and AB share 1 − r of A's elements, and A
   * and ABC share (1 − r)².
   */
  private nodeElements(
    c: CueId,
    set: readonly CueId[],
  ): { id: string; x: number; alpha: number }[] {
    const alpha = this.setup.alpha[c] ?? 0;
    const r = this.replacement;
    let groups = [{ id: c, x: 1 }];
    for (const other of Object.keys(this.setup.alpha).sort()) {
      if (other === c) continue;
      const state = `${set.includes(other) ? "+" : "-"}${other}`;
      groups = groups.flatMap((g) => [
        { id: g.id, x: g.x * (1 - r) },
        { id: `${g.id}|${state}`, x: g.x * r },
      ]);
    }
    return groups.map((g) => ({ ...g, alpha }));
  }

  predict(cues: readonly CueId[]): number {
    return this.elements(cues).reduce(
      (sum, e) => sum + e.x * (this.v.get(e.id) ?? 0),
      0,
    );
  }

  trial(cues: readonly CueId[], lambda: number): number {
    const prediction = this.predict(cues);
    const beta =
      lambda > 0 ? this.setup.betaReinforced : this.setup.betaNonreinforced;
    for (const e of this.elements(cues)) {
      this.v.set(
        e.id,
        (this.v.get(e.id) ?? 0) + e.alpha * beta * (lambda - prediction),
      );
    }
    return prediction;
  }

  rest(): void {}

  snapshot(_box: BoxId): Record<CueId, number> {
    const out: Record<CueId, number> = {};
    for (const id of Object.keys(this.setup.alpha))
      out[id] = this.predict([id]);
    return out;
  }

  excitation(): undefined {
    return undefined;
  }
}

function meanAlpha(setup: ModelSetup, cues: readonly CueId[]): number {
  const set = [...new Set(cues)];
  return set.reduce((a, c) => a + (setup.alpha[c] ?? 0), 0) / set.length;
}
