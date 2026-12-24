/**
 * Wagner's SOP model (1981; Bouton, 2016, ch. 4, pp. 144-148, fig. 4.14-4.15),
 * in a deterministic mean-field form: each stimulus is a node whose elements
 * are inactive (I), in focal activation (A1) or in peripheral activation (A2).
 *
 * - A stimulus that is physically present moves elements I → A1 (rate p1).
 *   A1 always decays to A2 (pd1) and A2 to I (pd2); A2 cannot go back to A1.
 * - A CS in A1 retrieves the US node into A2, in proportion to its net
 *   association with the US (Σ V · A1 of the CSs).
 * - Excitatory learning: ΔV+ = L+ · A1(CS) · A1(US) · (1 − V+).
 *   Inhibitory learning: ΔV− = L− · A1(CS) · A2(US) · (1 − V−). V = V+ − V−.
 *   (The bound at 1 is a simplification that keeps V between −1 and 1.)
 *
 * So timing matters (delay > trace, the longer the gap the weaker; backward
 * pairings give inhibition, or excitation if the gap is very short), and a
 * US or CS still in A2 from the previous trial cannot reach A1: massed
 * trials condition less than spaced ones (self-generated priming). An
 * expected US is already in A2, which gives the usual asymptote and blocking.
 *
 * The session gives the model the timeline of each trial (`trialTimed`) and
 * the time that passes between trials. Parameters and sources:
 * docs/parametros.md.
 */
import type { AssociativeModel, BoxId, ModelSetup } from './associativeModel';
import type { CueId } from './rescorlaWagner';

/** When things happen in one trial, in seconds from its start (after the ITI). */
export interface TrialTimeline {
  /** CS on and off (absent when the trial has no CS). */
  csOn?: number;
  csOff?: number;
  /** US on and off (absent on nonreinforced trials). */
  usOn?: number;
  usOff?: number;
  /** Seconds of interval since the previous trial ended. */
  itiS: number;
}

interface NodeRates {
  p1: number;
  pd1: number;
  pd2: number;
}

/** CS nodes: A1 lasts ~7 s, A2 ~ 50 s. p1 = CS_ACTIVATION × α (per second). */
const CS_ACTIVATION = 1;
const CS_PD1 = 0.1;
const CS_PD2 = 0.02;
/** US node: strong and brief; reaches A1 at once, A1 lasts ~1 s and A2 ~20 s. */
const US_PD1 = 1;
const US_PD2 = 0.05;
const US_RATES: NodeRates = { p1: 6, pd1: US_PD1, pd2: US_PD2 };
/** Rate at which a fully associated CS in A1 sends US elements to A2 (per second). */
const RETRIEVAL_RATE = 3;
/** Learning rates (per second of joint activation) for the default β = 0.5. */
const L_PLUS = 1.5;
const L_MINUS = 0.003;
/** Seconds after each trial during which decaying traces keep learning. */
const TAIL_S = 30;
/** Integration step (s). */
const DT = 0.05;

class SopNode {
  a1 = 0;
  a2 = 0;
  constructor(readonly rates: NodeRates) {}

  /** One Euler step; `present` = stimulus on; `retrieve` = extra I → A2 rate. */
  step(present: boolean, retrieve: number, dt: number): void {
    const i = Math.max(0, 1 - this.a1 - this.a2);
    const toA1 = present ? this.rates.p1 * i : 0;
    const toA2 = retrieve * i;
    const a1a2 = this.rates.pd1 * this.a1;
    const a2i = this.rates.pd2 * this.a2;
    this.a1 += (toA1 - a1a2) * dt;
    this.a2 += (a1a2 + toA2 - a2i) * dt;
    if (this.a1 < 0) this.a1 = 0;
    if (this.a2 < 0) this.a2 = 0;
  }

  /** Let `t` seconds pass with no stimulus and no retrieval (closed form). */
  decay(t: number): void {
    const { pd1, pd2 } = this.rates;
    const e1 = Math.exp(-pd1 * t);
    const e2 = Math.exp(-pd2 * t);
    const fromA1 = Math.abs(pd2 - pd1) < 1e-9 ? this.a1 * pd1 * t * e1 : (this.a1 * pd1 * (e1 - e2)) / (pd2 - pd1);
    this.a2 = this.a2 * e2 + fromA1;
    this.a1 *= e1;
  }
}

export class SOPModel implements AssociativeModel {
  private readonly vPlus = new Map<CueId, number>();
  private readonly vMinus = new Map<CueId, number>();
  private readonly cs = new Map<CueId, SopNode>();
  private readonly us = new SopNode(US_RATES);
  /** Learning rates scaled from the protocol's β (0.5 → 1). */
  private readonly lPlus: number;
  private readonly lMinus: number;
  /** CSs of the previous trial, whose traces keep learning at the start of the next interval. */
  private lastCues: CueId[] = [];

  constructor(setup: ModelSetup) {
    for (const [id, a] of Object.entries(setup.alpha)) {
      this.vPlus.set(id, 0);
      this.vMinus.set(id, 0);
      this.cs.set(id, new SopNode({ p1: CS_ACTIVATION * a, pd1: CS_PD1, pd2: CS_PD2 }));
    }
    this.lPlus = L_PLUS * (setup.betaReinforced / 0.5);
    this.lMinus = L_MINUS * (setup.betaNonreinforced / 0.5);
  }

  private net(id: CueId): number {
    return (this.vPlus.get(id) ?? 0) - (this.vMinus.get(id) ?? 0);
  }

  predict(cues: readonly CueId[]): number {
    let sum = 0;
    for (const c of new Set(cues)) sum += this.net(c);
    return sum;
  }

  /** Without a timeline, a standard delay trial: 10 s CS ending with a 1 s US, 60 s apart. */
  trial(cues: readonly CueId[], lambda: number, box: BoxId): number {
    return this.trialTimed(cues, lambda > 0 ? { csOn: 0, csOff: 11, usOn: 10, usOff: 11, itiS: 60 } : { csOn: 0, csOff: 10, itiS: 60 }, box, lambda);
  }

  trialTimed(cues: readonly CueId[], timeline: TrialTimeline, _box: BoxId, lambda = 1): number {
    const prediction = this.predict(cues);
    // Start of the interval since the last trial: its traces keep learning while they decay...
    const tail = Math.min(TAIL_S, timeline.itiS);
    this.integrate(this.lastCues, {}, tail, 1);
    // ...and then every node just decays.
    const gap = Math.max(0, timeline.itiS - tail);
    this.us.decay(gap);
    for (const n of this.cs.values()) n.decay(gap);
    const end = Math.max(timeline.csOff ?? 0, timeline.usOff ?? 0);
    const present = [...new Set(cues)].filter((c) => this.cs.has(c));
    this.integrate(present, timeline, end, lambda);
    this.lastCues = present;
    return prediction;
  }

  /** Simulate `duration` seconds; `present` = the trial's CSs (they learn); the timeline says what is on. */
  private integrate(present: readonly CueId[], timeline: Partial<TrialTimeline>, duration: number, lambda: number): void {
    const on = (t: number, a?: number, b?: number) => a !== undefined && b !== undefined && t >= a && t < b;
    const usGain = Math.max(0, lambda);
    for (let t = 0; t < duration; t += DT) {
      const csOn = on(t, timeline.csOn, timeline.csOff);
      let retrieve = 0;
      for (const [id, n] of this.cs) retrieve += Math.max(0, this.net(id)) * n.a1;
      // Learning in this moment, from the current activation states.
      for (const id of present) {
        const n = this.cs.get(id) as SopNode;
        // Each link is bounded at 1, so the net strength V+ − V− stays between −1 and 1.
        const vp = this.vPlus.get(id) ?? 0;
        const vm = this.vMinus.get(id) ?? 0;
        this.vPlus.set(id, vp + this.lPlus * usGain * n.a1 * this.us.a1 * (1 - vp) * DT);
        this.vMinus.set(id, vm + this.lMinus * n.a1 * this.us.a2 * (1 - vm) * DT);
      }
      for (const [id, n] of this.cs) n.step(csOn && present.includes(id), 0, DT);
      this.us.step(on(t, timeline.usOn, timeline.usOff), RETRIEVAL_RATE * retrieve, DT);
    }
  }

  /**
   * Share of the elements of these CS nodes that are still inactive (I)
   * after `afterS` seconds more with nothing on: only those can reach A1 when
   * the CS comes on. A CS presented shortly before is still in A2, so it is
   * less surprising and evokes less of the US (self-generated priming,
   * Bouton, 2016, pp. 138-140, fig. 4.11). The CR follows V times this share.
   */
  availability(cues: readonly CueId[], afterS: number): number {
    const present = [...new Set(cues)].filter((c) => this.cs.has(c));
    if (present.length === 0) return 1;
    let sum = 0;
    for (const c of present) {
      const n = this.cs.get(c) as SopNode;
      const copy = new SopNode(n.rates);
      copy.a1 = n.a1;
      copy.a2 = n.a2;
      copy.decay(afterS);
      sum += Math.max(0, 1 - copy.a1 - copy.a2);
    }
    return sum / present.length;
  }

  rest(): void {
    // Days between sessions: every node is long inactive.
    this.us.decay(1e6);
    for (const n of this.cs.values()) n.decay(1e6);
  }

  snapshot(): Record<CueId, number> {
    const out: Record<CueId, number> = {};
    for (const id of this.vPlus.keys()) out[id] = this.net(id);
    return out;
  }

  excitation(): undefined {
    return undefined;
  }
}
